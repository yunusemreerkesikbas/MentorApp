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
 * ready or `hidden`; the label and the box only exist once the ad has loaded, and a failed load
 * collapses everything. The server decides eligibility (`enabled: false` for Premium and friends).
 */
export function AdBanner({ context, slot, hidden }: { context: BannerContext; slot: AdSlot; hidden?: boolean }) {
  const t = useTranslations("ads");
  const { palette } = useThemeTokens();
  const { user } = useAuth();
  const params = useMemo(() => bannerParams(context), [context]);
  const paramsKey = params ? JSON.stringify(params) : null;
  const [sdkReady, setSdkReady] = useState(false);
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
        if (!cancelled) setSdkReady(true);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [unit, treatment]);

  if (!active || !unit || !sdkReady || failed) return null;
  return (
    <View style={loaded ? styles.box : styles.pending} accessibilityLabel={loaded ? t("label") : undefined}>
      {loaded ? (
        <AppText style={[styles.label, { color: palette.secondary, backgroundColor: palette.surfaceAlt }]}>{t("label")}</AppText>
      ) : null}
      <BannerAd
        unitId={unit}
        size={BannerAdSize.MEDIUM_RECTANGLE}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", marginVertical: 8, gap: 4 },
  // Mounted so the SDK can load, but takes no room (and shows nothing) until a fill arrives.
  pending: { height: 0, overflow: "hidden", opacity: 0 },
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
