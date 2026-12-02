import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EntitlementDto, PlanDto, SubscriptionDto } from "@mentor/types";
import { listSubscriptionFacts, subscriptionChipKey } from "./subscription-facts.ts";

const plan = { id: "premium-monthly", name: "Premium Aylık", priceMinor: 24900, periodMonths: 1 } as PlanDto;
const entitlement = (reason: string, validUntil: string | null = "2026-12-30T10:00:00Z"): EntitlementDto => ({
  tier: "PREMIUM",
  isPremium: true,
  validUntil,
  reason,
});
const sub = (over: Partial<SubscriptionDto> = {}): SubscriptionDto => ({
  id: "s1",
  planId: "premium-monthly",
  status: "ACTIVE",
  startedAt: "2026-11-30T10:00:00Z",
  trialEndsAt: null,
  currentPeriodStart: "2026-11-30T10:00:00Z",
  currentPeriodEnd: "2026-12-30T10:00:00Z",
  cancelAtPeriodEnd: false,
  sponsored: false,
  store: "APP_STORE",
  ...over,
} as SubscriptionDto);

const ids = (facts: { id: string }[]) => facts.map((f) => f.id);

describe("subscription facts", () => {
  it("lists a renewing store subscription without our plan price", () => {
    const facts = listSubscriptionFacts({ entitlement: entitlement("ACTIVE"), subscription: sub(), plan });
    assert.deepEqual(ids(facts), ["billing", "started", "next_renewal", "renewal"]);
    assert.equal(facts.at(-1)?.renewal, "auto");
  });

  it("shows the price for a web subscription", () => {
    const facts = listSubscriptionFacts({ entitlement: entitlement("ACTIVE"), subscription: sub({ store: null }), plan });
    assert.deepEqual(facts[0], { id: "price", priceMinor: 24900 });
  });

  it("turns the renewal date into an end date once cancelled", () => {
    const facts = listSubscriptionFacts({
      entitlement: entitlement("CANCELED_PERIOD"),
      subscription: sub({ cancelAtPeriodEnd: true }),
      plan,
    });
    assert.deepEqual(ids(facts), ["billing", "started", "access_ends", "renewal"]);
    assert.equal(facts.at(-1)?.renewal, "stops");
  });

  it("does not repeat the trial end as the renewal date", () => {
    const facts = listSubscriptionFacts({
      entitlement: entitlement("TRIALING", "2026-12-07T10:00:00Z"),
      subscription: sub({ trialEndsAt: "2026-12-07T10:00:00Z", currentPeriodEnd: "2026-12-07T10:00:00Z" }),
      plan,
    });
    assert.deepEqual(ids(facts), ["billing", "started", "trial_ends", "renewal"]);
  });

  it("shows one chip, none once cancelled", () => {
    assert.equal(subscriptionChipKey("ACTIVE", false), "reason_active");
    assert.equal(subscriptionChipKey("ACTIVE", true), null);
    assert.equal(subscriptionChipKey("CANCELED_PERIOD", false), null);
  });
});
