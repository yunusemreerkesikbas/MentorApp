import assert from "node:assert/strict";
import { it } from "node:test";
import { coachComposerAccess } from "./coach-composer-access.ts";

it("explains insufficient balance without presenting the remaining quota as usable", () => {
  assert.deepEqual(coachComposerAccess({
    canChat: false,
    mode: "NONE",
    reason: "INSUFFICIENT_COIN",
    chatCost: 50,
    freeCoinMessagesRemainingToday: 3,
  }), { canChat: false, remaining: undefined, notice: "access_insufficient_balance" });
});

it("shows the count when a refreshed balance restores access", () => {
  assert.deepEqual(coachComposerAccess({
    canChat: true,
    mode: "COIN",
    freeCoinMessagesRemainingToday: 3,
  }), { canChat: true, remaining: 3, notice: undefined });
});

it("retains the generic notice and zero count for other blocked states", () => {
  assert.deepEqual(coachComposerAccess({
    canChat: false,
    mode: "PREMIUM",
    reason: "AI_CHAT_QUOTA_EXCEEDED",
    dailyMessagesRemaining: 0,
  }), { canChat: false, remaining: 0, notice: "access_unavailable" });
  assert.deepEqual(coachComposerAccess(), {
    canChat: true, remaining: undefined, notice: undefined,
  });
});
