import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { PlanDto } from "@mentor/types";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { storeScreenMode } from "../../lib/store-purchase-view.js";
import { storePurchasesConfigured } from "../../lib/store-purchases.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { SettingsCard, SettingsRow } from "./settings-row.js";

/**
 * The way into `/premium` from Ayarlar. Hidden while the store channel is closed and the student has
 * no Premium to look at (mobile.md § Design parity, the one sale rule).
 */
export function PremiumCard() {
  const router = useRouter();
  const { locale } = useLocale();
  const copy = locale === "en" ? premiumEn : premiumTr;
  const view = useSubscriptionView();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  if (!view || !plans.data) return null;
  const mode = storeScreenMode(view, plans.data, storePurchasesConfigured);
  if (mode === "closed") return null;

  return (
    <SettingsCard title={copy.title}>
      <SettingsRow
        label={copy.title}
        description={mode === "buy" ? copy.intro : copy.premium}
        onPress={() => router.push("/(app)/premium" as never)}
      />
    </SettingsCard>
  );
}
