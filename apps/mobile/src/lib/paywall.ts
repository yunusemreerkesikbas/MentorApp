import type { PremiumFeatureId } from "@mentor/types";

/** The web's paywall rows (`premium-paywall-benefits.tsx`) minus "ad-free": the app shows no ads. */
export type PaywallBenefit = "coach" | "daily" | "analysis" | "plan" | "notebook";
const DEFAULT_ROWS: readonly PaywallBenefit[] = ["coach", "notebook", "analysis", "plan"];

const FEATURE_BENEFIT: Partial<Record<PremiumFeatureId, PaywallBenefit>> = {
  "coach.chat": "coach",
  "daily.greeting": "daily",
  "mood.reflection": "daily",
  "session.reflection": "daily",
  "weekly.narration": "analysis",
  "deep.analysis": "analysis",
  "ghost.narration": "analysis",
  "plan.ai": "plan",
  "vision.note": "plan",
};

const FEATURE_HEADLINE: Partial<Record<PremiumFeatureId, string>> = {
  "coach.chat": "headline_coach",
  "plan.ai": "headline_plan",
  "vision.note": "headline_vision",
  "weekly.narration": "headline_analysis",
  "deep.analysis": "headline_analysis",
  "mood.reflection": "headline_mood",
  "ghost.narration": "headline_ghost",
  "daily.greeting": "headline_greeting",
  "session.reflection": "headline_session",
};

/** Rows in display order: the one the student reached for comes first and is highlighted. */
export function paywallRows(feature: PremiumFeatureId | undefined): {
  rows: readonly PaywallBenefit[];
  highlighted: PaywallBenefit | undefined;
} {
  const highlighted = feature ? FEATURE_BENEFIT[feature] : undefined;
  if (!highlighted) return { rows: DEFAULT_ROWS, highlighted };
  return { rows: [highlighted, ...DEFAULT_ROWS.filter((row) => row !== highlighted)], highlighted };
}

export function paywallHeadlineKey(feature: PremiumFeatureId | undefined): string {
  return (feature && FEATURE_HEADLINE[feature]) || "headline";
}

/** A `?feature=` route param, kept only when it names a known feature. */
export function readPaywallFeature(raw: unknown): PremiumFeatureId | undefined {
  return typeof raw === "string" && raw in FEATURE_BENEFIT ? (raw as PremiumFeatureId) : undefined;
}
