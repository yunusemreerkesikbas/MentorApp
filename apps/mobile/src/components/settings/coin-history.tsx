import { StyleSheet, View } from "react-native";
import { StarsIcon } from "@solar-icons/react-native/bold/stars";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { EconomyLedgerEntryView } from "@mentor/types";
import { formatCount, groupLedgerByDay } from "../../lib/economy-sheets.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { CoinsGlyph } from "../navigation/app-header.js";
import { AppText, Skeleton } from "../ui/index.js";
import { SheetError } from "./sheet-error.js";

/** "Hareketler": the last 20 Coin and XP entries, by day. */
export function CoinHistory() {
  const t = useTranslations("earned");
  const { locale } = useLocale();
  const { palette } = useThemeTokens();
  const ledger = useQuery({
    queryKey: ["economy", "ledger"],
    queryFn: async () => (await http<EconomyLedgerEntryView[]>("/v1/economy/ledger?page=1&pageSize=20")) as EconomyLedgerEntryView[],
  });

  if (!ledger.data) {
    return ledger.isFetching
      ? <View style={styles.list}>{[0, 1, 2].map((id) => <Skeleton key={id} height={56} />)}</View>
      : <SheetError message={t("history_error")} onRetry={() => void ledger.refetch()} />;
  }
  if (ledger.data.length === 0) {
    return <AppText tone="secondary" style={styles.empty}>{t("history_empty")}</AppText>;
  }

  return (
    <View style={styles.list}>
      {groupLedgerByDay(ledger.data, new Date(), locale).map(({ key, day, label, entries }) => (
        <View key={key}>
          <AppText accessibilityRole="header" style={[styles.day, { color: palette.secondary }]}>
            {day ? t(`history_${day}`) : label}
          </AppText>
          {entries.map((entry, index) => {
            const coin = entry.unit === "COIN";
            const amount = `${entry.amount < 0 ? "-" : "+"}${formatCount(Math.abs(entry.amount), locale)} ${coin ? "Coin" : "XP"}`;
            return (
              <View key={entry.id} accessible accessibilityLabel={`${entry.title}, ${entry.description}, ${amount}`}
                style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.playLine }]}>
                <View style={styles.well}>
                  {coin ? <CoinsGlyph size={24} color={palette.playSelectedInk} /> : <StarsIcon size={24} color={palette.warning} />}
                </View>
                <View style={styles.text}>
                  <AppText style={styles.title}>{entry.title}</AppText>
                  <AppText style={[styles.line, { color: palette.secondary }]}>{entry.description}</AppText>
                </View>
                <AppText tabularNums style={[styles.title, { color: entry.amount > 0 ? palette.success : palette.main }]}>{amount}</AppText>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  empty: { textAlign: "center", paddingVertical: 24 },
  day: { fontSize: 13, lineHeight: 18, fontWeight: "800" },
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  well: { width: 28, alignItems: "center" },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  line: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
});
