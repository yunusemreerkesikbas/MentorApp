import { useEffect, useState, useSyncExternalStore } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { http } from "@mentor/api-client";
import type { PlanDto, SubscriptionView } from "@mentor/types";
import type { PurchasesPackage } from "react-native-purchases";
import { PanelCard } from "../../components/panel/primitives.js";
import { AppText, Button, ScreenLoadingSkeleton, StateView } from "../../components/ui/index.js";
import { formatMessage } from "../../i18n/index.js";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { PaywallView } from "../../components/premium/paywall-view.js";
import { SubscriptionCard } from "../../components/premium/subscription-card.js";
import { readPaywallFeature, readPaywallLimit } from "../../lib/paywall.js";
import { useSubscriptionQuery } from "../../lib/premium.js";
import { awaitStoreConfirmation, isAwaitingStore, subscribeStoreAwait } from "../../lib/store-confirmation.js";
import { classifyPurchaseError, matchStorePackages, storeQueryNeedsRetry, storeScreenMode } from "../../lib/store-purchase-view.js";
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
/** How often an open store-subscription card asks the server to re-read RevenueCat. */
const STORE_POLL_MS = 15_000;
/**
 * After the store's sheet: ask every 3 s for up to 90 s, until the store's word arrives. The API
 * allows 30 syncs a minute per user; this leaves room for the other polls.
 */
const AWAIT_POLL_MS = 3_000;
const AWAIT_LIMIT_MS = 90_000;

export default function PremiumScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { palette, space } = useThemeTokens();
  const { user } = useAuth();
  const { locale } = useLocale();
  const params = useLocalSearchParams<{ feature?: string; limit?: string; max?: string }>();
  const feature = readPaywallFeature(params.feature);
  const limit = readPaywallLimit(params.limit, params.max);
  const copy = locale === "en" ? premiumEn : premiumTr;
  const t = (key: CopyKey, params?: Record<string, string | number>) => formatMessage(copy[key], params);
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const awaiting = useSyncExternalStore(subscribeStoreAwait, isAwaitingStore);

  const subscriptionQuery = useSubscriptionQuery();
  const view = subscriptionQuery.data;
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await http<PlanDto[]>("/v1/plans")) as PlanDto[],
    staleTime: 5 * 60_000,
  });
  const retrySubscription = storeQueryNeedsRetry(subscriptionQuery);
  const retryPlans = storeQueryNeedsRetry(plansQuery);
  const mode = view && plansQuery.data ? storeScreenMode(view, plansQuery.data, storePurchasesConfigured) : null;
  const packagesQuery = useQuery({
    queryKey: ["store-packages", user?.id],
    queryFn: () => loadStorePackages(user!.id),
    enabled: mode === "buy" && Boolean(user),
    staleTime: 5 * 60_000,
  });
  const matches = matchStorePackages(plansQuery.data ?? [], packagesQuery.data ?? []);

  /**
   * The new view, and every other screen's data read again: locks, offers and Puhu's mask all
   * follow Premium, and they were cached under the old standing.
   */
  function apply(next: SubscriptionView) {
    const before = queryClient.getQueryData<SubscriptionView | null>(["subscription"]);
    queryClient.setQueryData(["subscription"], next);
    const changed =
      before?.entitlement.isPremium !== next.entitlement.isPremium ||
      before?.subscription?.cancelAtPeriodEnd !== next.subscription?.cancelAtPeriodEnd ||
      before?.subscription?.status !== next.subscription?.status;
    if (changed) void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "subscription" });
  }

  /** The backend re-reads RevenueCat and answers with the view that decides Premium. */
  async function settle(after: "buy" | "restore") {
    try {
      const next = await syncStoreSubscription();
      apply(next);
      const on = next.entitlement.isPremium;
      // Premium is on: back to the screen that asked, where its scene (PremiumMomentsHost) plays.
      if (on) return close();
      toast.show(t(after === "buy" ? "doneLater" : "restoreEmpty"));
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
  async function manage(store: "APP_STORE" | "PLAY_STORE") {
    if (!user) return;
    await openStoreSubscriptions(store, user.id);
    awaitStoreConfirmation({
      before: queryClient.getQueryData<SubscriptionView | null>(["subscription"]),
      sync: syncStoreSubscription,
      apply,
      pollMs: AWAIT_POLL_MS,
      limitMs: AWAIT_LIMIT_MS,
    });
  }

  // Back from the store's sheet the card says it is waiting. The wait outlives this page: when the
  // store's word arrives with the page still open, the page closes and the moment's scene
  // (PremiumMomentsHost) plays over the screen underneath; if the student already left, the host
  // shows a short note instead.
  useEffect(() => subscribeStoreAwait((event) => event === "moved" && close()), []);

  // A store subscription changes in the store, not here: its sheet may return at once (iOS) and the
  // store tells RevenueCat seconds later. While its card is open, the server re-reads RevenueCat.
  const watchStore = mode === "store" && Boolean(view?.subscription?.store) && !awaiting;
  useEffect(() => {
    if (!watchStore) return;
    const read = () =>
      void syncStoreSubscription()
        .then(apply)
        .catch(() => undefined);
    read();
    const timer = setInterval(read, STORE_POLL_MS);
    return () => clearInterval(timer);
  }, [watchStore]);
  // The screen's own stack, not the router's: opened from a link, Premium is the stack's first
  // screen and the router may still think there is somewhere to go back to.
  const close = () =>
    navigation.canGoBack() ? navigation.goBack() : router.replace("/(app)/(tabs)/settings" as never);

  if (mode === "buy") {
    return (
      <PaywallView
        feature={feature}
        limit={limit}
        matches={matches}
        loading={packagesQuery.isLoading}
        failed={packagesQuery.isError}
        busy={busy}
        locale={locale}
        store={t(`store_${THIS_STORE}`)}
        t={(key, params) => t(key as CopyKey, params)}
        onRetry={() => void packagesQuery.refetch()}
        onBuy={(pkg) => void buy(pkg)}
        onRestore={() => void restore()}
        onClose={close}
      />
    );
  }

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
            onPress={close}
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
          retrySubscription || retryPlans ? (
            <StateView
              tone="error"
              title={t(retrySubscription ? "subscriptionLoadFailed" : "loadFailed")}
              body={t(retrySubscription ? "subscriptionLoadFailedBody" : "loadFailedBody")}
              actionLabel={t("retry")}
              onAction={() => {
                if (retrySubscription) void subscriptionQuery.refetch();
                if (retryPlans) void plansQuery.refetch();
              }}
            />
          ) : (
            <ScreenLoadingSkeleton />
          )
        ) : (mode === "store" || mode === "web") && view.subscription ? (
          <SubscriptionCard
            view={{ ...view, subscription: view.subscription }}
            awaiting={awaiting}
            plans={plansQuery.data ?? []}
            t={(key, params) => t(key as CopyKey, params)}
            locale={locale}
            onManage={(store) => void manage(store)}
          />
        ) : (
          <Note text={t(mode === "store" ? "premium" : mode)} />
        )}

        {storePurchasesConfigured && mode === "closed" ? (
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
});
