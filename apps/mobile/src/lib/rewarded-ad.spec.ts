import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AdRewardOfferView } from "@mentor/types";
import {
  REWARD_POLL,
  adAudienceConfig,
  closeOnUnmount,
  nextAfterClose,
  rewardedErrorKey,
  rewardedRow,
  showShortfallAd,
} from "./rewarded-ad.ts";

const offer = (reason: string, over: Partial<AdRewardOfferView> = {}): AdRewardOfferView =>
  ({ reason, rewardCoin: 40, dailyRemaining: 3, verification: "SSV", ...over }) as AdRewardOfferView;

describe("rewardedRow", () => {
  it("maps each reason", () => {
    assert.deepEqual(rewardedRow(offer("ELIGIBLE")), { kind: "ready", rewardCoin: 40, remaining: 3 });
    assert.deepEqual(rewardedRow(offer("STUDY_REQUIRED")), { kind: "study" });
    assert.deepEqual(rewardedRow(offer("DAILY_LIMIT_REACHED")), { kind: "done" });
    assert.deepEqual(rewardedRow(offer("ACTIVE_SESSION_EXISTS")), { kind: "pending" });
  });
  it("hides everything else", () => {
    assert.deepEqual(rewardedRow(undefined), { kind: "hidden" });
    assert.deepEqual(rewardedRow(offer("COOLDOWN_ACTIVE")), { kind: "hidden" });
    assert.deepEqual(rewardedRow(offer("PREMIUM_AD_FREE")), { kind: "hidden" });
  });
});

describe("showShortfallAd", () => {
  it("needs a shortfall and an eligible offer", () => {
    assert.equal(showShortfallAd(offer("ELIGIBLE"), 80, 200), true);
    assert.equal(showShortfallAd(offer("ELIGIBLE"), 210, 200), false);
    assert.equal(showShortfallAd(offer("STUDY_REQUIRED"), 80, 200), false);
    assert.equal(showShortfallAd(undefined, 80, 200), false);
  });
});

describe("nextAfterClose", () => {
  it("follows earned and verification", () => {
    assert.equal(nextAfterClose(false, "SSV"), "close");
    assert.equal(nextAfterClose(false, "CLIENT_EVENT"), "close");
    assert.equal(nextAfterClose(true, "SSV"), "poll");
    assert.equal(nextAfterClose(true, "CLIENT_EVENT"), "complete");
  });
});

describe("rewardedErrorKey", () => {
  it("maps reasons", () => {
    assert.equal(rewardedErrorKey("ACTIVE_SESSION_EXISTS"), "pending");
    assert.equal(rewardedErrorKey("DAILY_LIMIT_REACHED"), "limit");
    assert.equal(rewardedErrorKey("STUDY_REQUIRED"), "not_ready");
    assert.equal(rewardedErrorKey(undefined), "not_ready");
  });
});

describe("adAudienceConfig", () => {
  it("maps treatments", () => {
    assert.deepEqual(adAudienceConfig("CHILD"), { maxAdContentRating: "G", ageTreatment: true });
    assert.deepEqual(adAudienceConfig("TEEN"), { maxAdContentRating: "PG", ageTreatment: true });
    assert.deepEqual(adAudienceConfig("NONE"), { maxAdContentRating: "PG", ageTreatment: false });
  });
  it("polls every 2 s for 20 s", () => {
    assert.deepEqual(REWARD_POLL, { intervalMs: 2000, timeoutMs: 20_000 });
  });
});

describe("closeOnUnmount", () => {
  it("closes only a session that never reached the screen and was not earned", () => {
    assert.equal(closeOnUnmount({ hasSession: true, earned: false, shown: false }), true);
    assert.equal(closeOnUnmount({ hasSession: true, earned: false, shown: true }), false);
    assert.equal(closeOnUnmount({ hasSession: true, earned: true, shown: true }), false);
    assert.equal(closeOnUnmount({ hasSession: false, earned: false, shown: false }), false);
  });
});
