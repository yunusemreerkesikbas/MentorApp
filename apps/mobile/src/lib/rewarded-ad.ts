// Pure decisions for the rewarded-ad flow. Type imports only: the node:test runner cannot resolve
// workspace values or React Native modules.
import type { AdAudienceTreatment, AdRewardOfferView, AdRewardVerification } from "@mentor/types";

export type RewardedRow =
  | { kind: "hidden" }
  | { kind: "ready"; rewardCoin: number; remaining: number }
  | { kind: "study" }
  | { kind: "done" }
  | { kind: "pending" };

export function rewardedRow(offer: AdRewardOfferView | undefined): RewardedRow {
  if (!offer) return { kind: "hidden" };
  switch (offer.reason) {
    case "ELIGIBLE":
      return { kind: "ready", rewardCoin: offer.rewardCoin, remaining: offer.dailyRemaining };
    case "STUDY_REQUIRED":
      return { kind: "study" };
    case "DAILY_LIMIT_REACHED":
      return { kind: "done" };
    case "ACTIVE_SESSION_EXISTS":
      return { kind: "pending" };
    default:
      return { kind: "hidden" };
  }
}

/** The "watch an ad" shortcut next to a Coin price the student cannot cover yet. */
export function showShortfallAd(offer: AdRewardOfferView | undefined, balance: number, price: number): boolean {
  return offer?.reason === "ELIGIBLE" && balance < price;
}

export function nextAfterClose(earned: boolean, verification: AdRewardVerification): "poll" | "complete" | "close" {
  if (!earned) return "close";
  return verification === "SSV" ? "poll" : "complete";
}

export function rewardedErrorKey(reason: string | undefined): "pending" | "limit" | "not_ready" {
  if (reason === "ACTIVE_SESSION_EXISTS") return "pending";
  if (reason === "DAILY_LIMIT_REACHED") return "limit";
  return "not_ready";
}

export function adAudienceConfig(t: AdAudienceTreatment): { maxAdContentRating: "G" | "PG"; ageTreatment: boolean } {
  if (t === "CHILD") return { maxAdContentRating: "G", ageTreatment: true };
  if (t === "TEEN") return { maxAdContentRating: "PG", ageTreatment: true };
  return { maxAdContentRating: "PG", ageTreatment: false };
}

export const REWARD_POLL = { intervalMs: 2000, timeoutMs: 20_000 } as const;

/** Leaving mid-flow: close only a session whose ad never reached the screen. A shown ad can still earn. */
export function closeOnUnmount(s: { hasSession: boolean; earned: boolean; shown: boolean }): boolean {
  return s.hasSession && !s.earned && !s.shown;
}
