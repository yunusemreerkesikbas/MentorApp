import { timingSafeEqual } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { SUBSCRIPTION_PROVIDER_SPONSOR, SubscriptionStatus } from "@mentor/types";
import type { Env } from "../../../config/env.validation";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database, DatabaseTx } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import { UsersService } from "../../identity/application/users.service";
import { GRACE_PERIOD_DAYS, TxStatus, TxType } from "../domain/payments.constants";
import {
  PaymentFailed,
  PaymentRefunded,
  PaymentSucceeded,
  PaymentsEventTopic,
  SubscriptionActivated,
  SubscriptionCanceled,
  SubscriptionExpired,
} from "../domain/payments.events";
import {
  STORE_PROVIDERS,
  affectedUserIds,
  isStoreProvider,
  resolveStoreSnapshot,
  revenueCatWebhookSchema,
  storeLedgerEntry,
  type RevenueCatEvent,
  type RevenueCatSubscriber,
  type StoreSnapshot,
} from "../domain/store-subscription";
import { RevenueCatClient } from "../infrastructure/revenuecat.client";
import {
  PaymentEventsRepository,
  PlansRepository,
  SubscriptionsRepository,
  type SubscriptionRow,
} from "../infrastructure/payments.repositories";
import { PaymentRewardEventsService } from "./payment-reward-events.service";

const REVENUECAT = "REVENUECAT";
const DAY_MS = 24 * 60 * 60 * 1000;

interface DomainEmit {
  topic: string;
  payload: object;
}

/**
 * Mirrors App Store / Google Play subscriptions (bought through RevenueCat) into `subscriptions`, so
 * `EntitlementService` decides Premium for store buyers exactly as it does for web buyers.
 *
 * Every path re-reads the customer from RevenueCat and applies that snapshot under the account lock:
 * the webhook (any event type, replayed or out of order) and the app's sync after a purchase or a
 * restore. The webhook additionally writes the charge ledger, which only the event carries.
 */
@Injectable()
export class StoreSubscriptionsService {
  private readonly pendingSync = new Map<string, Promise<void>>();
  private readonly logger = new Logger(StoreSubscriptionsService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly revenueCat: RevenueCatClient,
    private readonly plansRepo: PlansRepository,
    private readonly subsRepo: SubscriptionsRepository,
    private readonly eventsRepo: PaymentEventsRepository,
    private readonly rewardEvents: PaymentRewardEventsService,
    private readonly users: UsersService,
    private readonly events: EventEmitter2,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** The app's call right after a purchase or a restore: the webhook may arrive seconds later. */
  async syncUser(userId: string): Promise<void> {
    const pending = this.pendingSync.get(userId);
    if (pending) return pending;
    const work = this.readAndApply(userId).finally(() => this.pendingSync.delete(userId));
    this.pendingSync.set(userId, work);
    return work;
  }

  private async readAndApply(userId: string): Promise<void> {
    const subscriber = await this.revenueCat.getSubscriber(userId);
    const emits = await withServiceContext(this.db, (tx) => this.apply(userId, subscriber, tx));
    this.publish(emits);
  }

  async handleWebhook(authorization: string | undefined, body: unknown): Promise<{ received: true; duplicate: boolean }> {
    this.verify(authorization);
    const parsed = revenueCatWebhookSchema.safeParse(body);
    if (!parsed.success) throw new DomainError(ErrorCode.PAYMENT_WEBHOOK_INVALID, HttpStatus.BAD_REQUEST);
    const { event } = parsed.data;

    // Read the customers BEFORE recording the event: if RevenueCat is unreachable the request fails,
    // nothing is recorded, and RevenueCat's retry runs the whole event again.
    const userIds = event.type === "TEST" ? [] : affectedUserIds(event);
    const snapshots = await Promise.all(
      userIds.map(async (id) => [id, await this.revenueCat.getSubscriber(id)] as const),
    );

    const emits = await withServiceContext(this.db, async (tx) => {
      const first = await this.eventsRepo.recordWebhookOnce(
        { provider: REVENUECAT, eventId: event.id, type: event.type, payload: event },
        tx,
      );
      if (!first) return null;
      const out: DomainEmit[] = [];
      for (const [id, subscriber] of snapshots) out.push(...(await this.apply(id, subscriber, tx)));
      await this.recordLedger(event, userIds, tx);
      return out;
    });
    if (!emits) {
      this.logger.warn(`duplicate RevenueCat event ignored: ${event.id}`);
      return { received: true, duplicate: true };
    }
    this.publish(emits);
    return { received: true, duplicate: false };
  }

  /** RevenueCat sends the configured `Authorization` value verbatim on every delivery. */
  private verify(authorization: string | undefined): void {
    const expected = this.config.get("REVENUECAT_WEBHOOK_AUTH", { infer: true });
    if (!expected) throw new DomainError(ErrorCode.PAYMENT_DISABLED, HttpStatus.SERVICE_UNAVAILABLE);
    const got = Buffer.from(authorization ?? "");
    const want = Buffer.from(expected);
    if (got.length !== want.length || !timingSafeEqual(got, want)) {
      throw new DomainError(ErrorCode.PAYMENT_WEBHOOK_INVALID, HttpStatus.UNAUTHORIZED);
    }
  }

  private async apply(userId: string, subscriber: RevenueCatSubscriber, tx: DatabaseTx): Promise<DomainEmit[]> {
    // Serializes with checkout, cancel and a concurrent sync for this account. An erased or
    // closed account gets nothing written.
    if (!(await this.users.lockActiveAccount(userId, tx))) return [];
    const now = new Date();
    const snap = resolveStoreSnapshot(subscriber, {
      entitlementId: this.config.get("REVENUECAT_ENTITLEMENT_ID", { infer: true }),
      now,
    });
    if (snap && !(await this.plansRepo.findById(snap.planId, tx))) {
      // A store product with no plan behind it is a catalog mistake: change nothing, shout.
      this.logger.error(`store product maps to unknown plan ${snap.planId} (user ${userId})`);
      return [];
    }
    const live = snap !== null && snap.status !== SubscriptionStatus.EXPIRED;
    const open = await this.subsRepo.findOpenForUser(userId, tx);

    if (open && !isStoreProvider(open.provider)) {
      if (!live) return [];
      if (open.provider !== SUBSCRIPTION_PROVIDER_SPONSOR) {
        // Paid on the web and in a store. The web row keeps serving access; the app refuses to
        // sell in this state, so this is a support case (a store refund), never a silent merge.
        this.logger.warn(`store purchase while web subscription ${open.id} is open (user ${userId})`);
        return [];
      }
      // One payer: the user's own purchase retires the coach's sponsored seat, as web checkout does.
      await this.subsRepo.expireSponsorship(open.id, now, tx);
      const retired = { topic: PaymentsEventTopic.SUBSCRIPTION_EXPIRED, payload: new SubscriptionExpired(userId, open.id, open.planId) };
      return [retired, ...(await this.create(userId, snap, now, tx))];
    }
    if (!open) return live ? this.create(userId, snap, now, tx) : [];
    return this.update(open, live ? snap : null, now, tx);
  }

  private async create(userId: string, snap: StoreSnapshot, now: Date, tx: DatabaseTx): Promise<DomainEmit[]> {
    const row = await this.subsRepo.create(
      {
        userId,
        planId: snap.planId,
        status: snap.status,
        provider: snap.provider,
        // The RevenueCat customer is the reference; the row follows its snapshot, not a receipt.
        providerRef: `revenuecat:${userId}`,
        trialEndsAt: snap.trialEndsAt,
        currentPeriodStart: snap.currentPeriodStart,
        currentPeriodEnd: snap.currentPeriodEnd,
        cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
        canceledAt: snap.cancelAtPeriodEnd ? now : null,
      },
      tx,
    );
    return [{ topic: PaymentsEventTopic.SUBSCRIPTION_ACTIVATED, payload: new SubscriptionActivated(userId, row.id, row.planId) }];
  }

  private async update(open: SubscriptionRow, snap: StoreSnapshot | null, now: Date, tx: DatabaseTx): Promise<DomainEmit[]> {
    if (!snap) {
      await this.subsRepo.update(open.id, { status: SubscriptionStatus.EXPIRED, canceledAt: open.canceledAt ?? now, updatedAt: now }, tx);
      return [{ topic: PaymentsEventTopic.SUBSCRIPTION_EXPIRED, payload: new SubscriptionExpired(open.userId, open.id, open.planId) }];
    }
    await this.subsRepo.update(
      open.id,
      {
        planId: snap.planId,
        provider: snap.provider,
        status: snap.status,
        trialEndsAt: snap.trialEndsAt,
        currentPeriodStart: snap.currentPeriodStart,
        currentPeriodEnd: snap.currentPeriodEnd,
        cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
        canceledAt: snap.cancelAtPeriodEnd ? open.canceledAt ?? now : null,
        updatedAt: now,
      },
      tx,
    );
    // A plain renewal (same status, same plan) announces nothing, like a quiet card renewal.
    if (open.status === snap.status && open.planId === snap.planId) return [];
    if (snap.status === SubscriptionStatus.CANCELED) {
      return [{ topic: PaymentsEventTopic.SUBSCRIPTION_CANCELED, payload: new SubscriptionCanceled(open.userId, open.id, true) }];
    }
    if (snap.status === SubscriptionStatus.PAST_DUE) {
      const graceUntil = new Date(snap.currentPeriodEnd.getTime() + GRACE_PERIOD_DAYS * DAY_MS);
      return [{ topic: PaymentsEventTopic.PAYMENT_FAILED, payload: new PaymentFailed(open.userId, open.id, graceUntil) }];
    }
    // Trial converted, dunning recovered, auto-renew back on, or a plan change (seats re-evaluate).
    return [{ topic: PaymentsEventTopic.SUBSCRIPTION_ACTIVATED, payload: new SubscriptionActivated(open.userId, open.id, snap.planId) }];
  }

  /** One append-only ledger row per charge / trial / refund event, on the buyer's store row. */
  private async recordLedger(event: RevenueCatEvent, userIds: readonly string[], tx: DatabaseTx): Promise<void> {
    // A sandbox purchase moves no money: no revenue row, no first-payment reward (invite payouts).
    if (event.environment === "SANDBOX") return;
    const entry = storeLedgerEntry(event);
    if (!entry) return;
    for (const userId of userIds) {
      const row = await this.subsRepo.findLatestByProviders(userId, STORE_PROVIDERS, tx);
      if (!row) continue;
      const providerEventId = `revenuecat:${event.id}`;
      const firstPaid = entry.type === TxType.RENEWAL && entry.amountMinor > 0 && !(await this.eventsRepo.hasSuccessfulCharge(userId, tx));
      const charges = entry.type === TxType.REFUND ? await this.eventsRepo.listForUserAdmin(userId, 50, tx) : [];
      await this.eventsRepo.appendTransaction({ subscriptionId: row.id, userId, ...entry, providerEventId, raw: event }, tx);
      if (firstPaid) {
        const paidAt = typeof event["purchased_at_ms"] === "number" ? new Date(event["purchased_at_ms"]) : new Date();
        await this.rewardEvents.append(new PaymentSucceeded(userId, row.id, providerEventId, entry.amountMinor, paidAt), tx);
      }
      const source = charges.find((t) => t.subscriptionId === row.id && t.type === TxType.RENEWAL && t.status === TxStatus.SUCCEEDED && t.amountMinor > 0);
      if (source) await this.rewardEvents.append(new PaymentRefunded(userId, row.id, -entry.amountMinor, source.providerEventId), tx);
      return;
    }
  }

  private publish(emits: readonly DomainEmit[]): void {
    for (const e of emits) this.events.emit(e.topic, e.payload);
  }
}
