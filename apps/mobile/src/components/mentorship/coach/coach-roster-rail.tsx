import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { HourglassIcon } from "@solar-icons/react-native/linear/hourglass";
import { StyleSheet, View } from "react-native";
import { fetchExamCalendarByType } from "../../../lib/content-api.js";
import { listForumZones } from "../../../lib/forum-api.js";
import { STUDENT_CORE_ONLY } from "../../../lib/release-scope.js";
import { useAuth } from "../../../providers/auth-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { MentorshipAction } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

export function CoachRosterRail() {
  const { user } = useAuth();
  const router = useRouter();
  const copy = useMentorshipParityTranslations();
  const { palette, space } = useThemeTokens();
  const examType = user?.examType;
  const calendarQuery = useQuery({
    queryKey: ["exam-calendar", examType],
    queryFn: () => fetchExamCalendarByType(examType!),
    enabled: Boolean(examType),
  });
  const zones = useQuery({
    queryKey: ["forum", "zones"],
    queryFn: listForumZones,
    enabled: !STUDENT_CORE_ONLY,
  });
  const calendar = calendarQuery.data;

  return (
    <>
      {!examType || !calendarQuery.isPending ? (
        <PanelCard style={[styles.countdown, { gap: space.md }]}>
          {calendar?.daysRemaining != null ? (
            <>
              <HourglassIcon size={32} color={palette.main} />
              <View style={styles.countdownText}>
                <AppText variant="caption" tone="secondary">{copy("countdown_title")}</AppText>
                <AppText variant="sectionHeading" tabularNums>
                  {calendar.daysRemaining === 0 ? copy("countdown_today") : `${calendar.daysRemaining} ${copy("countdown_day_unit")}`}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {calendar.exam.name}{calendar.examDateLabel ? ` · ${calendar.examDateLabel}` : ""}
                </AppText>
              </View>
            </>
          ) : (
            <AppText variant="body" tone="secondary">{copy(examType ? "countdown_no_calendar" : "countdown_no_exam_type")}</AppText>
          )}
        </PanelCard>
      ) : null}
      {zones.isSuccess ? (
        <PanelCard style={{ gap: space.sm }}>
          <PanelCardTitle>{copy("coach_community_title")}</PanelCardTitle>
          <AppText variant="body" tone="secondary">{copy("coach_community_body")}</AppText>
          <MentorshipAction label={copy("coach_community_link")} onPress={() => router.push("/(app)/(tabs)/community")} />
        </PanelCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  countdown: { flexDirection: "row", alignItems: "center" },
  countdownText: { flex: 1, minWidth: 0 },
});
