import type { EntitlementDto, PlanDto, SubscriptionDto } from "@mentor/types";

/**
 * Rows for the Premium screen's subscription card — the mobile twin of the web's
 * `subscription/_components/subscription-facts.ts`, so both apps list the same facts.
 * Status lives in the card's chip; this list only adds dated or priced facts the API has.
 */
export type SubscriptionFactId =
  | "price"
  | "billing"
  | "started"
  | "trial_ends"
  | "next_renewal"
  | "access_ends"
  | "renewal";

export interface SubscriptionFact {
  id: SubscriptionFactId;
  iso?: string;
  periodMonths?: number;
  priceMinor?: number;
  renewal?: "auto" | "stops";
}

function sameDay(left: string, right: string): boolean {
  return left.slice(0, 10) === right.slice(0, 10);
}

export function listSubscriptionFacts(input: {
  entitlement: EntitlementDto;
  subscription: SubscriptionDto;
  plan: PlanDto | null;
}): SubscriptionFact[] {
  const { entitlement, subscription, plan } = input;
  const facts: SubscriptionFact[] = [];

  if (plan) {
    // The store sets its own price per country and tier, so our plan price is not what a store
    // buyer pays. The receipt in the store is the place for it; the web row would be wrong here.
    if (!subscription.store) facts.push({ id: "price", priceMinor: plan.priceMinor });
    facts.push({ id: "billing", periodMonths: plan.periodMonths });
  }

  facts.push({ id: "started", iso: subscription.startedAt });

  const trialIso = subscription.trialEndsAt;
  const showTrial = entitlement.reason === "TRIALING" && trialIso != null;
  if (showTrial) facts.push({ id: "trial_ends", iso: trialIso });

  const endsIso = entitlement.validUntil ?? subscription.currentPeriodEnd;
  const ends =
    subscription.cancelAtPeriodEnd ||
    entitlement.reason === "CANCELED_PERIOD" ||
    entitlement.reason === "GRACE";
  if (endsIso && !(showTrial && sameDay(endsIso, trialIso))) {
    facts.push({ id: ends ? "access_ends" : "next_renewal", iso: endsIso });
  }

  if (entitlement.reason !== "INCOMPLETE") {
    facts.push({ id: "renewal", renewal: subscription.cancelAtPeriodEnd ? "stops" : "auto" });
  }
  return facts;
}

export type SubscriptionChipKey = "reason_active" | "reason_trialing" | "reason_grace" | "reason_incomplete";

/** One chip at most. A cancelled period already says so in the renewal rows — no second badge. */
export function subscriptionChipKey(reason: string, cancelAtPeriodEnd: boolean): SubscriptionChipKey | null {
  if (cancelAtPeriodEnd) return null;
  switch (reason) {
    case "ACTIVE":
      return "reason_active";
    case "TRIALING":
      return "reason_trialing";
    case "GRACE":
      return "reason_grace";
    case "INCOMPLETE":
      return "reason_incomplete";
    default:
      return null;
  }
}
