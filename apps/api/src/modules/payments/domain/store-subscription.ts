import { z } from "zod";
import { SubscriptionStatus, SubscriptionStore } from "@mentor/types";
import { TxStatus, TxType } from "./payments.constants";

/**
 * Store purchases through RevenueCat (APP-142 Faz 5). Pure: the service fetches and writes, this
 * decides. RevenueCat recommends treating a webhook as "something changed" and reading the customer
 * back (`GET /v1/subscribers/{id}`), so the row always follows the latest snapshot. Replays,
 * out-of-order events and transfers then converge on the same state.
 */

/** The fields of a REST v1 `subscriber` this module reads. Unknown fields are ignored. */
export interface RevenueCatSubscriber {
  entitlements: Record<string, { expires_date: string | null; product_identifier: string }>;
  subscriptions: Record<
    string,
    {
      expires_date: string | null;
      purchase_date: string;
      period_type: string;
      store: string;
      is_sandbox: boolean;
      unsubscribe_detected_at: string | null;
      billing_issues_detected_at: string | null;
      refunded_at?: string | null;
    }
  >;
}

/** What our subscription row should say about this user's store purchase. */
export interface StoreSnapshot {
  planId: string;
  provider: SubscriptionStore;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
}

export interface SnapshotOptions {
  /** The RevenueCat entitlement that means Premium (`REVENUECAT_ENTITLEMENT_ID`). */
  entitlementId: string;
  now: Date;
}

const STORE_BY_RC: Record<string, SubscriptionStore> = {
  app_store: SubscriptionStore.APP_STORE,
  play_store: SubscriptionStore.PLAY_STORE,
};

export const STORE_PROVIDERS: readonly string[] = Object.values(SubscriptionStore);

export function isStoreProvider(provider: string): provider is SubscriptionStore {
  return STORE_PROVIDERS.includes(provider);
}

/** `premium-monthly` → `premium_monthly`: App Store and Google Play product ids allow no hyphen. */
export function storeProductIdForPlan(planId: string): string {
  return planId.replace(/-/g, "_");
}

/** The inverse. A Google Play `product:base-plan` id keeps only the product part. */
export function planIdForStoreProduct(productId: string): string {
  return (productId.split(":")[0] ?? productId).replace(/_/g, "-");
}

/**
 * The row state for one subscriber, or null when they have no store purchase we sell (no Premium
 * entitlement, a promotional grant, a lifetime product).
 *
 * Sandbox purchases count, production included: App Review buys in the sandbox against the
 * production server, and only TestFlight builds and Play license testers can make one. Sandbox
 * subscriptions renew on an accelerated clock and end on their own within days.
 */
export function resolveStoreSnapshot(
  subscriber: RevenueCatSubscriber,
  { entitlementId, now }: SnapshotOptions,
): StoreSnapshot | null {
  const entitlement = subscriber.entitlements[entitlementId];
  if (!entitlement) return null;
  const productId = entitlement.product_identifier.split(":")[0] ?? entitlement.product_identifier;
  const sub = subscriber.subscriptions[productId] ?? subscriber.subscriptions[entitlement.product_identifier];
  if (!sub) return null;
  const provider = STORE_BY_RC[sub.store];
  if (!provider || !sub.expires_date) return null;

  const periodEnd = new Date(sub.expires_date);
  const trial = sub.period_type.toLowerCase() === "trial";
  const cancelAtPeriodEnd = sub.unsubscribe_detected_at != null;
  return {
    planId: planIdForStoreProduct(productId),
    provider,
    status: storeStatus(sub, periodEnd, now, trial, cancelAtPeriodEnd),
    currentPeriodStart: new Date(sub.purchase_date),
    currentPeriodEnd: periodEnd,
    trialEndsAt: trial ? periodEnd : null,
    cancelAtPeriodEnd,
  };
}

function storeStatus(
  sub: RevenueCatSubscriber["subscriptions"][string],
  periodEnd: Date,
  now: Date,
  trial: boolean,
  cancelAtPeriodEnd: boolean,
): SubscriptionStatus {
  if (sub.refunded_at) return SubscriptionStatus.EXPIRED;
  if (periodEnd.getTime() <= now.getTime()) {
    // The store keeps retrying a failed renewal; our own dunning grace (GRACE_PERIOD_DAYS from the
    // period end) decides access, the same rule the web uses.
    return sub.billing_issues_detected_at && !cancelAtPeriodEnd ? SubscriptionStatus.PAST_DUE : SubscriptionStatus.EXPIRED;
  }
  if (cancelAtPeriodEnd) return SubscriptionStatus.CANCELED;
  return trial ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE;
}

/** The webhook body: `{ api_version, event }`. RevenueCat adds fields and types without notice. */
export const revenueCatWebhookSchema = z.looseObject({
  event: z.looseObject({
    id: z.string().min(1),
    type: z.string().min(1),
    app_user_id: z.string().optional(),
    original_app_user_id: z.string().optional(),
    aliases: z.array(z.string()).optional(),
    transferred_from: z.array(z.string()).optional(),
    transferred_to: z.array(z.string()).optional(),
    environment: z.string().optional(),
    period_type: z.string().optional(),
    price_in_purchased_currency: z.number().nullable().optional(),
    currency: z.string().nullable().optional(),
    cancel_reason: z.string().nullable().optional(),
  }),
});
export type RevenueCatEvent = z.infer<typeof revenueCatWebhookSchema>["event"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Our users an event may have changed. The app logs in with our user id, so anonymous RevenueCat ids
 * (`$RCAnonymousID:…`) are never ours. A TRANSFER moves the purchase, so both sides are re-read.
 */
export function affectedUserIds(event: RevenueCatEvent): string[] {
  const ids = [
    event.app_user_id,
    event.original_app_user_id,
    ...(event.aliases ?? []),
    ...(event.transferred_from ?? []),
    ...(event.transferred_to ?? []),
  ].filter((id): id is string => typeof id === "string" && UUID.test(id));
  return [...new Set(ids.map((id) => id.toLowerCase()))];
}

const CHARGE_EVENTS = new Set(["INITIAL_PURCHASE", "RENEWAL", "NON_RENEWING_PURCHASE"]);

export interface StoreLedgerEntry {
  type: TxType;
  status: TxStatus;
  amountMinor: number;
  currency: string;
}

/**
 * The append-only ledger row an event stands for: a charge, a trial start or a refund. The store is
 * the merchant of record, so no e-Arşiv invoice follows. Everything else (cancel, billing issue,
 * expiry) changes access only and is already covered by the snapshot.
 */
export function storeLedgerEntry(event: RevenueCatEvent): StoreLedgerEntry | null {
  const amountMinor = Math.round((event.price_in_purchased_currency ?? 0) * 100);
  const currency = (event.currency ?? "TRY").toUpperCase();
  if (CHARGE_EVENTS.has(event.type)) {
    return event.period_type?.toUpperCase() === "TRIAL"
      ? { type: TxType.TRIAL_START, status: TxStatus.SUCCEEDED, amountMinor: 0, currency }
      : { type: TxType.RENEWAL, status: TxStatus.SUCCEEDED, amountMinor: Math.abs(amountMinor), currency };
  }
  // CUSTOMER_SUPPORT is a refund through the store (Apple support, Play refund).
  if (event.type === "CANCELLATION" && event.cancel_reason === "CUSTOMER_SUPPORT" && amountMinor !== 0) {
    return { type: TxType.REFUND, status: TxStatus.REFUNDED, amountMinor: -Math.abs(amountMinor), currency };
  }
  return null;
}
