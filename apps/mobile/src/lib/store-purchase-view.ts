import type { PlanDto, SubscriptionView } from "@mentor/types";
import type { UseQueryResult } from "@tanstack/react-query";

export function storeQueryNeedsRetry(query: Pick<UseQueryResult, "data" | "isError" | "isPaused">): boolean {
  return query.data === undefined && (query.isError || query.isPaused);
}

/**
 * What the Premium screen shows. Pure: the backend's subscription view decides Premium, the store
 * SDK only sells. RevenueCat's own entitlement state is never read for access.
 */
export type StoreScreenMode =
  /** Premium bought in App Store / Google Play: renewals, cancel and refunds live in the store. */
  | "store"
  /** A web subscription, a pending web checkout included: selling in the store would charge twice. */
  | "web"
  /** A coach's sponsored seat. */
  | "sponsored"
  /** Premium from somewhere else (staff). */
  | "premium"
  | "buy"
  /** The store channel is off for students or this build has no store key. */
  | "closed";

export function storeScreenMode(
  view: SubscriptionView,
  plans: readonly PlanDto[],
  storeConfigured: boolean,
): StoreScreenMode {
  const sub = view.subscription;
  // A store subscription whose period ran out (no renewal reached us yet) sells again: the backend
  // already closed Premium, and a still-live store subscription answers "owned" → restore.
  const ranOut = sub?.store && !view.entitlement.isPremium;
  if (sub && sub.status !== "EXPIRED" && !ranOut) {
    if (sub.store) return "store";
    if (sub.sponsored) return "sponsored";
    return "web";
  }
  if (view.entitlement.isPremium) return "premium";
  return storeConfigured && sellablePlans(plans).length > 0 ? "buy" : "closed";
}

/** Student plans the app may sell. Coach seat plans have no in-app purchase yet. */
export function sellablePlans(plans: readonly PlanDto[]): PlanDto[] {
  return plans.filter((plan) => plan.storePurchaseEnabled && plan.seatCount === 0);
}

/** Play reports `productId:basePlanId`; App Store reports the product id alone. */
export function storeBaseProductId(identifier: string): string {
  return identifier.split(":")[0] ?? identifier;
}

/** Each sellable plan with its store package, in catalog order. A plan the store lacks is left out. */
export function matchStorePackages<P extends { product: { identifier: string } }>(
  plans: readonly PlanDto[],
  packages: readonly P[],
): Array<{ plan: PlanDto; pkg: P }> {
  return sellablePlans(plans).flatMap((plan) => {
    const pkg = packages.find((p) => storeBaseProductId(p.product.identifier) === plan.storeProductId);
    return pkg ? [{ plan, pkg }] : [];
  });
}

/** `INTRO_ELIGIBILITY_STATUS_ELIGIBLE` of the RevenueCat SDK. */
const INTRO_ELIGIBLE = 2;

/**
 * The App Store lists a free trial for everyone, also for a buyer who already used theirs, and then
 * charges the full price at once. Only a trial RevenueCat confirms for this buyer may be offered.
 */
export function confirmedTrialsOnly<P extends { product: { identifier: string; introPrice: unknown } }>(
  packages: readonly P[],
  eligibility: Readonly<Record<string, { status: number } | undefined>>,
): P[] {
  return packages.map((pkg) =>
    eligibility[pkg.product.identifier]?.status === INTRO_ELIGIBLE
      ? pkg
      : { ...pkg, product: { ...pkg.product, introPrice: null } },
  );
}

export type PurchaseFailure = "cancelled" | "pending" | "owned" | "failed";

/** RevenueCat `PURCHASES_ERROR_CODE` values; the RN SDK reports them as strings. */
const CANCELLED = "1";
const ALREADY_PURCHASED = "6";
const RECEIPT_IN_USE = "7";
const PENDING = "20";

export function classifyPurchaseError(err: unknown): PurchaseFailure {
  const e = typeof err === "object" && err !== null ? (err as { code?: unknown; userCancelled?: unknown }) : {};
  const code = String(e.code ?? "");
  if (code === CANCELLED || e.userCancelled === true) return "cancelled";
  // Android "slow" payments (cash, carrier billing): the webhook opens Premium once it settles.
  if (code === PENDING) return "pending";
  // The store account already holds this subscription, maybe for another PuhuKoç account: restore moves it here.
  if (code === ALREADY_PURCHASED || code === RECEIPT_IN_USE) return "owned";
  return "failed";
}
