import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { ReportView, ZoneMemberView } from "@mentor/types";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Button } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";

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

type ActionProps = {
  busy: ModerationAction | null;
  onAction: (action: ModerationAction) => void;
};

function useModerationDate() {
  const { locale } = useLocale();
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
}

export const ForumMemberRow = memo(function ForumMemberRow({
  member,
  busy,
  onAction,
}: ActionProps & { member: ZoneMemberView }) {
  const t = useTranslations("community");
  const { space } = useThemeTokens();
  const date = useModerationDate();
  const pending = member.status === "PENDING";
  const busyKind = busy && "member" in busy && busy.member.userId === member.userId ? busy.kind : null;
  const name = member.displayName || t("unknown_author");
  const detail = pending ? date.format(new Date(member.createdAt)) : t(roleLabel[member.role]);

  return (
    <PanelCard style={{ gap: space.sm }}>
      <View style={[styles.person, { gap: space.sm }]}>
        <CommunityAvatar name={name} avatarUrl={member.avatarUrl} />
        <View style={styles.grow}>
          <AppText variant="cardTitle">{name}</AppText>
          <AppText variant="caption" tone="secondary">
            {member.username ? `@${member.username} · ${detail}` : detail}
          </AppText>
        </View>
      </View>
      {pending ? (
        <View style={[styles.actions, { gap: space.sm }]}>
          <Button
            label={t("reject")}
            variant="secondary"
            style={styles.grow}
            disabled={Boolean(busy)}
            loading={busyKind === "reject"}
            onPress={() => onAction({ kind: "reject", member })}
          />
          <Button
            label={t("approve")}
            style={styles.grow}
            disabled={Boolean(busy)}
            loading={busyKind === "approve"}
            onPress={() => onAction({ kind: "approve", member })}
          />
        </View>
      ) : member.role !== "OWNER" ? (
        <Button
          label={t("remove")}
          variant="secondary"
          style={styles.singleAction}
          disabled={Boolean(busy)}
          loading={busyKind === "remove"}
          onPress={() => onAction({ kind: "remove", member })}
        />
      ) : null}
    </PanelCard>
  );
});

export const ForumReportRow = memo(function ForumReportRow({
  report,
  busy,
  onAction,
}: ActionProps & { report: ReportView }) {
  const t = useTranslations("community");
  const { palette, radii, space } = useThemeTokens();
  const date = useModerationDate();
  const busyKind = busy && "report" in busy && busy.report.id === report.id ? busy.kind : null;
  return (
    <PanelCard style={{ gap: space.sm }}>
      <AppText variant="cardTitle">
        {t(report.targetType === "THREAD" ? "target_thread" : "target_post")} · {t(reasonLabel[report.reason])}
      </AppText>
      {report.excerpt ? (
        <View style={{ backgroundColor: palette.surfaceAlt, borderRadius: radii.inner, padding: space.sm }}>
          <AppText variant="body">{report.excerpt}</AppText>
        </View>
      ) : null}
      <AppText variant="caption" tone="secondary">{date.format(new Date(report.createdAt))}</AppText>
      {report.note ? (
        <AppText variant="caption" tone="secondary">{t("report_note", { note: report.note })}</AppText>
      ) : null}
      {report.status === "OPEN" ? (
        <View style={[styles.actions, { gap: space.sm }]}>
          <Button
            label={t("dismiss")}
            variant="secondary"
            style={styles.grow}
            disabled={Boolean(busy)}
            loading={busyKind === "dismiss"}
            onPress={() => onAction({ kind: "dismiss", report })}
          />
          <Button
            label={t("hide")}
            variant="secondary"
            style={styles.grow}
            disabled={Boolean(busy)}
            loading={busyKind === "hide"}
            onPress={() => onAction({ kind: "hide", report })}
          />
        </View>
      ) : (
        <Button
          label={t("restore")}
          variant="secondary"
          style={styles.singleAction}
          disabled={Boolean(busy)}
          loading={busyKind === "restore"}
          onPress={() => onAction({ kind: "restore", report })}
        />
      )}
    </PanelCard>
  );
});

const styles = StyleSheet.create({
  person: { flexDirection: "row", alignItems: "center" },
  actions: { flexDirection: "row" },
  grow: { flex: 1 },
  singleAction: { alignSelf: "flex-end" },
});
