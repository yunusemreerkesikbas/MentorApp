import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { lightThemeTokens } from "@mentor/ui/tokens";
import type { EconomyBalance } from "@mentor/types";
import { deskPuhuArt, levelArt } from "../../lib/art.js";
import { formatCount } from "../../lib/economy-sheets.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, SnugText } from "../ui/index.js";

/** A still bar; the sheet itself is the only thing that moves. */
export function Bar({ ratio, color, height }: { ratio: number; color: string; height: number }) {
  const { palette } = useThemeTokens();
  return (
    <View style={{ height, borderRadius: height / 2, overflow: "hidden", backgroundColor: palette.playTrack }}>
      <View style={{ width: `${ratio * 100}%`, height: "100%", borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

/** What the student has: Coin for everyone, XP first for a Premium member, who does not spend Coin. */
export function CoinHero({ balance, premium }: { balance: EconomyBalance; premium: boolean }) {
  const t = useTranslations("earned");
  const tPanel = useTranslations("panel");
  const { locale } = useLocale();
  const { palette } = useThemeTokens();
  const { level, xp, coinConfirmed: coin, coinPending: pending } = balance;
  const unit = premium ? "XP" : "Coin";
  const amount = formatCount(premium ? xp : coin, locale);
  const line = t(premium ? "hero_line_premium" : coin > 0 ? "hero_line" : "hero_line_zero");
  const notes = [
    premium && coin > 0 ? t("hero_premium_coin", { count: formatCount(coin, locale) }) : null,
    pending > 0 ? t("hero_pending", { count: formatCount(pending, locale) }) : null,
  ].filter((note) => note !== null);
  const levelLabel = tPanel("journey_level", {
    tier: level.tier,
    name: tPanel(`level_${level.key}` as "level_spark"),
  });
  const progressLabel = level.progress
    ? tPanel("journey_xp", { current: formatCount(level.progress.current, locale), target: formatCount(level.progress.target, locale) })
    : tPanel("journey_complete");

  return (
    <View style={[styles.card, { backgroundColor: palette.playSelected }]}>
      <View accessible accessibilityLabel={`${amount} ${unit}. ${[line, ...notes].join(" ")}`} style={styles.top}>
        <View style={styles.text}>
          <View style={styles.amountRow}>
            <AppText tabularNums style={styles.amount}>{amount}</AppText>
            <AppText style={[styles.unit, { color: palette.playSelectedInk }]}>{unit}</AppText>
          </View>
          <AppText style={styles.line}>{line}</AppText>
          {notes.map((note) => <AppText key={note} style={[styles.note, { color: palette.secondary }]}>{note}</AppText>)}
        </View>
        <Image source={premium ? deskPuhuArt.wave : deskPuhuArt.peekRight} contentFit="contain" accessible={false} style={styles.puhu} />
      </View>
      <View style={[styles.hairline, { backgroundColor: palette.playWellBlue }]} />
      <View accessible accessibilityLabel={`${levelLabel}. ${progressLabel}`} style={styles.level}>
        {/* The badges are painted on white, so their well stays white in the dark theme. */}
        <View style={[styles.badge, { backgroundColor: lightThemeTokens.surface }]}>
          <Image source={levelArt[level.key as keyof typeof levelArt]} contentFit="contain" accessible={false} style={styles.badgeArt} />
        </View>
        <View style={styles.text}>
          <View style={styles.levelText}>
            <SnugText style={styles.levelName}>{levelLabel}</SnugText>
            {level.progress ? <AppText tabularNums style={[styles.note, { color: palette.secondary }]}>{progressLabel}</AppText> : null}
          </View>
          {level.progress
            ? <Bar ratio={level.progress.target > 0 ? Math.min(level.progress.current / level.progress.target, 1) : 0} color={palette.star} height={10} />
            : <AppText style={[styles.note, { color: palette.secondary }]}>{progressLabel}</AppText>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18, gap: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  amount: { fontSize: 46, lineHeight: 52, fontWeight: "900", letterSpacing: -1 },
  unit: { fontSize: 18, lineHeight: 24, fontWeight: "800" },
  line: { fontSize: 14, lineHeight: 20, fontWeight: "700" },
  note: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  puhu: { width: 100, height: 104 },
  hairline: { height: 1 },
  level: { flexDirection: "row", alignItems: "center", gap: 12 },
  badge: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  badgeArt: { width: 34, height: 34 },
  // Large text moves the XP count under the level name.
  levelText: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8 },
  levelName: { fontWeight: "800" },
});
