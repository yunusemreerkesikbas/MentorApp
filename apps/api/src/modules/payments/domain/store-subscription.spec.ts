import { describe, expect, it } from "vitest";
import {
  affectedUserIds,
  planIdForStoreProduct,
  resolveStoreSnapshot,
  revenueCatWebhookSchema,
  storeLedgerEntry,
  storeProductIdForPlan,
  type RevenueCatEvent,
  type RevenueCatSubscriber,
} from "./store-subscription";

const NOW = new Date("2026-11-23T12:00:00Z");
const OPTS = { entitlementId: "premium", acceptSandbox: false, now: NOW };
const USER = "6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function subscriber(sub: Partial<RevenueCatSubscriber["subscriptions"][string]> = {}, product = "premium_monthly"): RevenueCatSubscriber {
  return {
    entitlements: { premium: { expires_date: "2026-12-20T12:00:00Z", product_identifier: product } },
    subscriptions: {
      [product.split(":")[0]!]: {
        expires_date: "2026-12-20T12:00:00Z",
        purchase_date: "2026-11-20T12:00:00Z",
        period_type: "normal",
        store: "app_store",
        is_sandbox: false,
        unsubscribe_detected_at: null,
        billing_issues_detected_at: null,
        refunded_at: null,
        ...sub,
      },
    },
  };
}

function event(partial: Partial<RevenueCatEvent>): RevenueCatEvent {
  return { id: "evt-1", type: "RENEWAL", app_user_id: USER, ...partial } as RevenueCatEvent;
}

describe("store product ids", () => {
  it("maps plan ids to store ids and back, ignoring a Play base plan", () => {
    expect(storeProductIdForPlan("premium-monthly")).toBe("premium_monthly");
    expect(planIdForStoreProduct("premium_monthly")).toBe("premium-monthly");
    expect(planIdForStoreProduct("premium_yearly:yearly-base")).toBe("premium-yearly");
  });
});

describe("resolveStoreSnapshot", () => {
  it("reads an active App Store subscription as ACTIVE until its expiry", () => {
    expect(resolveStoreSnapshot(subscriber(), OPTS)).toEqual({
      planId: "premium-monthly",
      provider: "APP_STORE",
      status: "ACTIVE",
      currentPeriodStart: new Date("2026-11-20T12:00:00Z"),
      currentPeriodEnd: new Date("2026-12-20T12:00:00Z"),
      trialEndsAt: null,
      cancelAtPeriodEnd: false,
    });
  });

  it("reads a Play trial as TRIALING with its end date", () => {
    const snap = resolveStoreSnapshot(subscriber({ period_type: "trial", store: "play_store" }, "premium_monthly:monthly"), OPTS);
    expect(snap).toMatchObject({ provider: "PLAY_STORE", status: "TRIALING", trialEndsAt: new Date("2026-12-20T12:00:00Z") });
  });

  it("keeps access to the period end after the user turned auto-renew off", () => {
    expect(resolveStoreSnapshot(subscriber({ unsubscribe_detected_at: "2026-11-21T00:00:00Z" }), OPTS))
      .toMatchObject({ status: "CANCELED", cancelAtPeriodEnd: true });
  });

  it("moves a lapsed period with a billing issue into dunning, a plain lapse to EXPIRED", () => {
    const lapsed = { expires_date: "2026-11-22T12:00:00Z" };
    expect(resolveStoreSnapshot(subscriber({ ...lapsed, billing_issues_detected_at: "2026-11-22T12:00:00Z" }), OPTS)?.status).toBe("PAST_DUE");
    expect(resolveStoreSnapshot(subscriber(lapsed), OPTS)?.status).toBe("EXPIRED");
  });

  it("ends access at once when the store refunded the purchase", () => {
    expect(resolveStoreSnapshot(subscriber({ refunded_at: "2026-11-22T00:00:00Z" }), OPTS)?.status).toBe("EXPIRED");
  });

  it("ignores sandbox purchases unless they are accepted", () => {
    expect(resolveStoreSnapshot(subscriber({ is_sandbox: true }), OPTS)).toBeNull();
    expect(resolveStoreSnapshot(subscriber({ is_sandbox: true }), { ...OPTS, acceptSandbox: true })?.status).toBe("ACTIVE");
  });

  it("returns null without the Premium entitlement or for a store we do not sell through", () => {
    expect(resolveStoreSnapshot({ entitlements: {}, subscriptions: {} }, OPTS)).toBeNull();
    expect(resolveStoreSnapshot(subscriber({ store: "promotional" }), OPTS)).toBeNull();
  });
});

describe("revenueCatWebhookSchema", () => {
  it("accepts unknown fields and rejects a body without an event id", () => {
    expect(revenueCatWebhookSchema.safeParse({ api_version: "1.0", event: { id: "e", type: "NEW_TYPE", extra: 1 } }).success).toBe(true);
    expect(revenueCatWebhookSchema.safeParse({ event: { type: "RENEWAL" } }).success).toBe(false);
  });
});

describe("affectedUserIds", () => {
  it("keeps our UUIDs once and drops anonymous ids", () => {
    expect(affectedUserIds(event({ original_app_user_id: "$RCAnonymousID:abc", aliases: [USER, "$RCAnonymousID:abc"] }))).toEqual([USER]);
  });

  it("re-reads both sides of a transfer", () => {
    expect(affectedUserIds(event({ type: "TRANSFER", app_user_id: undefined, transferred_from: [OTHER], transferred_to: [USER] })))
      .toEqual([OTHER, USER]);
  });
});

describe("storeLedgerEntry", () => {
  it("records a paid charge in minor units of the purchased currency", () => {
    expect(storeLedgerEntry(event({ type: "INITIAL_PURCHASE", price_in_purchased_currency: 249.99, currency: "try" })))
      .toEqual({ type: "RENEWAL", status: "SUCCEEDED", amountMinor: 24999, currency: "TRY" });
  });

  it("records a trial start as a zero row", () => {
    expect(storeLedgerEntry(event({ type: "INITIAL_PURCHASE", period_type: "TRIAL", price_in_purchased_currency: 0 })))
      .toMatchObject({ type: "TRIAL_START", amountMinor: 0 });
  });

  it("records a support refund as a negative row and ignores access-only events", () => {
    expect(storeLedgerEntry(event({ type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT", price_in_purchased_currency: -249.99, currency: "TRY" })))
      .toEqual({ type: "REFUND", status: "REFUNDED", amountMinor: -24999, currency: "TRY" });
    expect(storeLedgerEntry(event({ type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE", price_in_purchased_currency: 249.99 }))).toBeNull();
    expect(storeLedgerEntry(event({ type: "BILLING_ISSUE" }))).toBeNull();
    expect(storeLedgerEntry(event({ type: "EXPIRATION" }))).toBeNull();
  });
});
