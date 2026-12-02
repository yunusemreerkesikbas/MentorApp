import { FlagIcon } from "@solar-icons/react-native/linear/flag";
import { useRouter } from "expo-router";
import { dativeOf, firstName, todayInIstanbul } from "@mentor/core";
import type { MentorshipRosterRowDto } from "@mentor/types";
import { Pressable, StyleSheet, View } from "react-native";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { CompanionBubble } from "../../panel/companion-bubble.js";
import { LedgeButton, PanelCard } from "../../panel/primitives.js";
import { AppText, Chip } from "../../ui/index.js";
import { CoachAvatar } from "../coach-identity-badges.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

const ROUND_WINDOW = 4;

export function CoachRoundCard({
  activeRows,
  onAllStudents,
  invitation,
}: {
  activeRows: MentorshipRosterRowDto[];
  onAllStudents: () => void;
  invitation: React.ReactNode;
}) {
  const { palette, space, touchTargets } = useThemeTokens();
  const router = useRouter();
  const copy = useMentorshipParityTranslations();
  const active = activeRows.filter((row) => row.metrics !== null);
  const waiting = active.filter((row) => row.needsAttention);
  const next = waiting[0];
  const today = todayInIstanbul();
  const seen = active.filter((row) => !row.needsAttention && row.attendedAt !== null &&
    todayInIstanbul(new Date(row.attendedAt)) === today);
  const state = !active.length ? "empty" : next ? "waiting" : seen.length ? "complete" : "calm";
  const nextName = next ? firstName(next.studentDisplayName) : "";
  const flag = next?.riskFlags[0];
  const line = next
    ? (flag
      ? copy("round_line_next", { name: nextName, hint: copy(`flag_${flag}_hint`), action: copy(`action_${flag}`) })
      : copy("round_line_next_plain", { name: nextName }))
    : copy(state === "empty" ? "round_line_empty" : state === "complete" ? "round_line_complete" : "round_line_calm");
  const title = next
    ? copy(waiting.length === 1 ? "round_waiting_one" : "round_waiting", { count: waiting.length })
    : copy(state === "empty" ? "round_title_empty" : state === "complete" ? "round_title_complete" : "round_title_calm");
  const visible = next ? [...seen.slice(-1), ...waiting].slice(0, ROUND_WINDOW) : seen.slice(-ROUND_WINDOW);
  const openStudent = (studentId: string) =>
    router.push({ pathname: "/(app)/coach-student", params: { studentId, round: "1" } });

  return (
    <PanelCard style={{ gap: space.md }}>
      <CompanionBubble text={line} mood={state === "complete" ? "happy" : "default"} />
      <AppText accessibilityRole="header" variant="sectionHeading">{title}</AppText>
      {next ? <Chip label={copy("round_node_next")} tone="coach" /> : null}
      {visible.length > 0 ? (
        <View style={styles.path}>
          <View style={[styles.pathLine, { backgroundColor: palette.playLine }]} />
          {visible.map((row) => {
            const name = firstName(row.studentDisplayName);
            const selected = row.studentId === next?.studentId;
            return (
              <Pressable
                key={row.studentId}
                accessibilityRole="button"
                accessibilityLabel={copy("round_open_student", { name: row.studentDisplayName })}
                onPress={() => openStudent(row.studentId)}
                style={[styles.node, { minWidth: touchTargets.min, minHeight: touchTargets.min, backgroundColor: palette.surface }]}
              >
                <CoachAvatar name={row.studentDisplayName} size={selected ? 50 : 42} muted={!selected} />
                <AppText variant="caption" style={styles.center}>{name}</AppText>
                {!row.needsAttention ? <AppText variant="micro" tone="coach" style={styles.center}>✓</AppText> : null}
              </Pressable>
            );
          })}
          <View style={[styles.node, { minWidth: touchTargets.min + space.sm, backgroundColor: palette.surface }]}>
            <View style={[styles.finish, { borderColor: palette.playLine }]}>
              <FlagIcon size={18} color={palette.secondary} />
            </View>
            <AppText variant="micro" tone="secondary" style={styles.center}>{copy("round_node_end")}</AppText>
          </View>
        </View>
      ) : null}
      {next ? (
        <LedgeButton accessibilityLabel={copy("round_cta", { dative: dativeOf(nextName) })} onPress={() => openStudent(next.studentId)}>
          {(ink) => <AppText variant="cardTitle" style={[styles.center, { color: ink }]}>{copy("round_cta", { dative: dativeOf(nextName) })}</AppText>}
        </LedgeButton>
      ) : state !== "empty" ? (
        <LedgeButton variant="outline" accessibilityLabel={copy("round_open_plan")} onPress={() => router.push("/(app)/(tabs)/plan")}>
          {(ink) => <AppText variant="cardTitle" style={[styles.center, { color: ink }]}>{copy("round_open_plan")}</AppText>}
        </LedgeButton>
      ) : invitation}
      {state === "waiting" || state === "complete" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy("round_all_students")}
          onPress={onAllStudents}
          style={({ pressed }) => [styles.centeredAction, { minHeight: touchTargets.min, opacity: pressed ? 0.7 : 1 }]}
        >
          <AppText variant="caption" style={{ color: palette.playSelectedInk, fontWeight: "800", textAlign: "center" }}>
            {copy("round_all_students")}
          </AppText>
        </Pressable>
      ) : null}
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  path: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  pathLine: { position: "absolute", left: 22, right: 22, top: 24, height: 2 },
  node: { flex: 1, minWidth: 0, paddingTop: 4, alignItems: "center", gap: 4 },
  center: { textAlign: "center" },
  centeredAction: { alignItems: "center", justifyContent: "center" },
  finish: {
    width: 42, height: 42, borderRadius: 21, borderWidth: 1,
    borderStyle: "dashed", alignItems: "center", justifyContent: "center",
  },
});
