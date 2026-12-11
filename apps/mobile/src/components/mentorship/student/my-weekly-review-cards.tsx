import { formatPlannedMinutes, formatWeekRangeLabel } from "@mentor/core";
import type { MentorshipWeeklyReportShareDto } from "@mentor/types";
import { StyleSheet, View } from "react-native";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { formatWeeklyMetric } from "../../../lib/mentorship-weekly-reports-api.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { CompanionBubble } from "../../panel/companion-bubble.js";
import { PanelCard, PanelCardTitle, ProgressLine } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { CoachAvatar } from "../coach-identity-badges.js";
import { MentorshipAction } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

export function MyWeeklyReviewCards({ report, onShare }: { report: MentorshipWeeklyReportShareDto; onShare: () => void }) {
  const t = useTranslations("students");
  const tPlan = useTranslations("plan");
  const copy = useMentorshipParityTranslations();
  const { locale } = useLocale();
  const { palette, radii, space } = useThemeTokens();
  const { period, current, previous, mocks, limitations, subjects } = report.snapshot;
  const duration = (value: number) => formatPlannedMinutes(value, {
    hour: tPlan("legend_hour_short"), minute: tPlan("legend_minute_short"),
  });
  const classifiable = subjects.filter((subject) => subject.currentFocusMinutes > 0);
  const maxSubject = Math.max(1, ...classifiable.map((subject) => subject.currentFocusMinutes));
  const days = 1 + Math.round((Date.parse(period.endDate) - Date.parse(period.startDate)) / 86_400_000);
  const currentNet = mocks.currentAttemptCount > 0 ? mocks.currentAverageNet : null;
  const previousNet = mocks.previousAttemptCount > 0 ? mocks.previousAverageNet : null;
  const delta = currentNet !== null && previousNet !== null ? currentNet - previousNet : null;
  const netLabel = (value: number) => formatWeeklyMetric("MOCK_AVERAGE", value, locale);
  return (
    <>
      <AppText variant="body" tone="secondary">{formatWeekRangeLabel(period.startDate, period.endDate, locale)}</AppText>
      <PanelCard style={{ gap: space.md }}>
        <View style={[styles.row, { gap: space.md }]}>
          <CoachAvatar name={report.coachDisplayName} size={48} />
          <View style={styles.flex}>
            <AppText variant="caption" tone="coach">{copy("my_weekly_report_coach_evaluation")}</AppText>
            <AppText accessibilityRole="header" variant="sectionHeading">{report.coachDisplayName}</AppText>
            <AppText variant="caption" tone="secondary">
              {copy("my_weekly_report_shared_on", { date: formatDisplayDate(report.finalizedAt, locale) })}
            </AppText>
          </View>
        </View>
        {report.coachEvaluation ? (
          <AppText variant="body" style={{ backgroundColor: palette.coachAccentSoft, borderRadius: radii.inner, padding: space.md }}>
            {report.coachEvaluation}
          </AppText>
        ) : null}
      </PanelCard>
      {current.hasRecordedActivity ? (
        <>
          <PanelCard style={{ gap: space.sm }}>
            <PanelCardTitle>{copy("my_weekly_report_compare_title")}</PanelCardTitle>
            <AppText variant="micro" tone="secondary">
              {copy("my_weekly_report_this_week")} · {copy("weekly_report_previous")}
            </AppText>
            <CompareBar label={copy("weekly_report_focus")} now={current.focusMinutes} before={previous.focusMinutes} nowLabel={duration(current.focusMinutes)} beforeLabel={duration(previous.focusMinutes)} />
            <CompareBar label={copy("weekly_report_sessions")} now={current.sessions} before={previous.sessions} />
            <CompareBar label={t("weekly_report_active_days")} now={current.activeDays} before={previous.activeDays} max={days} nowLabel={`${current.activeDays}/${days}`} beforeLabel={`${previous.activeDays}/${days}`} />
            <AppText variant="cardTitle">{copy("my_weekly_report_plan_title")}</AppText>
            {current.plannedTasks > 0 ? (
              <>
                <AppText variant="caption" tabularNums>
                  {copy("my_weekly_report_plan_count", { done: current.completedTasks, total: current.plannedTasks })}
                </AppText>
                <ProgressLine
                  value={current.completedTasks}
                  max={current.plannedTasks}
                  label={copy("my_weekly_report_plan_title")}
                />
              </>
            ) : <AppText variant="caption" tone="secondary">{copy("my_weekly_report_plan_none")}</AppText>}
            {previous.plannedTasks > 0 ? (
              <AppText variant="caption" tone="secondary">
                {copy("my_weekly_report_plan_previous", { done: previous.completedTasks, total: previous.plannedTasks })}
              </AppText>
            ) : null}
          </PanelCard>
          <PanelCard style={{ gap: space.sm }}>
            <PanelCardTitle>{copy("weekly_report_subjects")}</PanelCardTitle>
            {classifiable.length === 0 ? <AppText variant="caption" tone="secondary">{copy("weekly_report_no_subjects")}</AppText> : (
              classifiable.map((subject) => {
                const label = subject.subjectRef ? (report.subjectNames[subject.subjectRef] ?? subject.subjectRef) : t("weekly_report_unclassified");
                return (
                  <View key={subject.subjectRef ?? "unclassified"} style={{ gap: space.xs }}>
                    <View style={[styles.row, { gap: space.sm }]}>
                      <AppText variant="caption" style={styles.flex}>{label}</AppText>
                      <AppText variant="caption" tabularNums>{duration(subject.currentFocusMinutes)}</AppText>
                    </View>
                    <ProgressLine label={label} value={subject.currentFocusMinutes} max={maxSubject} />
                  </View>
                );
              })
            )}
          </PanelCard>
        </>
      ) : (
        <PanelCard>
          <CompanionBubble mood="encouraging" text={copy("my_weekly_report_empty")} />
        </PanelCard>
      )}
      {mocks.currentAttemptCount > 0 || mocks.previousAttemptCount > 0 ? (
        <PanelCard style={{ gap: space.sm }}>
          <PanelCardTitle>{copy("my_weekly_report_mocks_title")}</PanelCardTitle>
          {currentNet !== null ? (
            <View style={[styles.row, { flexWrap: "wrap", gap: space.sm }]}>
              <AppText variant="sectionHeading" tabularNums>{netLabel(currentNet)}</AppText>
              <AppText variant="caption">{copy("my_weekly_report_mock_line", { count: mocks.currentAttemptCount })}</AppText>
              {delta ? (
                <AppText variant="caption" tabularNums tone={delta > 0 ? "success" : "secondary"}>
                  {copy("my_weekly_report_mock_delta", { delta: `${delta > 0 ? "+" : ""}${netLabel(delta)}` })}
                </AppText>
              ) : null}
            </View>
          ) : <AppText variant="caption" tone="secondary">{copy("my_weekly_report_mock_none")}</AppText>}
          <AppText variant="caption" tone="secondary">
            {previousNet === null
              ? copy("my_weekly_report_mock_previous_none")
              : copy("my_weekly_report_mock_previous", { count: mocks.previousAttemptCount, average: netLabel(previousNet) })}
            {" "}{copy("weekly_report_mock_caveat")}
          </AppText>
        </PanelCard>
      ) : null}
      <View style={{ gap: space.xs }}>
        <AppText variant="caption" tone="secondary">{copy("weekly_report_print_note")}</AppText>
        {limitations.map((limit) => (
          <AppText key={limit} variant="caption" tone="secondary">• {t(`weekly_report_limitation_${limit}`)}</AppText>
        ))}
        <MentorshipAction label={t("weekly_share_cta")} onPress={onShare} />
      </View>
    </>
  );
}

function CompareBar({
  label,
  now,
  before,
  max = Math.max(1, now, before),
  nowLabel = String(now),
  beforeLabel = String(before),
}: {
  label: string;
  now: number;
  before: number;
  max?: number;
  nowLabel?: string;
  beforeLabel?: string;
}) {
  const copy = useMentorshipParityTranslations();
  const { palette, radii, space } = useThemeTokens();
  return (
    <View
      accessible
      accessibilityLabel={copy("my_weekly_report_pair_aria", { label, current: nowLabel, previous: beforeLabel })}
      style={{ gap: space.xs, paddingVertical: space.xs }}
    >
      <AppText variant="cardTitle">{label}</AppText>
      <View style={[styles.row, { gap: space.sm }]}>
        <View style={[styles.flex, { gap: space.xs }]}>
          <View style={{ width: `${Math.max(0, Math.min(1, now / max)) * 100}%`, height: 10, borderRadius: radii.pill, backgroundColor: palette.coachAccent }} />
          <View style={{ width: `${Math.max(0, Math.min(1, before / max)) * 100}%`, height: 6, borderRadius: radii.pill, backgroundColor: palette.muted }} />
        </View>
        <View style={styles.values}>
          <AppText variant="caption" tabularNums>{nowLabel}</AppText>
          <AppText variant="micro" tone="secondary" tabularNums>{beforeLabel}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1, minWidth: 0 },
  values: { alignItems: "flex-end" },
});
