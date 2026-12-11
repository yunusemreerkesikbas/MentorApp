import { Inject, Injectable, Logger } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { ConfigRegistryService } from "../../../../common/config/config-registry.service";
import { DRIZZLE } from "../../../../database/database.constants";
import type { Database } from "../../../../database/drizzle";
import { withServiceContext } from "../../../../database/rls";
import {
  InvalidMobilePushTokenError,
  MOBILE_PUSH_PORT,
  type MobilePushPort,
} from "../../../../shared/ports/mobile-push.port";
import { PUSH_PORT, type PushPort } from "../../../../shared/ports/push.port";
import { JOB_QUEUE_PORT, type JobQueuePort } from "../../../../shared/ports/job-queue.port";
import { NotificationsCopyService } from "../notifications-copy.service";
import { NotificationCopyKey } from "../../domain/notification-copy";
import { TokenService } from "../../../identity/application/token.service";
import { UnauthorizedError } from "../../../../common/errors/domain-error";
import { JobName } from "../../domain/notifications.constants";
import { UnsafePushEndpointError } from "../../../../shared/adapters/push/push-endpoint-policy";
import { MobilePushTokenRepository } from "../../infrastructure/mobile-push-token.repository";
import { NotificationDeliveryRepository } from "../../infrastructure/notification-delivery.repository";
import { PushDeliveryRepository } from "../../infrastructure/push-delivery.repository";
import { PushSubscriptionRepository } from "../../infrastructure/push-subscription.repository";

const sendPushPayloadSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().min(1),
  body: z.string().min(1),
  url: z.string().optional(),
  template: z.string().min(1),
  dedupeKey: z.string().min(1),
});

type SendPushPayload = z.infer<typeof sendPushPayloadSchema>;

/** Expo's receipts are ready after ~15 minutes and kept for about a day. */
const RECEIPT_DELAY_MS = 15 * 60_000;

/** Handles `notifications.send-push` jobs across web and native mobile devices. */
@Injectable()
export class SendPushHandler {
  private readonly logger = new Logger(SendPushHandler.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(PUSH_PORT) private readonly push: PushPort,
    private readonly subscriptions: PushSubscriptionRepository,
    private readonly deliveries: NotificationDeliveryRepository,
    private readonly claims: PushDeliveryRepository,
    private readonly registry: ConfigRegistryService,
    @Inject(MOBILE_PUSH_PORT) private readonly mobilePush: MobilePushPort,
    private readonly mobileTokens: MobilePushTokenRepository,
    @Inject(JOB_QUEUE_PORT) private readonly jobs: JobQueuePort,
    private readonly sessions: TokenService,
    private readonly copy: NotificationsCopyService,
  ) {}

  async handle(payload: unknown): Promise<void> {
    const data = sendPushPayloadSchema.parse(payload);
    const delivery = { userId: data.userId, channel: "PUSH", template: data.template, dedupeKey: data.dedupeKey };

    const targets = await withServiceContext(this.db, async (tx) => {
      if (await this.deliveries.exists(tx, delivery)) return null;
      const [webSubs, expoTokens] = await Promise.all([
        this.subscriptions.listByUserId(tx, data.userId),
        this.mobileTokens.listByUserId(tx, data.userId),
      ]);
      return { webSubs, expoTokens };
    });
    // No target is not a delivery: recording one would swallow a push to someone who subscribes later.
    if (!targets || (targets.webSubs.length === 0 && targets.expoTokens.length === 0)) return;

    const timeoutMs = (await this.registry.get("notifications.push.request_timeout_ms")) as number;
    for (const sub of targets.webSubs) {
      await this.deliverWithClaim(data, sub.endpoint, timeoutMs,
        () => this.push.send({
          endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth },
          title: data.title, body: data.body, url: data.url,
        }),
        isPermanentWebPushError,
        () => withServiceContext(this.db, (tx) => this.subscriptions.deleteByEndpoint(tx, data.userId, sub.endpoint)),
      );
    }
    const tickets: { token: string; ticketId: string }[] = [];
    for (const device of targets.expoTokens) {
      if (!device.sessionId) continue;
      try {
        await this.sessions.validateSession(device.sessionId, data.userId);
      } catch (error) {
        if (error instanceof UnauthorizedError) continue;
        throw error;
      }
      await this.deliverWithClaim(data, `expo:${device.token}`, timeoutMs,
        async () => {
          const { ticketId } = await this.mobilePush.send({
            token: device.token, ...this.copy.resolve(NotificationCopyKey.MOBILE_INBOX), url: "/notifications",
          });
          if (ticketId) tickets.push({ token: device.token, ticketId });
        },
        (err) => err instanceof InvalidMobilePushTokenError,
        () => withServiceContext(this.db, (tx) => this.mobileTokens.deleteByToken(tx, data.userId, device.token)),
      );
    }
    await withServiceContext(this.db, (tx) => this.deliveries.tryRecord(tx, delivery));
    await this.scheduleReceiptCheck(data.userId, tickets);
  }

  /**
   * An uninstalled app is usually reported only in the receipt, not the ticket. Best effort: the push
   * already went out, so a queue hiccup here must not retry (and resend) it.
   */
  private async scheduleReceiptCheck(userId: string, tickets: { token: string; ticketId: string }[]): Promise<void> {
    if (tickets.length === 0) return;
    try {
      await this.jobs.enqueue(JobName.CHECK_PUSH_RECEIPTS, { userId, tickets }, {
        runAt: new Date(Date.now() + RECEIPT_DELAY_MS),
        maxAttempts: 3,
      });
    } catch (err) {
      this.logger.warn(`Push receipt check not scheduled: ${(err as Error).message}`);
    }
  }

  private async deliverWithClaim(
    data: SendPushPayload, claimKey: string, timeoutMs: number,
    deliver: () => Promise<void>, isPermanentFailure: (err: unknown) => boolean, prune: () => Promise<void>,
  ): Promise<void> {
    const identity = {
      userId: data.userId, template: data.template, dedupeKey: data.dedupeKey,
      endpointHash: createHash("sha256").update(claimKey).digest("hex"),
    };
    const claimToken = randomUUID();
    const claimed = await withServiceContext(this.db, (tx) =>
      this.claims.claim(tx, identity, claimToken, new Date(Date.now() + timeoutMs * 3)));
    if (claimed === "delivered") return;
    if (claimed === "busy") throw new Error("Push delivery is already in progress");
    try {
      try {
        await deliver();
      } catch (err) {
        if (!isPermanentFailure(err)) throw err;
        await prune();
      }
      await withServiceContext(this.db, (tx) => this.claims.complete(tx, identity, claimToken));
    } catch (error) {
      await withServiceContext(this.db, (tx) => this.claims.release(tx, identity, claimToken));
      throw error;
    }
  }
}

function isPermanentWebPushError(err: unknown): boolean {
  const statusCode =
    err && typeof err === "object" && "statusCode" in err
      ? Number((err as { statusCode: number }).statusCode)
      : 0;
  return statusCode === 404 || statusCode === 410 || err instanceof UnsafePushEndpointError;
}
