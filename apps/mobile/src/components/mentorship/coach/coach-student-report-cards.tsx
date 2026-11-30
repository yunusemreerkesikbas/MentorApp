import { StyleSheet, View } from "react-native";
import { formatNet } from "@mentor/core";
import type { MentorshipStudentReportDto } from "@mentor/types";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText, Chip } from "../../ui/index.js";

export function CoachStudentReportCards({ report }: { report: MentorshipStudentReportDto }) {
  const t = useTranslations("students");
  const { locale } = useLocale();
  const { palette, radii, space } = useThemeTokens();
  const max28 = Math.max(15, ...report.dailyFocusMinutes28d);

  return (
    <>
      <PanelCard style={{ gap: space.sm }}>
        <PanelCardTitle>{t("report_activity_title")}</PanelCardTitle>
        <View style={styles.statGrid}>
          <StatTile
            label={t("report_7d_focus")}
            value={`${report.activity.focusMinutes7d} dk`}
          />
          <StatTile
            label={t("report_7d_sessions")}
            value={`${report.activity.sessions7d}`}
          />
          <StatTile
            label={t("report_streak_title")}
            value={`${report.activity.currentStreak} / ${report.activity.longestStreak}`}
          />
          <StatTile
            label={t("report_28d_focus")}
            value={`${report.activity.focusMinutes28d} dk`}
          />
        </View>
        <View style={styles.barRow}>
          {report.dailyFocusMinutes28d.map((mins, idx) => (
            <View
              key={idx}
              style={[
                styles.bar,
                {
                  height: mins > 0 ? Math.max(5, Math.round((mins / max28) * 32)) : 3,
                  backgroundColor: mins > 0 ? palette.coachAccent : palette.playTrack,
                  borderRadius: radii.pill,
                },
              ]}
            />
          ))}
        </View>
        <AppText variant="micro" tone="secondary">
          {t("report_28d_caption", { days: report.activity.activeDays28d })}
        </AppText>
      </PanelCard>

      <PanelCard style={{ gap: space.sm }}>
        <PanelCardTitle>{t("report_mocks_title")}</PanelCardTitle>
        {report.mockTrend.length === 0 ? (
          <AppText variant="caption" tone="secondary">
            {t("report_mocks_empty")}
          </AppText>
        ) : (
          <View style={{ gap: 6 }}>
            {report.mockTrend.slice(0, 5).map((mock, idx) => (
              <View key={idx} style={styles.lineBetween}>
                <AppText variant="caption" tone="secondary" style={{ flex: 1 }}>
                  {mock.examName ?? "-"} · {formatDisplayDate(mock.takenAt, locale)}
                </AppText>
                <AppText variant="cardTitle" tabularNums>
                  {formatNet(mock.totalNet, locale)}
                </AppText>
              </View>
            ))}
            {report.latestMockSubjects.length > 0 ? (
              <View style={{ gap: 4, paddingTop: 6 }}>
                <AppText variant="caption" tone="coach">
                  {t("report_latest_mock_subjects")}
                </AppText>
                {report.latestMockSubjects.map((sub) => (
                  <View key={sub.subjectRef} style={styles.lineBetween}>
                    <AppText variant="caption" style={{ flex: 1 }}>
                      {sub.subjectName}
                    </AppText>
                    <AppText variant="caption" tone="secondary" tabularNums>
                      {sub.correct}D / {sub.wrong}Y · {formatNet(sub.net, locale)} net
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </PanelCard>

      <PanelCard style={{ gap: space.sm }}>
        <PanelCardTitle>{t("report_plan_title")}</PanelCardTitle>
        <AppText variant="caption" tone="secondary" tabularNums>
          {report.planCompletionRate7d !== null
            ? t("plan_completion_7d", {
                percent: Math.round(report.planCompletionRate7d * 100),
              })
            : t("report_plan_empty")}
        </AppText>
        {report.planTasks.slice(0, 12).map((task, idx) => (
          <View key={idx} style={[styles.taskRow, { borderTopColor: palette.playLine }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="cardTitle">{task.title}</AppText>
              <AppText variant="micro" tone="secondary">
                {task.taskDate}
                {task.subject ? ` · ${task.subject}` : ""}
              </AppText>
              {task.coachNote ? (
                <AppText variant="micro" tone="coach">
                  {task.coachNote}
                </AppText>
              ) : null}
            </View>
            <Chip
              label={task.status === "DONE" ? t("task_done_badge") : t("task_pending_badge")}
              tone={task.status === "DONE" ? "success" : task.assignedByCoach ? "coach" : "default"}
            />
          </View>
        ))}
        {report.droppedAssignments.length > 0 ? (
          <View style={{ gap: 4, paddingTop: 6 }}>
            <AppText variant="caption" tone="warning">
              {t("report_dropped_title")}
            </AppText>
            {report.droppedAssignments.map((drop, idx) => (
              <AppText key={idx} variant="micro" tone="secondary">
                • {drop.taskDate}: {drop.title}
              </AppText>
            ))}
          </View>
        ) : null}
      </PanelCard>

      <PanelCard style={{ gap: space.xs }}>
        <PanelCardTitle>{t("report_mood_title")}</PanelCardTitle>
        {report.moodTrend.length === 0 ? (
          <AppText variant="caption" tone="secondary">
            {t("report_mood_empty")}
          </AppText>
        ) : (
          <View style={styles.chipWrap}>
            {report.moodTrend.slice(-7).map((entry) => (
              <Chip
                key={entry.date}
                label={`${entry.date.slice(5)}: ${entry.level}/5`}
              />
            ))}
          </View>
        )}
      </PanelCard>
    </>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  const { palette, radii } = useThemeTokens();
  return (
    <View
      style={[
        styles.statTile,
        { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner },
      ]}
    >
      <AppText variant="micro" tone="secondary">
        {label}
      </AppText>
      <AppText variant="cardTitle" tabularNums>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statTile: {
    flexBasis: "47%",
    flexGrow: 1,
    padding: 10,
    gap: 2,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 36,
    marginTop: 4,
  },
  bar: { flex: 1, minWidth: 2 },
  lineBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
