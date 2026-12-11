/** Ledger reason / ref keys for economy spend flows (append-only, §4 #3). */
export const EconomyLedger = {
  AI_CHAT_SPEND_REASON: "ai.chat.spend",
  AI_CHAT_REFUND_REASON: "ai.chat.refund",
  AI_CHAT_REF_TYPE: "ai_chat",
  AI_CHAT_REFUND_REF_TYPE: "ai_chat_refund",
  PLAN_PREVIEW_SPEND_REASON: "plan.preview.purchase",
  PLAN_PREVIEW_REF_TYPE: "plan_preview",
  STREAK_FREEZE_SPEND_REASON: "streak.freeze.purchase",
  STREAK_FREEZE_REFUND_REASON: "streak.freeze.refund",
  STREAK_FREEZE_REF_TYPE: "streak_freeze",
  STREAK_FREEZE_REFUND_REF_TYPE: "streak_freeze_refund",
  INVITE_CONVERTED_REASON: "invite.converted",
  INVITE_REF_TYPE: "invite-redemption",
  INVITE_REVERSAL_REASON: "invite.reverted",
  INVITE_REVERSAL_REF_TYPE: "invite_reversal",
  DEEP_ANALYSIS_SPEND_REASON: "analysis.deep.purchase",
  DEEP_ANALYSIS_REF_TYPE: "deep_analysis",
  NOTEBOOK_SLOT_SPEND_REASON: "notebook.slot.purchase",
  NOTEBOOK_SLOT_REF_TYPE: "notebook_slot",
} as const;

/**
 * Compensating-refund reasons: corrections, NOT organic earnings. Excluded from `coinEarnedSince`
 * so a failed spend never eats the user's daily/weekly cap headroom. Add every new refund leg here.
 */
export const CORRECTION_REASONS = [
  EconomyLedger.AI_CHAT_REFUND_REASON,
  EconomyLedger.STREAK_FREEZE_REFUND_REASON,
] as const;

/**
 * Coin sources with their own ceiling (rewarded ads: a daily limit per Istanbul day). They skip the
 * rolling daily/weekly Coin cap and do not consume it, so study and invite rewards are never refused
 * because of ads. Listed here so economy never imports the ads module.
 */
export const CAP_EXEMPT_COIN_SOURCES: readonly string[] = ["ad_reward"];
