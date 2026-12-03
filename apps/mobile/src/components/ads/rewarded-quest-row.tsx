import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useRewardedAd } from "../../lib/use-rewarded-ad.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

/**
 * The "watch a short ad for Coin" row, last in the quests sheet's daily section. Nothing renders
 * for Premium, trial, staff and coach accounts (the offer comes back hidden).
 */
export function RewardedQuestRow({ onStartSession }: { onStartSession: () => void }) {
  const t = useTranslations("ads");
  const { palette } = useThemeTokens();
  // The app toast sits under the sheet's modal, so a paid ad also says so here, for a moment.
  const [paid, setPaid] = useState<number | null>(null);
  const reward = useRef(0);
  const { row, busy, watch } = useRewardedAd({ onRewarded: () => setPaid(reward.current) });
  if (row.kind === "ready") reward.current = row.rewardCoin;

  useEffect(() => {
    if (paid === null) return;
    const timer = setTimeout(() => setPaid(null), 4000);
    return () => clearTimeout(timer);
  }, [paid]);

  if (row.kind === "hidden") return null;
  const paidLine =
    paid !== null ? (
      <AppText accessibilityLiveRegion="polite" style={[styles.sub, { color: palette.success }]}>
        {t("rewarded_toast", { coin: paid })}
      </AppText>
    ) : null;

  const tag = (
    <AppText style={[styles.tag, { color: palette.secondary, borderColor: palette.playLine }]}>{t("label")}</AppText>
  );

  if (row.kind === "ready") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => void watch()}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? palette.surfaceHover : palette.surfaceAlt, opacity: busy ? 0.6 : 1 },
        ]}
      >
        <View style={styles.body}>
          <View style={styles.head}>
            <AppText numberOfLines={2} style={styles.title}>
              {t("quest_title")}
            </AppText>
            {tag}
          </View>
          {paidLine ?? (
            <AppText style={[styles.sub, { color: palette.secondary }]}>
              {busy ? t("watching") : t("quest_remaining", { count: row.remaining })}
            </AppText>
          )}
          <AppText style={[styles.reward, { color: palette.secondary }]}>{t("quest_reward", { coin: row.rewardCoin })}</AppText>
        </View>
        <AltArrowRightIcon size={18} color={palette.secondary} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.row, { backgroundColor: palette.surfaceAlt }]}>
      <View style={styles.body}>
        <View style={styles.head}>
          <AppText numberOfLines={2} style={styles.title}>
            {t("quest_title")}
          </AppText>
          {tag}
        </View>
        {paidLine}
        <AppText style={[styles.sub, { color: palette.secondary }]}>
          {row.kind === "study" ? t("quest_study") : row.kind === "done" ? t("quest_done") : t("pending")}
        </AppText>
        {row.kind === "study" ? (
          <Pressable
            accessibilityRole="button"
            onPress={onStartSession}
            hitSlop={8}
            style={styles.cta}
          >
            <AppText style={[styles.ctaLabel, { color: palette.playSelectedInk }]}>{t("quest_study_cta")}</AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  body: { flex: 1, minWidth: 0, gap: 4 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: "800" },
  tag: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: "hidden",
  },
  sub: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  reward: { fontSize: 12, lineHeight: 16, fontWeight: "800" },
  cta: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  ctaLabel: { fontSize: 14, lineHeight: 20, fontWeight: "800" },
});
