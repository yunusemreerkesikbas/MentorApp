import { formatPlannedMinutes, formatWeekRangeLabel } from "@mentor/core";
import type { MentorshipWeeklyReportPreviewDto } from "@mentor/types";
import { StyleSheet, View } from "react-native";
import { formatWeeklyMetric } from "../../../lib/mentorship-weekly-reports-api.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

type CompareRow = { label: string; current: string; previous: string };

export function CoachWeeklyMetrics({ preview }: { preview: MentorshipWeeklyReportPreviewDto }) {
  const { locale } = useLocale();
  const t = useTranslations("students");
  const tPlan = useTranslations("plan");
  const copy = useMentorshipParityTranslations();
  const { space } = useThemeTokens();
  const { period, current, previous, mocks, subjects, limitations } = preview.snapshot;
  const currentLabel = formatWeekRangeLabel(period.startDate, period.endDate, locale);
  const previousLabel = formatWeekRangeLabel(period.previousStartDate, period.previousEndDate, locale);
  const minutes = (value: number) => formatWeeklyMetric("FOCUS_MINUTES", value, locale);
  const average = (value: number | null) => formatWeeklyMetric("MOCK_AVERAGE", value, locale);
  const rows: CompareRow[] = [
    {
      label: copy("weekly_report_focus"),
      current: formatPlannedMinutes(current.focusMinutes, { hour: tPlan("legend_hour_short"), minute: tPlan("legend_minute_short") }),
      previous: formatPlannedMinutes(previous.focusMinutes, { hour: tPlan("legend_hour_short"), minute: tPlan("legend_minute_short") }),
    },
    { label: t("weekly_report_active_days"), current: String(current.activeDays), previous: String(previous.activeDays) },
    { label: t("weekly_panel_tasks_done"), current: `${current.completedTasks}/${current.plannedTasks}`, previous: `${previous.completedTasks}/${previous.plannedTasks}` },
  ];

  return (
    <PanelCard style={{ gap: space.md }}>
      <WeeklyTable title={copy("weekly_panel_summary")} currentLabel={currentLabel} previousLabel={previousLabel} rows={rows} />
      <WeeklyTable
        title={t("weekly_panel_subjects")}
        currentLabel={currentLabel}
        previousLabel={previousLabel}
        rows={subjects.map((subject) => ({
          label: subject.subjectRef ? (preview.subjectNames[subject.subjectRef] ?? subject.subjectRef) : t("weekly_report_unclassified"),
          current: minutes(subject.currentFocusMinutes),
          previous: minutes(subject.previousFocusMinutes),
        }))}
        emptyLabel={copy("weekly_report_no_subjects")}
      />
      {mocks.currentAttemptCount > 0 || mocks.previousAttemptCount > 0 ? (
        <>
          <WeeklyTable
            title={mocks.examScopeName ? copy("weekly_panel_mocks", { exam: mocks.examScopeName }) : copy("weekly_panel_mocks_plain")}
            currentLabel={currentLabel}
            previousLabel={previousLabel}
            rows={[{ label: t("weekly_report_mock_average"), current: average(mocks.currentAverageNet), previous: average(mocks.previousAverageNet) }]}
          />
          <AppText variant="caption" tone="secondary">{copy("weekly_report_mock_caveat")}</AppText>
        </>
      ) : <AppText variant="caption" tone="secondary">{copy("weekly_panel_no_mocks")}</AppText>}
      {limitations.length > 0 ? (
        <View style={{ gap: space.xs }}>
          {limitations.map((limitation) => (
            <AppText key={limitation} variant="caption" tone="secondary">{t(`weekly_report_limitation_${limitation}`)}</AppText>
          ))}
        </View>
      ) : null}
    </PanelCard>
  );
}

function WeeklyTable({
  title,
  currentLabel,
  previousLabel,
  rows,
  emptyLabel,
}: {
  title: string;
  currentLabel: string;
  previousLabel: string;
  rows: CompareRow[];
  emptyLabel?: string;
}) {
  const { palette, space } = useThemeTokens();
  return (
    <View style={{ gap: space.xs }}>
      <PanelCardTitle>{title}</PanelCardTitle>
      {rows.length === 0 ? <AppText variant="caption" tone="secondary">{emptyLabel}</AppText> : (
        <>
          <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={styles.metricLabel} />
            <AppText variant="micro" tone="secondary" style={styles.value}>{currentLabel}</AppText>
            <AppText variant="micro" tone="secondary" style={styles.value}>{previousLabel}</AppText>
          </View>
          {rows.map(({ label, current, previous }) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label} · ${currentLabel}: ${current} · ${previousLabel}: ${previous}`}
              style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.playLine, paddingVertical: space.sm }]}
            >
              <AppText variant="caption" style={styles.metricLabel}>{label}</AppText>
              <AppText variant="caption" tabularNums style={styles.value}>{current}</AppText>
              <AppText variant="caption" tabularNums style={styles.value}>{previous}</AppText>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  metricLabel: { flex: 1.4, minWidth: 0 },
  value: { flex: 1, minWidth: 0, textAlign: "right" },
});
