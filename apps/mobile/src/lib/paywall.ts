import { isPremiumFeatureAvailable } from "@mentor/core";
import type { NotebookLimitsDto, PremiumFeatureId, SubscriptionView } from "@mentor/types";

/** The web's paywall rows (`premium-paywall-benefits.tsx`); "adfree" is always last. */
export type PaywallBenefit = "coach" | "daily" | "analysis" | "plan" | "notebook" | "adfree";
const DEFAULT_ROWS: readonly PaywallBenefit[] = ["coach", "notebook", "analysis", "plan", "adfree"];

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
export function paywallRows(
  feature: PremiumFeatureId | undefined,
  limit?: PaywallLimit,
): {
  rows: readonly PaywallBenefit[];
  highlighted: PaywallBenefit | undefined;
} {
  const highlighted = limit ? "notebook" : feature ? FEATURE_BENEFIT[feature] : undefined;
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

/** A free notebook limit the student ran into (the web notebook shells' quota paywalls). */
export type NotebookLimitKind = "custom" | "page" | "entry" | "photo";
export interface PaywallLimit {
  kind: NotebookLimitKind;
  max: number;
}
const LIMIT_KINDS: readonly NotebookLimitKind[] = ["custom", "page", "entry", "photo"];

/**
 * The limit a free student has hit for this action, or null while it is still open. `nextPage` is
 * the page the "add" button would open (pages only).
 */
export function notebookLimit(
  limits: NotebookLimitsDto | null | undefined,
  kind: NotebookLimitKind,
  nextPage = 0,
): PaywallLimit | null {
  if (!limits || limits.isPremium) return null;
  switch (kind) {
    case "custom":
      return limits.maxCustomNotebooks !== null && limits.customNotebookCount >= limits.maxCustomNotebooks
        ? { kind, max: limits.maxCustomNotebooks }
        : null;
    case "entry":
      return limits.maxEntries !== null && limits.entryCount >= limits.maxEntries ? { kind, max: limits.maxEntries } : null;
    case "photo":
      return !limits.photoUploadEnabled || (limits.maxPhotos !== null && limits.photoCount >= limits.maxPhotos)
        ? { kind, max: limits.maxPhotos ?? 0 }
        : null;
    case "page":
      return nextPage >= limits.maxPages ? { kind, max: limits.maxPages } : null;
  }
}

/** Headline and subtitle keys for a limit; a zero allowance means the thing is Premium-only. */
export function paywallLimitCopy(limit: PaywallLimit): { headline: string; subtitle: string } {
  const premiumOnly = limit.max === 0 && (limit.kind === "custom" || limit.kind === "photo");
  return {
    headline: `limit_${limit.kind}_title`,
    subtitle: premiumOnly ? `limit_${limit.kind}_premium_only` : `limit_${limit.kind}`,
  };
}

/** `?limit=&max=` route params, kept only when both are valid. */
export function readPaywallLimit(kind: unknown, max: unknown): PaywallLimit | undefined {
  const n = typeof max === "string" && /^\d+$/.test(max) ? Number(max) : NaN;
  return LIMIT_KINDS.includes(kind as NotebookLimitKind) && Number.isFinite(n)
    ? { kind: kind as NotebookLimitKind, max: n }
    : undefined;
}

/**
 * The web's lock rule for a Premium extra (`use-daily-greeting`, `use-ghost-narration`): the AI
 * coach is on, the subscription has loaded, and this account may not use the feature.
 */
export function premiumLocked(
  aiCoach: boolean,
  view: SubscriptionView | null,
  feature: PremiumFeatureId,
): boolean {
  return aiCoach && view !== null && !isPremiumFeatureAvailable(view, feature);
}
