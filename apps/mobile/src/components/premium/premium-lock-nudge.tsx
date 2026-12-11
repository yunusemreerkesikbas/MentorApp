import { Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import type { PremiumFeatureId } from "@mentor/types";
import { premiumEn } from "../../i18n/premium-en.js";
import { premiumTr } from "../../i18n/premium-tr.js";
import { premiumLocked } from "../../lib/paywall.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";
import { PremiumBadge } from "./premium-badge.js";
import { usePaywall } from "./use-paywall.js";

type NudgeKey = "nudge_greeting" | "nudge_ghost" | "nudge_vision" | "nudge_session";

/**
 * The web's `PremiumLockNudge`: a free student's way into a Premium extra, in the feature's own
 * words with the PREMIUM label, never a padlock. Shown only while this account is locked out of
 * the feature and the store channel is open (`usePaywall().canSell`).
 */
export function PremiumLockNudge({ feature, label, color }: {
  feature: PremiumFeatureId;
  label: NudgeKey;
  /** The ink on a scene that is not the app's own surface (the session rooms). */
  color?: string;
}) {
  const { locale } = useLocale();
  const { palette, touchTargets } = useThemeTokens();
  const { availability } = useAppAvailability();
  const view = useSubscriptionView();
  const paywall = usePaywall();
  if (!paywall.canSell || !premiumLocked(Boolean(availability?.aiCoach), view, feature)) return null;
  const copy = locale === "en" ? premiumEn : premiumTr;
  const text = copy[label];
  const ink = color ?? palette.playSelectedInk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${copy.badge}`}
      onPress={() => paywall.open(feature)}
      hitSlop={4}
      style={[styles.row, { minHeight: touchTargets.min }]}
    >
      <View style={styles.label}>
        <AppText style={[styles.text, { color: ink }]}>{text}</AppText>
        <AltArrowRightIcon size={16} color={ink} />
      </View>
      <PremiumBadge label={copy.badge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignSelf: "flex-start", columnGap: 6, rowGap: 4 },
  label: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  text: { fontSize: 14, lineHeight: 20, fontWeight: "700", flexShrink: 1 },
});
