import { Inject, Injectable, Logger } from "@nestjs/common";
import { z } from "zod";
import { DRIZZLE } from "../../../../database/database.constants";
import type { Database } from "../../../../database/drizzle";
import { withServiceContext } from "../../../../database/rls";
import { MOBILE_PUSH_PORT, type MobilePushPort } from "../../../../shared/ports/mobile-push.port";
import { MobilePushTokenRepository } from "../../infrastructure/mobile-push-token.repository";

const payloadSchema = z.object({
  userId: z.string().uuid(),
  tickets: z.array(z.object({ token: z.string().min(1), ticketId: z.string().min(1) })).min(1),
});

/**
 * Handles `notifications.check-push-receipts`: reads Expo's receipts for one push and drops the
 * tokens Apple or Google no longer accept (the app was uninstalled), so later pushes skip them.
 */
@Injectable()
export class CheckPushReceiptsHandler {
  private readonly logger = new Logger(CheckPushReceiptsHandler.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(MOBILE_PUSH_PORT) private readonly mobilePush: MobilePushPort,
    private readonly mobileTokens: MobilePushTokenRepository,
  ) {}

  async handle(payload: unknown): Promise<void> {
    const { userId, tickets } = payloadSchema.parse(payload);
    const receipts = await this.mobilePush.getReceipts(tickets.map((ticket) => ticket.ticketId));
    const dead: string[] = [];
    for (const { token, ticketId } of tickets) {
      const receipt = receipts.get(ticketId);
      // ponytail: no receipt = not ready or expired; we check once and do not chase it.
      if (receipt?.status !== "error") continue;
      if (receipt.error === "DeviceNotRegistered") dead.push(token);
      else this.logger.warn(`Expo push receipt error (${receipt.error ?? "unknown"}): ${receipt.message ?? ""}`);
    }
    if (dead.length === 0) return;
    await withServiceContext(this.db, async (tx) => {
      for (const token of dead) await this.mobileTokens.deleteByToken(tx, userId, token);
    });
  }
}
