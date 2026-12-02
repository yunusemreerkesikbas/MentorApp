import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { PlanDto, PremiumFeatureId } from "@mentor/types";
import { useSubscriptionView } from "../../lib/premium.js";
import { storeScreenMode } from "../../lib/store-purchase-view.js";
import { storePurchasesConfigured } from "../../lib/store-purchases.js";
import type { PaywallLimit } from "../../lib/paywall.js";

/**
 * Whether this student can buy Premium in the app right now, and the way to the paywall. `canSell`
 * is false while the store channel is closed: then no screen shows a Premium line (mobile.md).
 */
export function usePaywall(): {
  canSell: boolean;
  /** A notebook `limit` opens the paywall with that limit's own words (the web's quota paywalls). */
  open: (feature?: PremiumFeatureId, limit?: PaywallLimit) => void;
} {
  const router = useRouter();
  const view = useSubscriptionView();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  const canSell = Boolean(view && plans.data && storeScreenMode(view, plans.data, storePurchasesConfigured) === "buy");
  return {
    canSell,
    open: (feature, limit) =>
      router.push({
        pathname: "/(app)/premium",
        params: {
          ...(feature ? { feature } : {}),
          ...(limit ? { limit: limit.kind, max: String(limit.max) } : {}),
        },
      } as never),
  };
}
