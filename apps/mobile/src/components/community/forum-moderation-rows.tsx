import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReportView, ZoneMemberView } from "@mentor/types";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { Pill } from "./pill.js";
import { useShortTime } from "./use-short-time.js";

export type ModerationAction =
  | { kind: "approve" | "reject" | "remove"; member: ZoneMemberView }
  | { kind: "hide" | "dismiss" | "restore"; report: ReportView };

const roleLabel = { OWNER: "role_owner", MODERATOR: "role_moderator", MEMBER: "role_member" } as const;
const reasonLabel = {
  SPAM: "report_spam",
  HARASSMENT: "report_harassment",
  OFF_TOPIC: "report_off_topic",
  OTHER: "report_other",
} as const;

type ActionProps = { busy: boolean; onAction: (action: ModerationAction) => void };

/** Someone asking to join, or a member; the name opens who they are. */
export const ForumMemberRow = memo(function ForumMemberRow({ member, busy, onAction, onOpen }: ActionProps & {
  member: ZoneMemberView;
  onOpen: (username: string) => void;
}) {
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const shortTime = useShortTime();
  const { palette } = useThemeTokens();
  const pending = member.status === "PENDING";
  const { username } = member;
  const name = member.displayName || t("unknown_author");
  const handle = username ? `@${username}` : null;
  // A long username is the part that gets cut, never the role.
  const detail = (pending ? [handle, shortTime(member.createdAt)] : [t(roleLabel[member.role]), handle]).filter(Boolean).join(" · ");

  return (
    <View style={[styles.row, { borderBottomColor: palette.border }]}>
      <View style={styles.line}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy("open_member", { name })} disabled={!username}
          onPress={() => username && onOpen(username)} style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
          <CommunityAvatar name={name} avatarUrl={member.avatarUrl} size={40} />
          <View style={styles.text}>
            <AppText numberOfLines={1} style={styles.name}>{name}</AppText>
            <AppText numberOfLines={1} tone="muted" style={styles.meta}>{detail}</AppText>
          </View>
        </Pressable>
        {!pending && member.role !== "OWNER" ? (
          <Pill label={t("remove")} disabled={busy} onPress={() => onAction({ kind: "remove", member })} />
        ) : null}
      </View>
      {pending ? (
        <View style={[styles.actions, styles.beside]}>
          <Pill strong label={t("approve")} disabled={busy} onPress={() => onAction({ kind: "approve", member })} />
          <Pill label={t("reject")} disabled={busy} onPress={() => onAction({ kind: "reject", member })} />
        </View>
      ) : null}
    </View>
  );
});

/** A report: why, what was written, and the decision. */
export const ForumReportRow = memo(function ForumReportRow({ report, busy, onAction }: ActionProps & { report: ReportView }) {
  const t = useTranslations("community");
  const shortTime = useShortTime();
  const { palette } = useThemeTokens();
  return (
    <View style={[styles.row, { borderBottomColor: palette.border }]}>
      <AppText style={styles.name}>{t(reasonLabel[report.reason])}</AppText>
      <AppText tone="muted" style={styles.meta}>
        {`${t(report.targetType === "THREAD" ? "target_thread" : "target_post")} · ${shortTime(report.createdAt)}`}
      </AppText>
      {report.excerpt ? <AppText style={styles.excerpt}>{report.excerpt}</AppText> : null}
      {report.note ? <AppText tone="secondary" style={styles.note}>{t("report_note", { note: report.note })}</AppText> : null}
      <View style={styles.actions}>
        {report.status === "OPEN" ? (
          <>
            <Pill label={t("hide")} disabled={busy} onPress={() => onAction({ kind: "hide", report })} />
            <Pill label={t("dismiss")} disabled={busy} onPress={() => onAction({ kind: "dismiss", report })} />
          </>
        ) : <Pill label={t("restore")} disabled={busy} onPress={() => onAction({ kind: "restore", report })} />}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  person: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 },
  pressed: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  excerpt: { fontSize: 15, lineHeight: 21, fontWeight: "500", marginTop: 6 },
  note: { fontSize: 13.5, lineHeight: 19, fontWeight: "600", marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 8, marginTop: 2 },
  beside: { marginLeft: 52 },
});
