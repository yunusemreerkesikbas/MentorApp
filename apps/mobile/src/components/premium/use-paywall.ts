import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { PlanDto, PremiumFeatureId } from "@mentor/types";
import { useSubscriptionView } from "../../lib/premium.js";
import { storeScreenMode } from "../../lib/store-purchase-view.js";
import { storePurchasesConfigured } from "../../lib/store-purchases.js";

/**
 * Whether this student can buy Premium in the app right now, and the way to the paywall. `canSell`
 * is false while the store channel is closed: then no screen shows a Premium line (mobile.md).
 */
export function usePaywall(): { canSell: boolean; open: (feature?: PremiumFeatureId) => void } {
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
    open: (feature) =>
      router.push((feature ? `/(app)/premium?feature=${feature}` : "/(app)/premium") as never),
  };
}
