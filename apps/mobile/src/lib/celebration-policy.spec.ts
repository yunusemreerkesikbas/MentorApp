import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canPresentRewards,
  isCelebrationHeldPath,
  shouldShowHeaderCoin,
} from "./celebration-policy.ts";

describe("celebration and chat Coin guardrails", () => {
  it("holds celebrations and Coin receipts on Puhu chat, sessions, recap, and notebook", () => {
    for (const path of ["/coach", "/coach/thread", "/study-session", "/weekly-recap", "/notebook"]) {
      assert.equal(isCelebrationHeldPath(path), true, path);
      assert.equal(canPresentRewards(path, true), false, path);
    }
    assert.equal(isCelebrationHeldPath("/dashboard"), false);
    assert.equal(canPresentRewards("/dashboard", true), true);
    assert.equal(canPresentRewards("/dashboard", false), false);
  });

  it("hides the header Coin pill in Puhu chat, for coaches, and when economy is disabled", () => {
    assert.equal(shouldShowHeaderCoin("/dashboard", true, false), true);
    assert.equal(shouldShowHeaderCoin("/coach", true, false), false);
    assert.equal(shouldShowHeaderCoin("/coach/history", true, false), false);
    assert.equal(shouldShowHeaderCoin("/dashboard", false, false), false);
    assert.equal(shouldShowHeaderCoin("/dashboard", true, true), false);
  });
});
