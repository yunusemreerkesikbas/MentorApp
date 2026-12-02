import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { PlanDto, SubscriptionDto, SubscriptionView } from "@mentor/types";
import { formatDisplayDate } from "../../lib/display-date.js";
import {
  listSubscriptionFacts,
  subscriptionChipKey,
  type SubscriptionFact,
} from "../../lib/subscription-facts.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Button, Chip } from "../ui/index.js";

type T = (key: string, params?: Record<string, string | number>) => string;

const LABEL: Record<SubscriptionFact["id"], string> = {
  price: "row_price",
  billing: "row_billing",
  started: "row_started",
  trial_ends: "row_trial_ends",
  next_renewal: "row_next_renewal",
  access_ends: "row_access_ends",
  renewal: "row_renewal",
};

function factValue(fact: SubscriptionFact, t: T, locale: "tr" | "en"): string {
  switch (fact.id) {
    case "price":
      return ((fact.priceMinor ?? 0) / 100).toLocaleString(locale === "en" ? "en-GB" : "tr-TR", {
        style: "currency",
        currency: "TRY",
      });
    case "billing":
      return fact.periodMonths === 1 ? t("billing_monthly") : t("billing_months", { months: fact.periodMonths ?? 0 });
    case "renewal":
      return t(fact.renewal === "stops" ? "renewal_stops" : "renewal_auto");
    default:
      return fact.iso ? formatDisplayDate(fact.iso, locale) : "—";
  }
}

/**
 * The web's subscription summary on the Premium screen: plan, status chip, dated rows and where
 * the subscription is managed. A store subscription opens the store's own sheet; cancelling
 * never happens inside the app.
 */
export function SubscriptionCard({
  view,
  plans,
  t,
  locale,
  onManage,
  awaiting = false,
}: {
  view: SubscriptionView & { subscription: SubscriptionDto };
  plans: PlanDto[];
  t: T;
  locale: "tr" | "en";
  onManage: (store: "APP_STORE" | "PLAY_STORE") => void;
  /** Back from the store's sheet, its answer not in yet. */
  awaiting?: boolean;
}) {
  const { palette } = useThemeTokens();
  const sub = view.subscription;
  const plan = plans.find((item) => item.id === sub.planId) ?? null;
  const facts = listSubscriptionFacts({ entitlement: view.entitlement, subscription: sub, plan });
  const chip = subscriptionChipKey(view.entitlement.reason, sub.cancelAtPeriodEnd);
  const storeName = sub.store ? t(`store_${sub.store}`) : null;

  return (
    <PanelCard style={styles.card}>
      <View style={styles.head}>
        <AppText accessibilityRole="header" style={styles.title} numberOfLines={2}>
          {plan?.name ?? t("title")}
        </AppText>
        {chip ? <Chip label={t(chip)} tone={chip === "reason_active" || chip === "reason_trialing" ? "success" : "warning"} /> : null}
      </View>

      <View>
        {facts.map((fact, index) => (
          <View
            key={fact.id}
            style={[
              styles.row,
              index < facts.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
            ]}
          >
            <AppText variant="caption" tone="secondary">
              {t(LABEL[fact.id])}
            </AppText>
            <AppText variant="caption" style={styles.value} numberOfLines={1}>
              {factValue(fact, t, locale)}
            </AppText>
          </View>
        ))}
      </View>

      {sub.status === "PAST_DUE" && storeName ? (
        <AppText variant="caption" tone="warning">
          {t("storePastDue", { store: storeName })}
        </AppText>
      ) : null}

      {sub.store && storeName ? (
        <>
          <AppText variant="caption" tone="secondary">
            {t("storeManaged", { store: storeName })}
          </AppText>
          {awaiting ? (
            <View style={styles.awaiting} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={palette.secondary} />
              <AppText variant="caption" tone="secondary">
                {t("awaitingStore")}
              </AppText>
            </View>
          ) : null}
          <Button variant="secondary" label={t("manage")} onPress={() => onManage(sub.store!)} />
        </>
      ) : (
        <AppText variant="caption" tone="secondary">
          {t("web")}
        </AppText>
      )}
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, fontSize: 18, fontWeight: "800" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, minHeight: 44 },
  awaiting: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 },
  value: { flexShrink: 1, textAlign: "right", fontWeight: "700" },
});
