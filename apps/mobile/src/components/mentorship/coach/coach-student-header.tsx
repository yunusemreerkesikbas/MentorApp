import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { useRouter } from "expo-router";
import { firstName, todayInIstanbul } from "@mentor/core";
import type { MentorshipRosterRowDto, MentorshipStudentReportDto } from "@mentor/types";
import { Pressable, StyleSheet, View } from "react-native";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { ProfileAvatar } from "../../settings/profile-avatar.js";
import { AppText, Chip } from "../../ui/index.js";
import { MentorshipAction, MentorshipActions } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

export function CoachStudentHeader({
  report,
  inRound,
  nextStudent,
  marking,
  onAttention,
  onMenu,
}: {
  report: MentorshipStudentReportDto;
  inRound: boolean;
  nextStudent?: MentorshipRosterRowDto;
  marking: boolean;
  onAttention: () => void;
  onMenu: () => void;
}) {
  const t = useTranslations("students");
  const copy = useMentorshipParityTranslations();
  const { locale } = useLocale();
  const router = useRouter();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const attended = !report.needsAttention && report.attendedAt !== null;
  const seenToday = attended && todayInIstanbul(new Date(report.attendedAt!)) === todayInIstanbul();
  const meta = [
    report.studentExamType,
    report.acceptedAt ? t("my_coach_since", { date: formatDisplayDate(report.acceptedAt, locale) }) : null,
  ].filter(Boolean).join(" · ");

  return (
    <View style={{ gap: space.sm }}>
      <View style={[styles.identity, { gap: space.md }]}>
        <ProfileAvatar size={48} />
        <View style={styles.identityText}>
          <AppText accessibilityRole="header" variant="title">{report.studentDisplayName}</AppText>
          {meta ? <AppText variant="caption" tone="secondary">{meta}</AppText> : null}
          <View style={styles.flags}>
            {report.riskFlags.map((flag) => <Chip key={flag} label={copy(`flag_${flag}`)} />)}
            {seenToday ? <AppText variant="caption" tone="coach">✓ {copy("row_seen_today")}</AppText> : null}
          </View>
        </View>
      </View>
      <MentorshipActions>
        {report.riskFlags.length > 0 || attended ? (
          <MentorshipAction
            label={attended ? t("unmark_attended_cta") : t("mark_attended_cta")}
            busy={marking}
            onPress={onAttention}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy("more_actions")}
          onPress={onMenu}
          style={({ pressed }) => [
            styles.menu,
            {
              minHeight: touchTargets.min, minWidth: touchTargets.min, borderRadius: radii.pill,
              borderColor: palette.playLine, backgroundColor: pressed ? palette.surfaceHover : palette.surface,
            },
          ]}
        >
          <MenuDotsIcon size={20} color={palette.main} />
        </Pressable>
        {inRound ? (
          <MentorshipAction
            label={nextStudent ? `${copy("round_node_next")} · ${firstName(nextStudent.studentDisplayName)}` : copy("round_node_end_open")}
            onPress={() => {
              if (nextStudent) {
                router.push({ pathname: "/(app)/coach-student", params: { studentId: nextStudent.studentId, round: "1" } });
              } else {
                router.navigate("/(app)/(tabs)/students");
              }
            }}
          />
        ) : null}
      </MentorshipActions>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center" },
  identityText: { flex: 1, minWidth: 0, gap: 4 },
  flags: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
  menu: { justifyContent: "center", alignItems: "center", borderWidth: 1 },
});
