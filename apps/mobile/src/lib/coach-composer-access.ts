import type { CoachAccessDto } from "@mentor/types";

export type CoachComposerAccessNotice = "access_unavailable" | "access_insufficient_balance";

export function coachComposerAccess(access?: CoachAccessDto | null) {
  const canChat = access?.canChat ?? true;
  const insufficientBalance = !canChat && access?.reason === "INSUFFICIENT_COIN";
  const notice: CoachComposerAccessNotice | undefined = canChat
    ? undefined
    : insufficientBalance ? "access_insufficient_balance" : "access_unavailable";

  return {
    canChat,
    remaining: insufficientBalance
      ? undefined
      : (access?.freeCoinMessagesRemainingToday ?? access?.dailyMessagesRemaining),
    notice,
  };
}
