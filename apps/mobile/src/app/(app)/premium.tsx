import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { http } from "@mentor/api-client";
import type { PlanDto, SubscriptionDto } from "@mentor/types";
import type { PurchasesPackage } from "react-native-purchases";
import { PanelCard, PanelCardTitle } from "../../components/panel/primitives.js";
import { AppText, Button, ScreenLoadingSkeleton, StateView } from "../../components/ui/index.js";
import { formatMessage } from "../../i18n/index.js";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { formatDisplayDate } from "../../lib/display-date.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { signupLegalUrl } from "../../lib/signup-legal.js";
import { classifyPurchaseError, matchStorePackages, storeScreenMode } from "../../lib/store-purchase-view.js";
import {
  buyStorePackage,
  loadStorePackages,
  openStoreSubscriptions,
  restoreStorePurchases,
  storePurchasesConfigured,
  syncStoreSubscription,
} from "../../lib/store-purchases.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

type CopyKey = keyof typeof premiumTr;
const THIS_STORE = Platform.OS === "ios" ? "APP_STORE" : "PLAY_STORE";

export default function PremiumScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { palette, space } = useThemeTokens();
  const { user } = useAuth();
  const { locale } = useLocale();
  const copy = locale === "en" ? premiumEn : premiumTr;
  const t = (key: CopyKey, params?: Record<string, string | number>) => formatMessage(copy[key], params);
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);

  const view = useSubscriptionView();
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  const mode = view && plansQuery.data ? storeScreenMode(view, plansQuery.data, storePurchasesConfigured) : null;
  const packagesQuery = useQuery({
    queryKey: ["store-packages", user?.id],
    queryFn: () => loadStorePackages(user!.id),
    enabled: mode === "buy" && Boolean(user),
    staleTime: 5 * 60_000,
  });
  const matches = matchStorePackages(plansQuery.data ?? [], packagesQuery.data ?? []);

  /** The backend re-reads RevenueCat and answers with the view that decides Premium. */
  async function settle(after: "buy" | "restore") {
    try {
      const next = await syncStoreSubscription();
      queryClient.setQueryData(["subscription"], next);
      const on = next.entitlement.isPremium;
      toast.show(t(after === "buy" ? (on ? "done" : "doneLater") : on ? "restored" : "restoreEmpty"));
    } catch {
      // The store took the payment; the webhook still opens Premium.
      toast.show(t(after === "buy" ? "doneLater" : "failed"));
      void queryClient.invalidateQueries({ queryKey: ["subscription"] });
    }
  }

  async function run(kind: "buy" | "restore", action: () => Promise<void>) {
    if (busy) return;
    setBusy(kind);
    try {
      await action();
      await settle(kind);
    } catch (err) {
      const failure = classifyPurchaseError(err);
      if (failure !== "cancelled") toast.show(t(failure));
    } finally {
      setBusy(null);
    }
  }

  const buy = (pkg: PurchasesPackage) => user && run("buy", () => buyStorePackage(user.id, pkg));
  const restore = () => user && run("restore", () => restoreStorePurchases(user.id));

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.topChrome,
          { paddingTop: insets.top, backgroundColor: palette.surface, borderBottomColor: palette.playLine },
        ]}
      >
        <View style={styles.navBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            onPress={() => router.back()}
            style={styles.iconBtn}
          >
            <AltArrowLeftIcon size={22} color={palette.main} strokeWidth={1.75} />
          </Pressable>
          <AppText accessibilityRole="header" style={styles.navTitle} numberOfLines={1}>
            {t("title")}
          </AppText>
          <View style={styles.iconBtn} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: insets.bottom + 24, gap: 12 }}>
        {!mode || !view ? (
          plansQuery.isError ? (
            <StateView
              tone="error"
              title={t("loadFailed")}
              body={t("loadFailedBody")}
              actionLabel={t("retry")}
              onAction={() => void plansQuery.refetch()}
            />
          ) : (
            <ScreenLoadingSkeleton />
          )
        ) : mode === "store" && view.subscription?.store ? (
          <StoreManaged sub={view.subscription} store={view.subscription.store} t={t} locale={locale} />
        ) : mode === "buy" ? (
          <>
            <AppText variant="body" tone="secondary">
              {t("intro")}
            </AppText>
            {packagesQuery.isLoading ? (
              <ScreenLoadingSkeleton />
            ) : packagesQuery.isError ? (
              <StateView
                tone="error"
                title={t("loadFailed")}
                body={t("loadFailedBody")}
                actionLabel={t("retry")}
                onAction={() => void packagesQuery.refetch()}
              />
            ) : matches.length === 0 ? (
              <Note text={t("closed")} />
            ) : (
              matches.map(({ plan, pkg }) => {
                const price = pkg.product.priceString;
                const intro = pkg.product.introPrice;
                return (
                  <PanelCard key={plan.id} style={styles.card}>
                    <PanelCardTitle>{plan.name}</PanelCardTitle>
                    <AppText variant="body">
                      {plan.periodMonths === 1
                        ? t("perMonth", { price })
                        : t("perMonths", { price, months: plan.periodMonths })}
                    </AppText>
                    {intro && intro.price === 0 ? (
                      <AppText variant="caption" tone="success">
                        {t("trial", {
                          n: intro.periodNumberOfUnits,
                          unit: t(`unit_${intro.periodUnit}` as CopyKey),
                        })}
                      </AppText>
                    ) : null}
                    <Button
                      label={t("buy", { price })}
                      onPress={() => void buy(pkg)}
                      loading={busy === "buy"}
                      disabled={busy !== null}
                    />
                  </PanelCard>
                );
              })
            )}
            <AppText variant="caption" tone="muted">
              {t("disclosure", { store: t(`store_${THIS_STORE}`) })}
            </AppText>
            <View style={styles.links}>
              {(["terms", "privacy"] as const).map((doc) => (
                <Pressable
                  key={doc}
                  accessibilityRole="link"
                  onPress={() => void Linking.openURL(signupLegalUrl(doc, locale))}
                >
                  <AppText variant="caption" tone="accent">
                    {t(doc)}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <Note text={t(mode === "store" ? "premium" : mode)} />
        )}

        {storePurchasesConfigured && (mode === "buy" || mode === "closed") ? (
          <Button
            variant="secondary"
            label={t("restore")}
            onPress={() => void restore()}
            loading={busy === "restore"}
            disabled={busy !== null}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

function StoreManaged({
  sub,
  store,
  t,
  locale,
}: {
  sub: SubscriptionDto;
  store: "APP_STORE" | "PLAY_STORE";
  t: (key: CopyKey, params?: Record<string, string | number>) => string;
  locale: "tr" | "en";
}) {
  const storeName = t(`store_${store}`);
  const date = sub.currentPeriodEnd ? formatDisplayDate(sub.currentPeriodEnd, locale) : null;
  const status =
    sub.status === "PAST_DUE"
      ? t("storePastDue", { store: storeName })
      : date
        ? t(sub.status === "CANCELED" ? "storeCanceled" : "storeRenews", { date })
        : null;
  return (
    <PanelCard style={styles.card}>
      <AppText variant="body">{t("storeActive", { store: storeName })}</AppText>
      {status ? (
        <AppText variant="caption" tone={sub.status === "PAST_DUE" ? "warning" : "secondary"}>
          {status}
        </AppText>
      ) : null}
      <Button variant="secondary" label={t("manage")} onPress={() => openStoreSubscriptions(store)} />
    </PanelCard>
  );
}

function Note({ text }: { text: string }) {
  return (
    <PanelCard style={styles.card}>
      <AppText variant="body" tone="secondary">
        {text}
      </AppText>
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topChrome: { borderBottomWidth: 1 },
  navBar: { flexDirection: "row", alignItems: "center", height: 52, paddingHorizontal: 8 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800" },
  card: { padding: 16, gap: 10 },
  links: { flexDirection: "row", gap: 16 },
});
