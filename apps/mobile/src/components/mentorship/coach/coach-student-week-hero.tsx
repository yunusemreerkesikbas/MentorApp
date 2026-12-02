import { CalendarAddIcon } from "@solar-icons/react-native/linear/calendar-add";
import { firstName, formatPlannedMinutes, formatWeekdayShort, todayInIstanbul } from "@mentor/core";
import type { MentorshipStudentReportDto } from "@mentor/types";
import { StyleSheet, View } from "react-native";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { CompanionBubble } from "../../panel/companion-bubble.js";
import { LedgeButton, PanelCard } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { MentorshipAction } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";
import { coachWeekFocus } from "./coach-week-focus.js";

export function CoachStudentWeekHero({
  report,
  onPlan,
  onNote,
}: {
  report: MentorshipStudentReportDto;
  onPlan: () => void;
  onNote: () => void;
}) {
  const copy = useMentorshipParityTranslations();
  const tPlan = useTranslations("plan");
  const { locale } = useLocale();
  const { palette, radii, space } = useThemeTokens();
  const today = todayInIstanbul();
  const focus = coachWeekFocus(today, report.dailyFocusMinutes28d);
  const max = Math.max(1, ...focus.map(({ minutes }) => minutes ?? 0));
  const minutes = focus.reduce((sum, day) => sum + (day.minutes ?? 0), 0);
  const duration = (value: number) => formatPlannedMinutes(value, {
    hour: tPlan("legend_hour_short"), minute: tPlan("legend_minute_short"),
  });
  const hasTrace = report.activity.lastActiveDate !== null || report.planTasks.length > 0 || report.mockTrend.length > 0 || report.moodTrend.length > 0;
  const name = firstName(report.studentDisplayName);
  const flag = report.riskFlags[0];
  const ownTasks = report.planTasks.filter((task) => task.assignedByCoach && focus.some((day) => day.date === task.taskDate));
  const line = !hasTrace
    ? copy("week_line_new", { name })
    : flag
      ? copy("week_line_flag", { hint: copy(`flag_${flag}_hint`), action: copy(`action_${flag}`) })
      : copy("week_line_calm", { name });

  return (
    <PanelCard style={{ gap: space.md }}>
      <CompanionBubble text={line} />
      <AppText accessibilityRole="header" variant="sectionHeading">
        {!hasTrace ? copy("week_title_new") : minutes > 0
          ? copy("week_title", { duration: duration(minutes) })
          : copy("week_title_none")}
      </AppText>
      <View style={styles.days}>
        {focus.map(({ date: iso, minutes: dayMinutes }) => {
          const weekday = formatWeekdayShort(iso, locale);
          const dateNumber = Number(iso.slice(-2));
          return (
            <View
              key={iso}
              accessible
              accessibilityLabel={`${weekday} ${dateNumber}${dayMinutes !== null ? ` · ${duration(dayMinutes)}` : ""}`}
              style={[styles.day, { borderRadius: radii.inner }, iso === today && { backgroundColor: palette.playSelected }]}
            >
              <View style={styles.chart} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <View style={{
                  width: "55%",
                  height: dayMinutes === null ? 0 : dayMinutes > 0 ? 5 + 59 * dayMinutes / max : 3,
                  borderRadius: radii.pill,
                  backgroundColor: dayMinutes ? palette.coachAccent : palette.playLine,
                }} />
              </View>
              <AppText variant="micro" tone="secondary" style={styles.center}>{weekday}</AppText>
              <AppText variant="caption" style={styles.center}>{dateNumber}</AppText>
            </View>
          );
        })}
      </View>
      <AppText variant="caption">
        {!hasTrace ? copy("week_tasks_new") : ownTasks.length > 0
          ? copy("week_tasks_mine", { done: ownTasks.filter((task) => task.status === "DONE").length, total: ownTasks.length })
          : copy("week_tasks_none")}
      </AppText>
      <LedgeButton accessibilityLabel={copy("report_plan_week")} onPress={onPlan}>
        {(ink) => <>
          <CalendarAddIcon size={20} color={ink} />
          <AppText variant="cardTitle" style={[styles.center, { color: ink }]}>{copy("report_plan_week")}</AppText>
        </>}
      </LedgeButton>
      <View style={styles.noteAction}>
        <MentorshipAction label={copy("week_leave_note")} onPress={onNote} />
      </View>
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: "row", gap: 3 },
  day: { flex: 1, minWidth: 0, alignItems: "center", gap: 2, paddingVertical: 4 },
  chart: { height: 64, alignSelf: "stretch", alignItems: "center", justifyContent: "flex-end", marginBottom: 6 },
  center: { textAlign: "center" },
  noteAction: { alignItems: "center" },
});
