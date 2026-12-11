import { Pressable, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { StarsIcon } from "@solar-icons/react-native/bold/stars";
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
import { subscriptionChipKey } from "../../lib/subscription-facts.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Chip } from "../ui/index.js";

/**
 * The way into `/premium` from Ayarlar. Hidden while the store channel is closed and the student has
 * no Premium to look at (mobile.md § Design parity, the one sale rule).
 */
export function PremiumCard() {
  const router = useRouter();
  const { locale } = useLocale();
  const copy = locale === "en" ? premiumEn : premiumTr;
  const view = useSubscriptionView();
  const { palette, radii, space } = useThemeTokens();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  if (!view || !plans.data) return null;
  const mode = storeScreenMode(view, plans.data, storePurchasesConfigured);
  if (mode === "closed") return null;

  const plan = plans.data.find((item) => item.id === view.subscription?.planId);
  const status = subscriptionChipKey(view.entitlement.reason, view.subscription?.cancelAtPeriodEnd ?? false);
  const subtitle = mode === "buy" ? copy.intro :
    mode === "sponsored" ? copy.sponsored : plan?.name ?? copy.premium;

  return (
    <PanelCard style={{ padding: 0, borderColor: palette.playLine }}>
      <Pressable accessibilityRole="button"
        onPress={() => router.push("/(app)/premium" as never)}
        style={({ pressed }) => ({
          flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg,
          borderRadius: radii.card, backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
        })}>
        <View style={{ width: 44, height: 44, borderRadius: radii.inner, backgroundColor: palette.playSelected,
          alignItems: "center", justifyContent: "center" }}>
          <StarsIcon size={22} color={palette.playSelectedInk} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
            <AppText variant="cardTitle">{copy.title}</AppText>
            {status ? <Chip label={copy[status]} tone={status === "reason_active" || status === "reason_trialing" ? "success" : "warning"} /> : null}
          </View>
          <AppText variant="caption" tone="secondary">{subtitle}</AppText>
        </View>
        <AltArrowRightIcon size={18} color={palette.secondary} />
      </Pressable>
    </PanelCard>
  );
}
