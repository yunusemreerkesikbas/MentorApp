import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SubscriptionDto, SubscriptionView } from "@mentor/types";
import { nextPremiumMoment, type PremiumMemory } from "./premium-moments.ts";

const view = (premium: boolean, sub: Partial<SubscriptionDto> | null = {}): SubscriptionView =>
  ({
    entitlement: { tier: premium ? "PREMIUM" : "FREE", isPremium: premium, validUntil: null, reason: premium ? "ACTIVE" : "NONE" },
    subscription: sub
      ? ({ id: "s1", planId: "premium-monthly", status: "ACTIVE", cancelAtPeriodEnd: false, sponsored: false, store: "APP_STORE", ...sub } as SubscriptionDto)
      : null,
  }) as SubscriptionView;

const free: PremiumMemory = { premium: false, sponsored: false, cancelSeen: null };
const on: PremiumMemory = { premium: true, sponsored: false, cancelSeen: null };

describe("premium moments", () => {
  it("only learns on the first look", () => {
    assert.equal(nextPremiumMoment(view(true), null).moment, null);
    assert.equal(nextPremiumMoment(view(true, { cancelAtPeriodEnd: true }), null).memory.cancelSeen, "s1");
  });

  it("welcomes a new Premium once", () => {
    const step = nextPremiumMoment(view(true), free);
    assert.equal(step.moment, "start");
    assert.equal(nextPremiumMoment(view(true), step.memory).moment, null);
  });

  it("shows a switched-off renewal once, and again after a later cancel", () => {
    const step = nextPremiumMoment(view(true, { cancelAtPeriodEnd: true }), on);
    assert.equal(step.moment, "cancel");
    assert.equal(nextPremiumMoment(view(true, { cancelAtPeriodEnd: true }), step.memory).moment, null);
    const renewed = nextPremiumMoment(view(true), step.memory).memory;
    assert.equal(nextPremiumMoment(view(true, { cancelAtPeriodEnd: true }), renewed).moment, "cancel");
  });

  it("says goodbye when Premium ends", () => {
    assert.equal(nextPremiumMoment(view(false, null), { ...on, cancelSeen: "s1" }).moment, "end");
  });

  it("skips a coach's seat both ways", () => {
    assert.equal(nextPremiumMoment(view(true, { sponsored: true }), free).moment, null);
    assert.equal(nextPremiumMoment(view(false, null), { ...on, sponsored: true }).moment, null);
  });
});
