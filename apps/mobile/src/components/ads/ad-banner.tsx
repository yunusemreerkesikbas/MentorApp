import type { AdAudienceTreatment } from "@mentor/types";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { fetchAdPlacement } from "../../lib/ads-api.js";
import { bannerParams, type AdSlot, type BannerContext } from "../../lib/ad-units.js";
import { adUnitId, ensureMobileAds } from "../../lib/mobile-ads.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

/**
 * One non-personalized banner for a placement. Nothing is requested while the context is not
 * ready or `hidden`. The ad is always in a visible 300x250 slot (never an impression on a hidden
 * view); a failed load collapses everything. The server decides eligibility (`enabled: false`
 * for Premium and friends) and the audience treatment, which must be applied to the SDK before
 * the BannerAd mounts.
 */
export function AdBanner({ context, slot, hidden }: { context: BannerContext; slot: AdSlot; hidden?: boolean }) {
  const t = useTranslations("ads");
  const { palette } = useThemeTokens();
  const { user } = useAuth();
  const params = useMemo(() => bannerParams(context), [context]);
  const paramsKey = params ? JSON.stringify(params) : null;
  const [readyTreatment, setReadyTreatment] = useState<AdAudienceTreatment | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const active = Boolean(user) && !hidden && params !== null;
  const { data: view } = useQuery({
    queryKey: ["ads", "placement", context.placement, paramsKey],
    queryFn: () => fetchAdPlacement(context.placement, params ?? {}),
    enabled: active,
    staleTime: 60_000,
    retry: false,
  });

  const unit = view?.enabled ? adUnitId(slot) : null;
  const treatment = view?.audienceTreatment;

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [paramsKey]);

  useEffect(() => {
    if (!unit || !treatment) return;
    let cancelled = false;
    ensureMobileAds(treatment).then(
      () => {
        if (!cancelled) setReadyTreatment(treatment);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [unit, treatment]);

  if (!active || !unit || !treatment || failed) return null;
  return (
    <View style={styles.box} accessibilityLabel={loaded ? t("label") : undefined}>
      <View style={styles.labelLine}>
        {loaded ? (
          <AppText style={[styles.label, { color: palette.secondary, backgroundColor: palette.surfaceAlt }]}>{t("label")}</AppText>
        ) : null}
      </View>
      <View style={styles.slot}>
        {readyTreatment === treatment ? (
          <BannerAd
            key={paramsKey}
            unitId={unit}
            size={BannerAdSize.MEDIUM_RECTANGLE}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            onAdLoaded={() => setLoaded(true)}
            onAdFailedToLoad={() => setFailed(true)}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", marginVertical: 8, gap: 4 },
  // Reserved so the label appearing after the load does not move the content below.
  labelLine: { height: 14, alignItems: "center", justifyContent: "center" },
  // MEDIUM_RECTANGLE (300x250), visible while the ad loads.
  slot: { width: 300, height: 250, alignItems: "center", justifyContent: "center" },
  label: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
    paddingHorizontal: 8,
    borderRadius: 6,
    overflow: "hidden",
  },
});
