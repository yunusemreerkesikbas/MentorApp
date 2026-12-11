import { StyleSheet, View } from "react-native";
import { formatNet } from "@mentor/core";
import type { MockExamDto } from "@mentor/types";
import { mixHex } from "../../lib/layout.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

const FIELDS = ["correct", "wrong", "blank"] as const;

export function HistorySubjectBreakdown({ subjects }: { subjects: MockExamDto["subjects"] }) {
  const { locale } = useLocale();
  const t = useTranslations("analysis");
  const tHistory = useTranslations("analysisHistory");
  const { palette, space, radii } = useThemeTokens();
  const colors = {
    correct: palette.success,
    wrong: palette.danger,
    blank: mixHex(palette.secondary, palette.surfaceAlt, 0.45),
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.row, { flexWrap: "wrap", gap: space.sm }]}>
        {FIELDS.map((field) => (
          <View key={field} style={[styles.row, { gap: space.xs }]}>
            <View style={[styles.dot, { backgroundColor: colors[field] }]} />
            <AppText variant="micro" tone="secondary">{t(`${field}_short`)}</AppText>
          </View>
        ))}
      </View>
      {subjects.map((subject) => (
        <View key={subject.subjectRef} accessible
          accessibilityLabel={`${subject.subjectName}. ${tHistory("row_counts", { correct: subject.correct, wrong: subject.wrong, blank: subject.blank })}. ${t("net_suffix", { net: formatNet(subject.net, locale) })}`}
          style={{ gap: space.xs }}>
          <View style={[styles.row, { gap: space.sm }]}>
            <AppText variant="caption" style={{ flex: 1, fontWeight: "800" }}>{subject.subjectName}</AppText>
            <AppText variant="micro" tone="secondary" tabularNums>
              {FIELDS.map((field) => subject[field]).join(" · ")}
            </AppText>
            <AppText variant="caption" tabularNums style={styles.net}>{formatNet(subject.net, locale)}</AppText>
          </View>
          <View style={[styles.bar, { backgroundColor: palette.surface, borderRadius: radii.pill }]}>
            {FIELDS.filter((field) => subject[field] > 0).map((field) => (
              <View key={field} style={{ flex: subject[field], backgroundColor: colors[field], borderRadius: radii.pill }} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bar: { flexDirection: "row", overflow: "hidden", height: 6, gap: 2 },
  net: { fontWeight: "900", minWidth: 42, textAlign: "right" },
});
