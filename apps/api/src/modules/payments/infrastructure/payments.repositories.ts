import { Inject, Injectable } from "@nestjs/common";
import { and, asc, count, desc, eq, gt, gte, inArray, lte, ne, notInArray, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database, DatabaseTx } from "../../../database/drizzle";
import { withServiceContext, withUserContext } from "../../../database/rls";
import { paymentTransactions, paymentWebhookEvents, plans, subscriptions } from "../../../database/schema";
import {
  COACH_SEAT_PLAN_ID,
  SUBSCRIPTION_PROVIDER_SPONSOR,
  SubscriptionStatus,
} from "@mentor/types";
import { GRACE_PERIOD_DAYS } from "../domain/payments.constants";
import { TxStatus, TxType } from "../domain/payments.constants";

export type PlanRow = typeof plans.$inferSelect;
export type SubscriptionRow = typeof subscriptions.$inferSelect;

/**
 * Webhook-path methods accept an optional caller transaction so record + state-apply +
 * ledger run atomically in ONE service-context tx (see WebhookService). Without a `tx`,
 * each method opens its own `withServiceContext` as before (other callers unchanged).
 */
type Exec = DatabaseTx;
function onServiceTx<T>(
  db: Database,
  tx: Exec | undefined,
  fn: (tx: Exec) => Promise<T>,
): Promise<T> {
  return tx ? fn(tx) : withServiceContext(db, fn);
}

const TERMINAL = [SubscriptionStatus.EXPIRED];
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class PlansRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * The public catalog: what a student may actually buy.
   *
   * `coach-seat` is excluded by name. It is an active plan (a sponsored subscription's FK points
   * at it) but it is not a product — it is priced 0, has no trial and is never checked out, so
   * listing it would put a free "plan" on the pricing screen and, with `purchaseEnabled` being a
   * global switch rather than a per-plan one, a buy button next to it.
   */
  async findActive(): Promise<PlanRow[]> {
    return this.db
      .select()
      .from(plans)
      .where(and(eq(plans.isActive, true), ne(plans.id, COACH_SEAT_PLAN_ID)));
  }

  /** `plans` has no RLS → reads via the caller tx (webhook path) or the pool directly. */
  async findById(id: string, tx?: Exec): Promise<PlanRow | undefined> {
    const exec = tx ?? this.db;
    const rows = await exec.select().from(plans).where(eq(plans.id, id)).limit(1);
    return rows[0];
  }

  async findAll(): Promise<PlanRow[]> {
    return this.db.select().from(plans);
  }

  async update(
    id: string,
    patch: {
      name?: string;
      priceMinor?: number;
      trialDays?: number;
      isActive?: boolean;
    },
  ): Promise<PlanRow | undefined> {
    const rows = await this.db
      .update(plans)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(plans.id, id))
      .returning();
    return rows[0];
  }
}

@Injectable()
export class SubscriptionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** The user's single non-terminal subscription (partial-unique enforced in DB). */
  async findOpenForUser(userId: string, tx?: Exec): Promise<SubscriptionRow | undefined> {
    const read = async (exec: Exec) => {
      const rows = await exec
        .select()
        .from(subscriptions)
        .where(and(eq(subscriptions.userId, userId), notInArray(subscriptions.status, TERMINAL)))
        .limit(1);
      return rows[0];
    };
    return tx ? read(tx) : withUserContext(this.db, { userId }, read);
  }

  /** The user's newest store-billed row in any state: a store refund may land after it expired. */
  async findLatestByProviders(userId: string, providers: readonly string[], tx: Exec): Promise<SubscriptionRow | undefined> {
    const rows = await tx
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.provider, [...providers])))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1);
    return rows[0];
  }

  /**
   * The open subscription of each of these users, in one query (W8 seats ask about a whole roster).
   * SERVICE context: the rows belong to several users, so a per-user RLS context cannot read them.
   */
  async listOpenForUsers(userIds: readonly string[]): Promise<SubscriptionRow[]> {
    if (userIds.length === 0) return [];
    return withServiceContext(this.db, (tx) =>
      tx
        .select()
        .from(subscriptions)
        .where(
          and(
            inArray(subscriptions.userId, [...userIds]),
            notInArray(subscriptions.status, TERMINAL),
          ),
        ),
    );
  }

  /** Trial-once rule (§7): has this user EVER had a subscription row? */
  async hasAnyForUser(userId: string, tx?: Exec): Promise<boolean> {
    return onServiceTx(this.db, tx, async (tx) => {
      const rows = await tx
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.userId, userId),
            // A coach's sponsored seat must not burn the student's own trial. They never chose
            // it, never carded it, and the moment coaching ends is exactly when a trial is worth
            // the most — walking them into a full-price wall would be the worst possible timing.
            ne(subscriptions.provider, SUBSCRIPTION_PROVIDER_SPONSOR),
            ne(subscriptions.status, SubscriptionStatus.INCOMPLETE),
          ),
        )
        .limit(1);
      return rows.length > 0;
    });
  }

  /**
   * The live sponsored subscription a coach link is paying for, if any.
   *
   * Scoped to non-terminal rows because a re-linked pair reuses the SAME `coach_students.id`: an
   * earlier, already-expired sponsorship for that link can still be sitting in the table, and
   * reviving the wrong row would hand back premium that was correctly taken away.
   */
  async findOpenBySponsorLink(linkId: string): Promise<SubscriptionRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select()
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.sponsorLinkId, linkId),
            notInArray(subscriptions.status, TERMINAL),
          ),
        )
        .limit(1);
      return rows[0];
    });
  }

  /**
   * End a sponsorship now.
   *
   * Writes EXPIRED directly instead of only setting `currentPeriodEnd` and leaving it to the
   * sweeper: `listMaybeRanOut` deliberately waits out the dunning grace, so the row would stay
   * non-terminal for three more days and `findOpenForUser` would keep reporting it — which would
   * block the student from starting their own checkout at the one moment they are most likely to.
   */
  async expireSponsorship(id: string, now: Date, tx?: Exec): Promise<void> {
    await onServiceTx(this.db, tx, async (tx) => {
      await tx
        .update(subscriptions)
        .set({ status: SubscriptionStatus.EXPIRED, currentPeriodEnd: now, updatedAt: now })
        .where(eq(subscriptions.id, id));
    });
  }

  /**
   * Live sponsored seats: the user ids the platform is currently paying AI for.
   *
   * Ids rather than a count, because the cost question can only be answered by handing them to the
   * AI module — the two tables live in different modules and joining them in SQL would move the
   * boundary into the database. `limit` caps that hand-off; the caller reports truncation rather
   * than quietly averaging over a partial cohort.
   */
  async listSponsoredUserIds(limit: number): Promise<string[]> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ userId: subscriptions.userId })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.provider, SUBSCRIPTION_PROVIDER_SPONSOR),
            notInArray(subscriptions.status, TERMINAL),
          ),
        )
        .limit(limit);
      return rows.map((row) => row.userId);
    });
  }

  /**
   * How many sponsored seats are live. A real count, not the length of the id page above: past the
   * metric's ceiling that list stops growing, and reporting its length as the seat count would
   * quietly cap a platform-wide number at the size of one query.
   */
  async countSponsoredSeats(): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ n: count() })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.provider, SUBSCRIPTION_PROVIDER_SPONSOR),
            notInArray(subscriptions.status, TERMINAL),
          ),
        );
      return rows[0]?.n ?? 0;
    });
  }

  /**
   * End every live sponsorship at once — the kill switch.
   *
   * EXPIRED outright, for the same reason {@link expireSponsorship} does it: the sweeper waits out
   * the dunning grace, and a switch thrown because premium is costing too much cannot mean "in
   * three days". Rows are updated, never deleted; who had access when survives.
   */
  async expireAllSponsored(now: Date): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .update(subscriptions)
        .set({ status: SubscriptionStatus.EXPIRED, currentPeriodEnd: now, updatedAt: now })
        .where(
          and(
            eq(subscriptions.provider, SUBSCRIPTION_PROVIDER_SPONSOR),
            notInArray(subscriptions.status, TERMINAL),
          ),
        )
        .returning({ id: subscriptions.id });
      return rows.length;
    });
  }

  async findByProviderRef(providerRef: string, tx?: Exec): Promise<SubscriptionRow | undefined> {
    return onServiceTx(this.db, tx, async (exec) => {
      const rows = await exec
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.providerRef, providerRef))
        .for("update")
        .limit(1);
      return rows[0];
    });
  }

  async create(
    data: typeof subscriptions.$inferInsert,
    tx?: Exec,
  ): Promise<SubscriptionRow> {
    return onServiceTx(this.db, tx, async (exec) => {
      const rows = await exec.insert(subscriptions).values(data).returning();
      return rows[0]!;
    });
  }

  /**
   * The user's most recent subscription in any state, terminal included — the WIN_BACK signal.
   * `findOpenForUser` cannot serve this: an EXPIRED row is exactly what we are looking for.
   */
  async findLatestForUser(userId: string): Promise<SubscriptionRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .orderBy(desc(subscriptions.createdAt))
        .limit(1);
      return rows[0];
    });
  }

  /**
   * Keyset page of rows whose paid time may have run out — the expiry sweeper's candidate set.
   *
   * The SQL predicate is deliberately WIDER than the real rule: it uses the longest possible
   * cut-off (period end + dunning grace) so no row is missed, and the caller confirms each one
   * with `hasRunOut` before writing. Narrowing the rule here would fork it from
   * `computeEntitlement`, which is the thing we are trying not to do.
   */
  async listMaybeRanOut(now: Date, limit: number, afterId: string | null): Promise<SubscriptionRow[]> {
    const graceCutoff = new Date(now.getTime() - GRACE_PERIOD_DAYS * DAY_MS);
    return withServiceContext(this.db, (tx) =>
      tx
        .select()
        .from(subscriptions)
        .where(
          and(
            notInArray(subscriptions.status, [
              SubscriptionStatus.EXPIRED,
              SubscriptionStatus.INCOMPLETE,
            ]),
            lte(subscriptions.currentPeriodEnd, graceCutoff),
            afterId ? gt(subscriptions.id, afterId) : undefined,
          ),
        )
        .orderBy(asc(subscriptions.id))
        .limit(limit),
    );
  }

  /**
   * Retire one row. Guarded on the status we read, so a concurrent webhook that already moved it
   * wins and the sweeper writes nothing. Returns false when the row moved on.
   */
  async markExpired(id: string, fromStatus: string, tx?: Exec): Promise<boolean> {
    return onServiceTx(this.db, tx, async (exec) => {
      const rows = await exec
        .update(subscriptions)
        .set({ status: SubscriptionStatus.EXPIRED, updatedAt: new Date() })
        .where(and(eq(subscriptions.id, id), eq(subscriptions.status, fromStatus)))
        .returning({ id: subscriptions.id });
      return rows.length > 0;
    });
  }

  /**
   * Discard only a never-confirmed INCOMPLETE checkout after definitive provider rejection/cancel.
   * Unknown outcomes retain the row. Deletion keeps trial-once intact because this checkout never
   * granted access; confirmed subscriptions retain their history.
   */
  async deleteById(id: string, tx?: Exec): Promise<void> {
    await onServiceTx(this.db, tx, async (tx) => {
      await tx.delete(subscriptions).where(eq(subscriptions.id, id));
    });
  }

  async update(
    id: string,
    patch: Partial<typeof subscriptions.$inferInsert>,
    tx?: Exec,
  ): Promise<SubscriptionRow | undefined> {
    return onServiceTx(this.db, tx, async (exec) => {
      const rows = await exec
        .update(subscriptions)
        .set(patch)
        .where(eq(subscriptions.id, id))
        .returning();
      return rows[0];
    });
  }

  /**
   * Row-lock a subscription for the duration of the caller tx (`SELECT … FOR UPDATE`).
   * Serializes concurrent admin refunds on the same subscription so the cap can't be raced.
   */
  async lockById(id: string, tx: Exec): Promise<SubscriptionRow | undefined> {
    const rows = await tx.select().from(subscriptions).where(eq(subscriptions.id, id)).for("update");
    return rows[0];
  }

  /** Admin metrics (W6) — subscription counts by status, single scan (SERVICE context). */
  /**
   * Subscription counts for the admin dashboard.
   *
   * Sponsored seats are excluded. They are Premium the platform gave away, not Premium anyone
   * bought, and `total` is the denominator of `conversionRate` — leaving them in would make the
   * funnel look worse every time a coach helped somebody. Revenue and `payingSubscriptions` need
   * no such clause: both read the ledger, and a seat never writes one.
   */
  async countByStatus(): Promise<{
    trialing: number;
    active: number;
    pastDue: number;
    canceled: number;
    expired: number;
    total: number;
  }> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({
          trialing: sql<number>`count(*) filter (where ${subscriptions.status} = 'TRIALING')::int`,
          active: sql<number>`count(*) filter (where ${subscriptions.status} = 'ACTIVE')::int`,
          pastDue: sql<number>`count(*) filter (where ${subscriptions.status} = 'PAST_DUE')::int`,
          canceled: sql<number>`count(*) filter (where ${subscriptions.status} = 'CANCELED')::int`,
          expired: sql<number>`count(*) filter (where ${subscriptions.status} = 'EXPIRED')::int`,
          total: sql<number>`count(*)::int`,
        })
        .from(subscriptions)
        .where(ne(subscriptions.provider, SUBSCRIPTION_PROVIDER_SPONSOR));
      return rows[0]!;
    });
  }
}

@Injectable()
export class PaymentEventsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Idempotency belt: record the webhook event; returns false when (provider,eventId)
   * was already processed (ON CONFLICT DO NOTHING → no row returned).
   */
  async recordWebhookOnce(
    input: {
      provider: string;
      eventId: string;
      type: string;
      payload: unknown;
    },
    tx?: Exec,
  ): Promise<boolean> {
    return onServiceTx(this.db, tx, async (exec) => {
      const rows = await exec
        .insert(paymentWebhookEvents)
        .values({
          provider: input.provider,
          eventId: input.eventId,
          type: input.type,
          payload: input.payload as object,
        })
        .onConflictDoNothing()
        .returning({ id: paymentWebhookEvents.id });
      return rows.length > 0;
    });
  }

  async isPaymentRefunded(userId: string, paymentId: string): Promise<boolean> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.select({ id: paymentTransactions.id }).from(paymentTransactions)
        .where(and(eq(paymentTransactions.userId, userId), eq(paymentTransactions.type, TxType.REFUND),
          eq(paymentTransactions.status, TxStatus.REFUNDED),
          sql`${paymentTransactions.raw}->>'sourcePaymentId' = ${paymentId}`)).limit(1);
      return rows.length > 0;
    });
  }

  /**
   * Same filter as {@link hasSuccessfulCharge} without the advisory lock: a plain read for consumers
   * outside the payment path (invite redeem), which must never serialize behind a checkout.
   */
  async hasPositiveCharge(userId: string): Promise<boolean> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.select({ id: paymentTransactions.id }).from(paymentTransactions)
        .where(and(eq(paymentTransactions.userId, userId), eq(paymentTransactions.status, TxStatus.SUCCEEDED),
          eq(paymentTransactions.type, TxType.RENEWAL), gt(paymentTransactions.amountMinor, 0))).limit(1);
      return rows.length > 0;
    });
  }

  async hasSuccessfulCharge(userId: string, tx: Exec): Promise<boolean> {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"first-payment:" + userId}, 0))`);
    const rows = await tx.select({ id: paymentTransactions.id }).from(paymentTransactions)
      .where(and(eq(paymentTransactions.userId, userId), eq(paymentTransactions.status, TxStatus.SUCCEEDED),
        eq(paymentTransactions.type, TxType.RENEWAL), gt(paymentTransactions.amountMinor, 0))).limit(1);
    return rows.length > 0;
  }

  /** Append-only charge ledger (never updated, never deleted — §3). */
  async appendTransaction(
    input: {
      subscriptionId: string;
      userId: string;
      type: TxType;
      amountMinor: number;
      currency: string;
      status: TxStatus;
      providerEventId: string;
      raw?: unknown;
    },
    tx?: Exec,
  ): Promise<void> {
    await onServiceTx(this.db, tx, async (exec) => {
      await exec
        .insert(paymentTransactions)
        .values({ ...input, raw: (input.raw ?? {}) as object })
        .onConflictDoNothing(); // providerEventId unique → replayed charge is a no-op
    });
  }

  /** Self-read for the user's billing history (W6 admin uses SERVICE context later). */
  async listForUser(userId: string) {
    return withUserContext(this.db, { userId }, async (tx) =>
      tx
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.userId, userId))
        .orderBy(desc(paymentTransactions.createdAt)),
    );
  }

  /**
   * Admin cross-user read of a user's billing history (SERVICE context; role-gated controller).
   * Accepts a caller tx so the refund use-case can read + cap + append atomically (one tx).
   */
  async listForUserAdmin(userId: string, limit = 50, tx?: Exec) {
    return onServiceTx(this.db, tx, async (exec) =>
      exec
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.userId, userId))
        .orderBy(desc(paymentTransactions.createdAt))
        .limit(limit),
    );
  }

  /** Admin metrics (W6) — Σ successful renewal revenue since `since` (minor units). SERVICE ctx. */
  async sumRenewalSince(since: Date): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ total: sql<number>`coalesce(sum(${paymentTransactions.amountMinor}), 0)::int` })
        .from(paymentTransactions)
        .where(
          and(
            eq(paymentTransactions.type, "RENEWAL"),
            eq(paymentTransactions.status, "SUCCEEDED"),
            gte(paymentTransactions.createdAt, since),
          ),
        );
      return rows[0]?.total ?? 0;
    });
  }

  /** Admin metrics (W6) — Σ refunded amount since `since` (positive minor units). SERVICE ctx. */
  async sumRefundedSince(since: Date): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({
          total: sql<number>`coalesce(sum(abs(${paymentTransactions.amountMinor})), 0)::int`,
        })
        .from(paymentTransactions)
        .where(and(eq(paymentTransactions.type, "REFUND"), gte(paymentTransactions.createdAt, since)));
      return rows[0]?.total ?? 0;
    });
  }

  /** Admin metrics (W6) — distinct subscriptions that have ever had a successful charge. SERVICE ctx. */
  async countPayingSubscriptions(): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ n: sql<number>`count(distinct ${paymentTransactions.subscriptionId})::int` })
        .from(paymentTransactions)
        .where(and(eq(paymentTransactions.type, "RENEWAL"), eq(paymentTransactions.status, "SUCCEEDED")));
      return rows[0]?.n ?? 0;
    });
  }
}
