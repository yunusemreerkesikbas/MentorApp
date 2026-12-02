import type { SubscriptionView } from "@mentor/types";

/**
 * The three Premium moments a student sees once each: it opened, its renewal was switched off,
 * it ended. The phone remembers what it last saw per account, so a moment shows on the next
 * change wherever it came from (this phone, the web, the store, a webhook) and never twice.
 *
 * A coach's seat is skipped: it opens and ends with the coaching link, not with a purchase, and
 * these scenes talk about the student's own subscription.
 */
export type PremiumMoment = "start" | "cancel" | "end";

export interface PremiumMemory {
  premium: boolean;
  sponsored: boolean;
  /** The subscription whose switched-off renewal was already shown. */
  cancelSeen: string | null;
}

export interface PremiumStep {
  moment: PremiumMoment | null;
  memory: PremiumMemory;
}

export function nextPremiumMoment(view: SubscriptionView, last: PremiumMemory | null): PremiumStep {
  const sub = view.subscription;
  const premium = view.entitlement.isPremium;
  const sponsored = Boolean(sub?.sponsored);
  const cancelling = premium && sub != null && sub.cancelAtPeriodEnd && !sponsored;
  const memory: PremiumMemory = {
    premium,
    sponsored,
    // A renewal switched back on forgets the old cancel, so a later one shows again.
    cancelSeen: cancelling ? sub.id : null,
  };

  // The first look only learns where things stand: an account that was already Premium before
  // this build gets no "welcome" for it.
  if (!last) return { moment: null, memory };

  if (!last.premium && premium && !sponsored) return { moment: "start", memory };
  if (last.premium && !premium && !last.sponsored) return { moment: "end", memory };
  if (cancelling && last.cancelSeen !== sub.id) return { moment: "cancel", memory };
  return { moment: null, memory };
}
