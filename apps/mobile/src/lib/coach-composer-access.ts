// Pure decisions for sending in the coach chat. Type imports only: the node:test runner cannot resolve
// workspace values or React Native modules.
import type { CoachAccessDto } from "@mentor/types";
import type { RewardedRow } from "./rewarded-ad.ts";

/** The "x messages left" hint. Nothing while a send would be refused: the sheet explains that. */
export function messagesLeft(access?: CoachAccessDto | null): number | undefined {
  return access?.canChat ? (access.freeCoinMessagesRemainingToday ?? access.dailyMessagesRemaining) : undefined;
}

/** A refused send the student can act on. `quota` is a Premium member over the limit. */
export type CoachGate = "coin" | "spent" | "quota" | "premium";

const GATES: Record<string, CoachGate> = {
  INSUFFICIENT_COIN: "coin",
  AI_RATE_LIMITED: "spent",
  AI_CHAT_QUOTA_EXCEEDED: "quota",
  PAYMENT_PREMIUM_REQUIRED: "premium",
};

/** Any other refusal keeps the API's own sentence in the chat. */
export function coachGate(code: string | undefined): CoachGate | null {
  return (code && GATES[code]) || null;
}

export interface CoachUnlockView {
  kind: "ready" | "short" | Exclude<CoachGate, "coin">;
  cost?: number;
  coin?: number;
  ad: RewardedRow | null;
  quests: boolean;
  premium: boolean;
  /** The one primary button. */
  lead: "send" | "ad" | "quests" | "premium" | null;
}

/** What the sheet over the chat shows. Prices, balance and the ad offer come from the API. */
export function coachUnlockView({ gate: refused, access, coin, ad, canSell }: {
  gate: CoachGate;
  access?: CoachAccessDto | null;
  coin?: number;
  ad: RewardedRow;
  canSell: boolean;
}): CoachUnlockView {
  // The day's messages can run out on another device while the sheet is open: Coin would not help then.
  const gate = refused === "coin" ? coachGate(access?.reason) ?? refused : refused;
  if (gate !== "coin") {
    const premium = canSell && gate !== "quota";
    return { kind: gate, cost: undefined, coin: undefined, ad: null, quests: false, premium, lead: premium ? "premium" : null };
  }
  const cost = access?.chatCost;
  if (access?.canChat || (cost !== undefined && coin !== undefined && coin >= cost)) {
    return { kind: "ready", cost, coin, ad: null, quests: false, premium: false, lead: "send" };
  }
  const canEarn = ad.kind === "ready" || ad.kind === "study";
  return {
    kind: "short", cost, coin,
    ad: canEarn || ad.kind === "pending" ? ad : null,
    quests: true,
    premium: canSell,
    lead: canEarn ? "ad" : "quests",
  };
}
