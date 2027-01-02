import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CoachAccessDto } from "@mentor/types";
import { coachGate, coachUnlockView, messagesLeft } from "./coach-composer-access.ts";
import type { RewardedRow } from "./rewarded-ad.ts";

const SHORT: CoachAccessDto = {
  canChat: false, mode: "NONE", reason: "INSUFFICIENT_COIN", chatCost: 50, freeCoinMessagesRemainingToday: 3,
};
const READY_AD: RewardedRow = { kind: "ready", rewardCoin: 25, remaining: 3 };
const view = (over: Partial<Parameters<typeof coachUnlockView>[0]> = {}) =>
  coachUnlockView({ gate: "coin", access: SHORT, coin: 25, ad: READY_AD, canSell: true, ...over });

describe("messagesLeft", () => {
  it("counts only the messages that can be sent", () => {
    assert.equal(messagesLeft({ canChat: true, mode: "COIN", freeCoinMessagesRemainingToday: 3 }), 3);
    assert.equal(messagesLeft({ canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 4 }), 4);
    assert.equal(messagesLeft(SHORT), undefined);
    assert.equal(messagesLeft(), undefined);
  });
});

describe("coachGate", () => {
  it("opens the sheet only for refusals the student can act on", () => {
    assert.equal(coachGate("INSUFFICIENT_COIN"), "coin");
    assert.equal(coachGate("AI_RATE_LIMITED"), "spent");
    assert.equal(coachGate("AI_CHAT_QUOTA_EXCEEDED"), "quota");
    assert.equal(coachGate("PAYMENT_PREMIUM_REQUIRED"), "premium");
    for (const code of ["AI_DISABLED", "AI_BUDGET_EXCEEDED", "VALIDATION_ERROR", undefined]) {
      assert.equal(coachGate(code), null);
    }
  });
});

describe("coachUnlockView", () => {
  it("leads with the ad after studying, then quests and Premium", () => {
    assert.deepEqual(view(), { kind: "short", cost: 50, coin: 25, ad: READY_AD, quests: true, premium: true, lead: "ad" });
  });

  it("leads with a session while the ad still needs one", () => {
    const shown = view({ ad: { kind: "study" } });
    assert.deepEqual(shown.ad, { kind: "study" });
    assert.equal(shown.lead, "ad");
  });

  it("leads with quests when no ad can be watched", () => {
    for (const kind of ["hidden", "done"] as const) {
      const shown = view({ ad: { kind } });
      assert.equal(shown.ad, null);
      assert.equal(shown.lead, "quests");
    }
    const pending = view({ ad: { kind: "pending" } });
    assert.deepEqual(pending.ad, { kind: "pending" });
    assert.equal(pending.lead, "quests");
  });

  it("offers the send once the Coin is there, from the balance or the access answer", () => {
    for (const shown of [view({ coin: 50 }), view({ access: { canChat: true, mode: "COIN", chatCost: 50 } })]) {
      assert.equal(shown.kind, "ready");
      assert.equal(shown.lead, "send");
      assert.equal(shown.ad, null);
      assert.equal(shown.quests, false);
      assert.equal(shown.premium, false);
    }
  });

  it("follows a newer refusal instead of offering a send that would fail", () => {
    const used = { canChat: false, mode: "NONE", reason: "AI_RATE_LIMITED", chatCost: 50, freeCoinMessagesRemainingToday: 0 } as const;
    const shown = view({ coin: 50, access: used });
    assert.equal(shown.kind, "spent");
    assert.notEqual(shown.lead, "send");
  });

  it("does not call an unknown balance or price ready", () => {
    assert.equal(view({ coin: undefined }).kind, "short");
    assert.equal(view({ access: undefined }).kind, "short");
  });

  it("offers Premium only, and only while it sells, once the day's messages are used", () => {
    assert.deepEqual(view({ gate: "spent", coin: 500 }), {
      kind: "spent", cost: undefined, coin: undefined, ad: null, quests: false, premium: true, lead: "premium",
    });
    assert.deepEqual([view({ gate: "spent", canSell: false }).premium, view({ gate: "spent", canSell: false }).lead], [false, null]);
    assert.equal(view({ gate: "premium" }).lead, "premium");
  });

  it("never sells Premium to a member over the quota", () => {
    assert.deepEqual([view({ gate: "quota" }).premium, view({ gate: "quota" }).lead], [false, null]);
  });
});
