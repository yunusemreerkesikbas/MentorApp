import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { PlanDto, PremiumFeatureId, SubscriptionView } from "@mentor/types";
import { useAuth } from "../../providers/auth-provider.js";
import { subscriptionKey, useSubscriptionView } from "../../lib/premium.js";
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
  /**
   * After the server answered PAYMENT_PREMIUM_REQUIRED: re-reads the subscription (the cached one
   * may still say Premium), opens the paywall when the store sells, and says whether it did.
   */
  recheck: (feature: PremiumFeatureId) => Promise<boolean>;
} {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const view = useSubscriptionView();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  const canSell = Boolean(view && plans.data && storeScreenMode(view, plans.data, storePurchasesConfigured) === "buy");
  const open = (feature?: PremiumFeatureId, limit?: PaywallLimit) =>
    router.push({
      pathname: "/(app)/premium",
      params: {
        ...(feature ? { feature } : {}),
        ...(limit ? { limit: limit.kind, max: String(limit.max) } : {}),
      },
    } as never);
  return {
    canSell,
    open,
    recheck: async (feature) => {
      await queryClient.refetchQueries({ queryKey: subscriptionKey(user?.id), exact: true });
      const fresh = queryClient.getQueryData<SubscriptionView | null>(subscriptionKey(user?.id));
      const sells = Boolean(
        fresh && plans.data && storeScreenMode(fresh, plans.data, storePurchasesConfigured) === "buy",
      );
      if (sells) open(feature);
      return sells;
    },
  };
}
