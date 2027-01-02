import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from "react-native-svg";
import { Chart2Icon } from "@solar-icons/react-native/bold/chart-2";
import { ChatRoundDotsIcon } from "@solar-icons/react-native/bold/chat-round-dots";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { ClipboardCheckIcon } from "@solar-icons/react-native/bold/clipboard-check";
import { NotebookIcon } from "@solar-icons/react-native/bold/notebook";
import { StarsIcon } from "@solar-icons/react-native/bold/stars";
import { Sun2Icon } from "@solar-icons/react-native/bold/sun-2";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { blobs } from "@mentor/ui/tokens";
import type { PlanDto, PremiumFeatureId } from "@mentor/types";
import type { PurchasesPackage } from "react-native-purchases";
import premiumMark from "../../../../web/public/img/upgrade-premium-2.svg";
import { paywallHeadlineKey, paywallLimitCopy, paywallRows, type PaywallBenefit, type PaywallLimit } from "../../lib/paywall.js";
import { signupLegalUrl } from "../../lib/signup-legal.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { Button, Skeleton, StateView } from "../ui/index.js";
import { AppText } from "../ui/text.js";
import { PremiumBadge } from "./premium-badge.js";

/**
 * The web's `.premium-paywall-theme` (packages/ui theme.css): a scoped charcoal moment that does not
 * follow the app theme. ponytail: copied here as constants, the only screen that uses them.
 */
const DARK = {
  main: "#f4f4f5",
  body: "#d4d4d8",
  secondary: "#a1a1aa",
  bg: "#12141a",
  container: "#242833",
  success: "#6bc49a",
  btnLabel: "#12141a",
  bone: "rgba(255,255,255,0.14)",
} as const;
const PLAN_RADIUS = 24;

const ICONS: Record<PaywallBenefit, typeof Chart2Icon> = {
  coach: ChatRoundDotsIcon,
  daily: Sun2Icon,
  analysis: Chart2Icon,
  plan: ClipboardCheckIcon,
  notebook: NotebookIcon,
  adfree: CheckCircleIcon,
};

type T = (key: string, params?: Record<string, string | number>) => string;

/** The intro offer as whole days, when it is a free trial. */
function freeTrialDays(pkg: PurchasesPackage | undefined): number | null {
  const intro = pkg?.product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const per = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 }[intro.periodUnit] ?? null;
  return per ? per * intro.periodNumberOfUnits : null;
}

/**
 * The web's `PremiumPaywallModal` at phone width, 1:1: brand row with the PREMIUM badge, the
 * headline for the feature the student reached for, trial pill, subtitle and benefit rows on the
 * charcoal blob canvas; plans and the buy button pinned at the bottom. App Review 3.1.2 adds the
 * renewal terms, Terms, Privacy and Restore under the button.
 */
export function PaywallView({
  feature,
  limit,
  matches,
  loading,
  failed,
  busy,
  locale,
  store,
  t,
  onRetry,
  onBuy,
  onRestore,
  onClose,
}: {
  feature: PremiumFeatureId | undefined;
  /** A notebook limit the student hit: its own headline and subtitle, the notebook row first. */
  limit?: PaywallLimit;
  matches: Array<{ plan: PlanDto; pkg: PurchasesPackage }>;
  loading: boolean;
  failed: boolean;
  busy: "buy" | "restore" | null;
  locale: "tr" | "en";
  store: string;
  t: T;
  onRetry: () => void;
  onBuy: (pkg: PurchasesPackage) => void;
  onRestore: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState(0);
  const chosen = matches[picked] ?? matches[0];
  const trialDays = freeTrialDays(chosen?.pkg);
  const { rows, highlighted } = paywallRows(feature, limit);
  const limitCopy = limit ? paywallLimitCopy(limit) : null;

  return (
    <View style={styles.screen}>
      <Backdrop />

      <View style={[styles.header, { paddingTop: Math.max(12, insets.top) }]}>
        <View style={styles.iconBtn} />
        <View style={styles.brand}>
          <Image source={premiumMark} style={styles.mark} contentFit="contain" accessible={false} />
          <AppText style={styles.brandText}>{t("brand")}</AppText>
          <PremiumBadge label={t("badge")} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("close")} onPress={onClose} style={styles.iconBtn}>
          <CloseIcon size={22} color={DARK.main} strokeWidth={1.75} />
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <AppText accessibilityRole="header" style={styles.headline}>
            {t(limitCopy?.headline ?? paywallHeadlineKey(feature))}
          </AppText>
          {trialDays ? (
            <View style={styles.trial}>
              <StarsIcon size={15} color={DARK.success} />
              <AppText style={styles.trialDays}>{t("trialPill", { days: trialDays })}</AppText>
              <AppText style={styles.trialDot}>·</AppText>
              <AppText style={styles.trialToday}>{t("trialToday")}</AppText>
            </View>
          ) : null}
          <AppText style={styles.subtitle}>{t(limitCopy?.subtitle ?? "subtitle", { max: limit?.max ?? 0 })}</AppText>
        </View>

        <View style={styles.benefits}>
          {rows.map((row) => {
            const Icon = ICONS[row];
            const on = row === highlighted;
            return (
              <View key={row} style={styles.benefit}>
                <View style={styles.benefitIcon}>
                  <Icon size={22} color={on ? DARK.main : DARK.secondary} />
                </View>
                <AppText style={styles.benefitText}>{t(`benefit_${row}`)}</AppText>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Plans stay pinned with the button: the price never scrolls out, only the benefits do. */}
      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom) }]}>
        {loading ? (
          <PurchaseSkeleton label={t("loading")} />
        ) : failed ? (
          <StateView tone="error" title={t("loadFailed")} body={t("loadFailedBody")} actionLabel={t("retry")} onAction={onRetry} />
        ) : !chosen ? (
          <AppText style={styles.note}>{t("closed")}</AppText>
        ) : (
          <>
            <View style={styles.plans}>
              {/* One plan is a slim row (owner's call): a full-height tile would push the button down. */}
              {matches.map(({ plan, pkg }, index) => {
                const on = index === picked;
                const perMonth =
                  plan.periodMonths > 1 ? (pkg.product.pricePerMonthString ?? pkg.product.priceString) : pkg.product.priceString;
                return (
                  <Pressable
                    key={plan.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setPicked(index)}
                    style={[
                      matches.length === 1 ? styles.planRow : styles.plan,
                      { backgroundColor: on ? DARK.bg : DARK.container, borderColor: on ? DARK.main : "transparent" },
                    ]}
                  >
                    <View style={matches.length === 1 ? styles.flex : undefined}>
                      <AppText style={styles.planName}>{plan.name}</AppText>
                      {matches.length === 1 && freeTrialDays(pkg) ? (
                        <AppText style={styles.planTrial}>{t("planTrialTag", { days: freeTrialDays(pkg)! })}</AppText>
                      ) : null}
                    </View>
                    <View>
                      <AppText style={[styles.planPrice, matches.length === 1 && styles.planPriceRow]}>
                        {perMonth}
                        <AppText style={styles.planPer}>{t("perMonthShort")}</AppText>
                      </AppText>
                      {plan.periodMonths > 1 ? (
                        <AppText style={styles.planTotal}>
                          {t("perMonths", { price: pkg.product.priceString, months: plan.periodMonths })}
                        </AppText>
                      ) : null}
                      {matches.length > 1 && freeTrialDays(pkg) ? (
                        <AppText style={styles.planTrial}>{t("planTrialTag", { days: freeTrialDays(pkg)! })}</AppText>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Button
              label={trialDays ? t("startTrial", { days: trialDays }) : t("buy", { price: chosen.pkg.product.priceString })}
              onPress={() => onBuy(chosen.pkg)}
              loading={busy === "buy"}
              disabled={busy !== null}
              style={styles.cta}
            />
          </>
        )}
        <AppText style={styles.disclosure}>{t("disclosure", { store })}</AppText>
        <View style={styles.links}>
          {(["terms", "privacy"] as const).map((doc) => (
            <Pressable
              key={doc}
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => void Linking.openURL(signupLegalUrl(doc, locale))}
            >
              <AppText style={styles.link}>{t(doc)}</AppText>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" hitSlop={8} disabled={busy !== null} onPress={onRestore}>
            <AppText style={styles.link}>{busy === "restore" ? "…" : t("restore")}</AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** The plan row and the buy button at their real size, in the paywall's own charcoal: nothing jumps. */
function PurchaseSkeleton({ label }: { label: string }) {
  const { radii } = useThemeTokens();
  return (
    // ponytail: one row, the store sells one plan; two tiles here when a second plan goes on sale.
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.skeleton}>
      <View style={[styles.planRow, styles.planRowSkeleton]}>
        <View style={styles.flex}>
          <Skeleton width={96} height={14} style={styles.bone} />
        </View>
        <Skeleton width={112} height={22} style={styles.bone} />
      </View>
      <Skeleton height={60} borderRadius={radii.button} style={styles.bone} />
    </View>
  );
}

/** The web panel's radial washes on charcoal (blue crown, pink and cyan corners, faint blue floor). */
function Backdrop() {
  return (
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 400 860" preserveAspectRatio="none">
        <Defs>
          {(
            [
              ["crown", blobs.blue, 0.55],
              ["pink", blobs.pink, 0.42],
              ["cyan", blobs.cyan, 0.36],
              ["floor", blobs.blue, 0.22],
            ] as const
          ).map(([id, color, amount]) => (
            <RadialGradient key={id} id={id}>
              <Stop offset="0" stopColor={color} stopOpacity={amount} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect width="400" height="860" fill={DARK.bg} />
        <Ellipse cx="200" cy="-60" rx="320" ry="420" fill="url(#crown)" />
        <Ellipse cx="400" cy="0" rx="200" ry="300" fill="url(#pink)" />
        <Ellipse cx="0" cy="80" rx="160" ry="250" fill="url(#cyan)" />
        <Ellipse cx="200" cy="860" rx="360" ry="310" fill="url(#floor)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DARK.bg },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  brand: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  mark: { width: 28, height: 28 },
  brandText: { color: DARK.main, fontSize: 16, lineHeight: 22, fontWeight: "700" },
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  hero: { alignItems: "center", gap: 10 },
  headline: { color: DARK.main, fontSize: 30, lineHeight: 35, fontWeight: "700", textAlign: "center", maxWidth: 330 },
  trial: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderColor: "rgba(107,196,154,0.45)",
    backgroundColor: "rgba(107,196,154,0.16)",
  },
  trialDays: { color: DARK.success, fontSize: 12, lineHeight: 16, fontWeight: "800" },
  trialDot: { color: DARK.success, opacity: 0.5, fontSize: 12, lineHeight: 16 },
  trialToday: { color: DARK.main, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  subtitle: { color: DARK.body, fontSize: 14, lineHeight: 23, textAlign: "center", maxWidth: 340 },
  benefits: { marginTop: 16 },
  benefit: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, paddingVertical: 4 },
  benefitIcon: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  benefitText: { flex: 1, minWidth: 0, color: DARK.main, fontSize: 15, lineHeight: 21, fontWeight: "600" },
  footer: { paddingHorizontal: 20, paddingTop: 4, gap: 8 },
  plans: { flexDirection: "row", gap: 12 },
  plan: {
    flex: 1,
    minHeight: 96,
    justifyContent: "space-between",
    borderRadius: PLAN_RADIUS,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  planRow: {
    flex: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: PLAN_RADIUS,
    borderWidth: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  planPriceRow: { marginTop: 0 },
  skeleton: { gap: 8 },
  planRowSkeleton: { flex: 0, backgroundColor: DARK.container, borderColor: "transparent" },
  bone: { backgroundColor: DARK.bone },
  planName: { color: DARK.secondary, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  planPrice: { color: DARK.main, fontSize: 20, lineHeight: 25, fontWeight: "700", marginTop: 6 },
  planPer: { color: DARK.secondary, fontSize: 14, fontWeight: "600" },
  planTotal: { color: DARK.secondary, fontSize: 12, lineHeight: 16, fontWeight: "600", marginTop: 2 },
  planTrial: { color: DARK.success, fontSize: 11, lineHeight: 15, fontWeight: "700", marginTop: 2 },
  cta: { minHeight: 60 },
  note: { color: DARK.secondary, fontSize: 14, textAlign: "center" },
  disclosure: { color: DARK.secondary, fontSize: 11, lineHeight: 16, textAlign: "center" },
  links: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", columnGap: 16, minHeight: 32, alignItems: "center" },
  link: { color: DARK.body, fontSize: 12, lineHeight: 16, textDecorationLine: "underline" },
});
