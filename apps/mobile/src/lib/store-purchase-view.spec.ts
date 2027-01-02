import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import type { PlanDto, SubscriptionDto, SubscriptionView } from "@mentor/types";
import {
  classifyPurchaseError,
  confirmedTrialsOnly,
  matchStorePackages,
  storeQueryNeedsRetry,
  storeScreenMode,
} from "./store-purchase-view.ts";

const plan = (over: Partial<PlanDto> = {}): PlanDto => ({
  id: "premium-monthly",
  name: "Premium",
  periodMonths: 1,
  priceMinor: 24900,
  currency: "TRY",
  trialDays: 0,
  seatCount: 0,
  purchaseEnabled: true,
  redirectToMobile: false,
  storePurchaseEnabled: true,
  storeProductId: "premium_monthly",
  ...over,
});

const sub = (over: Partial<SubscriptionDto> = {}): SubscriptionDto => ({
  id: "s1",
  planId: "premium-monthly",
  status: "ACTIVE",
  startedAt: "2026-11-01T00:00:00.000Z",
  trialEndsAt: null,
  currentPeriodStart: null,
  currentPeriodEnd: "2026-12-01T00:00:00.000Z",
  cancelAtPeriodEnd: false,
  sponsored: false,
  store: null,
  ...over,
});

const view = (subscription: SubscriptionDto | null, isPremium = false): SubscriptionView =>
  ({ subscription, entitlement: { tier: isPremium ? "PREMIUM" : "FREE", isPremium, validUntil: null, reason: "" } }) as unknown as SubscriptionView;

describe("store screen data", () => {
  it("retries an unavailable subscription by itself and keeps its last good value on a later error", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    const paidView = view(sub(), true);
    let subscriptionUnavailable = true;
    const subscription = new QueryObserver(client, {
      queryKey: ["subscription"],
      queryFn: async () => {
        if (subscriptionUnavailable) throw new Error("Subscription request failed");
        return paidView;
      },
    });
    const plans = new QueryObserver(client, { queryKey: ["plans"], queryFn: async () => [plan()] });

    const [failedSubscription, loadedPlans] = await Promise.all([subscription.refetch(), plans.refetch()]);
    assert.equal(storeQueryNeedsRetry(failedSubscription), true);
    assert.equal(storeQueryNeedsRetry(loadedPlans), false);

    subscriptionUnavailable = false;
    const recovered = await subscription.refetch();
    assert.equal(storeQueryNeedsRetry(recovered), false);
    assert.ok(recovered.data);
    assert.ok(loadedPlans.data);
    assert.equal(storeScreenMode(recovered.data, loadedPlans.data, true), "web");

    subscriptionUnavailable = true;
    const refreshError = await subscription.refetch();
    assert.equal(refreshError.isError, true);
    assert.deepEqual(refreshError.data, paidView);
    assert.equal(storeQueryNeedsRetry(refreshError), false);
  });
});

describe("store screen mode", () => {
  it("sells when the student channel is on and the build has a store key", () => {
    assert.equal(storeScreenMode(view(null), [plan()], true), "buy");
  });

  it("stays closed without a store key or with the channel off", () => {
    assert.equal(storeScreenMode(view(null), [plan()], false), "closed");
    assert.equal(storeScreenMode(view(null), [plan({ storePurchaseEnabled: false })], true), "closed");
  });

  it("never sells a coach seat plan in the app", () => {
    assert.equal(storeScreenMode(view(null), [plan({ seatCount: 10 })], true), "closed");
  });

  it("sends a store buyer to the store, cancelled or past due included", () => {
    for (const status of ["ACTIVE", "TRIALING", "CANCELED", "PAST_DUE"] as const) {
      assert.equal(storeScreenMode(view(sub({ status, store: "APP_STORE" }), true), [plan()], true), "store");
    }
  });

  it("never sells over a web subscription, a pending web checkout included", () => {
    assert.equal(storeScreenMode(view(sub(), true), [plan()], true), "web");
    assert.equal(storeScreenMode(view(sub({ status: "INCOMPLETE" })), [plan()], true), "web");
  });

  it("shows a coach seat as sponsored", () => {
    assert.equal(storeScreenMode(view(sub({ sponsored: true }), true), [plan()], true), "sponsored");
  });

  it("sells again after the store subscription expired", () => {
    assert.equal(storeScreenMode(view(sub({ status: "EXPIRED", store: "PLAY_STORE" })), [plan()], true), "buy");
  });

  it("sells again once a store period ran out and the backend closed Premium", () => {
    assert.equal(storeScreenMode(view(sub({ status: "ACTIVE", store: "APP_STORE" })), [plan()], true), "buy");
  });

  it("leaves staff Premium alone", () => {
    assert.equal(storeScreenMode(view(null, true), [plan()], true), "premium");
  });
});

describe("store packages", () => {
  it("matches App Store and Play product ids to plans and drops what the store lacks", () => {
    const yearly = plan({ id: "premium-yearly", storeProductId: "premium_yearly", periodMonths: 12 });
    const packages = [
      { id: "a", product: { identifier: "premium_monthly:monthly-base" } },
      { id: "b", product: { identifier: "something_else" } },
    ];
    assert.deepEqual(
      matchStorePackages([plan(), yearly], packages).map((m) => [m.plan.id, m.pkg.id]),
      [["premium-monthly", "a"]],
    );
  });
});

describe("free trial offer", () => {
  it("keeps a trial only when the App Store confirms this buyer can still use it", () => {
    const pkg = (identifier: string) => ({ product: { identifier, introPrice: { price: 0 } } });
    const shown = confirmedTrialsOnly([pkg("can_use"), pkg("already_used"), pkg("unknown"), pkg("no_answer")], {
      can_use: { status: 2 },
      already_used: { status: 1 },
      unknown: { status: 0 },
    });
    assert.deepEqual(
      shown.filter((p) => p.product.introPrice).map((p) => p.product.identifier),
      ["can_use"],
    );
    assert.equal(shown.length, 4);
  });
});

describe("purchase errors", () => {
  it("tells a cancel, a pending payment and an already-owned purchase apart", () => {
    assert.equal(classifyPurchaseError({ code: "1", userCancelled: true }), "cancelled");
    assert.equal(classifyPurchaseError({ code: "20" }), "pending");
    assert.equal(classifyPurchaseError({ code: "6" }), "owned");
    assert.equal(classifyPurchaseError({ code: "7" }), "owned");
    assert.equal(classifyPurchaseError({ code: "10" }), "failed");
    assert.equal(classifyPurchaseError(new Error("x")), "failed");
    assert.equal(classifyPurchaseError(null), "failed");
  });
});
