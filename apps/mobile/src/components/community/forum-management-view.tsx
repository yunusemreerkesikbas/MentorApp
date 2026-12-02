import { useCallback, useRef, useState, type ReactNode } from "react";
import { SectionList } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { ReportView, ZoneMemberView, ZoneView } from "@mentor/types";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listZoneMembers,
  listZoneReports,
  removeZoneMember,
  resolveZoneReport,
  restoreForumContent,
  reviewZoneMember,
} from "../../lib/forum-moderation-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Button, ConfirmDialog, Skeleton, SlidingTabs, StateView } from "../ui/index.js";
import { ForumMemberRow, ForumReportRow, type ModerationAction } from "./forum-moderation-rows.js";

type ModerationRow = ZoneMemberView | ReportView;
type ModerationSection = { key: string; header: ReactNode; footer?: ReactNode };

function reportTarget(report: ReportView): string {
  return `${report.targetType}:${report.targetId}`;
}

export function ForumManagementView({ zone }: { zone: ZoneView }) {
  const t = useTranslations("community");
  const tCommon = useTranslations("common");
  const { space } = useThemeTokens();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [memberStatus, setMemberStatus] = useState<"PENDING" | "ACTIVE">("PENDING");
  const [reportStatus, setReportStatus] = useState<"OPEN" | "RESOLVED">("OPEN");
  const [busy, setBusy] = useState<ModerationAction | null>(null);
  const [confirm, setConfirm] = useState<ModerationAction | null>(null);
  const [restored, setRestored] = useState<ReadonlySet<string>>(() => new Set());
  const writeInFlight = useRef(false);
  const members = useQuery({
    queryKey: ["forum", "moderation", zone.id, "members", memberStatus],
    queryFn: () => listZoneMembers(zone.id, memberStatus),
  });
  const reports = useInfiniteQuery({
    queryKey: ["forum", "moderation", zone.id, "reports", reportStatus],
    queryFn: ({ pageParam }) => listZoneReports(zone.id, reportStatus, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) => page * pageSize < total ? page + 1 : undefined,
  });

  const runAction = useCallback(async (action: ModerationAction) => {
    if (writeInFlight.current) return;
    writeInFlight.current = true;
    setBusy(action);
    try {
      if ("member" in action) {
        if (action.kind === "remove") await removeZoneMember(zone.id, action.member.userId);
        else await reviewZoneMember(zone.id, action.member.userId, action.kind === "approve");
      } else if (action.kind === "restore") {
        await restoreForumContent(action.report);
        // shortcut: the report queue retains resolved history, use server target visibility when exposed.
        setRestored((current) => new Set(current).add(reportTarget(action.report)));
      } else {
        await resolveZoneReport(action.report.id, action.kind === "hide" ? "HIDE" : "DISMISS");
        if (action.kind === "hide") {
          setRestored((current) => {
            const next = new Set(current);
            next.delete(reportTarget(action.report));
            return next;
          });
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (error) {
      toast.show(error instanceof ApiClientError ? error.message : t("action_failed"));
    } finally {
      writeInFlight.current = false;
      setBusy(null);
    }
  }, [queryClient, t, toast, zone.id]);

  const onAction = useCallback((action: ModerationAction) => {
    if (writeInFlight.current) return;
    if (action.kind === "remove" || action.kind === "hide") setConfirm(action);
    else void runAction(action);
  }, [runAction]);

  const renderRow = useCallback(({ item }: { item: ModerationRow }) =>
    "userId" in item
      ? <ForumMemberRow member={item} busy={busy} onAction={onAction} />
      : <ForumReportRow report={item} busy={busy} onAction={onAction} />,
  [busy, onAction]);

  const memberRows = members.isError ? [] : members.data ?? [];
  const reportsError = reports.isError && !reports.isFetchNextPageError;
  const reportRows = reportsError ? [] : reports.data?.pages.flatMap(({ items }) =>
    items.filter((report) => report.status !== "RESOLVED" || !restored.has(reportTarget(report))),
  ) ?? [];
  const confirmMember = confirm && "member" in confirm ? confirm.member : null;

  function loadError(error: unknown, retry: () => void) {
    return (
      <StateView
        tone="error"
        title={t("error_title")}
        body={error instanceof ApiClientError ? error.message : t("manage_load_error")}
        actionLabel={t("retry")}
        onAction={retry}
      />
    );
  }

  return (
    <>
      <SectionList<ModerationRow, ModerationSection>
        contentContainerStyle={{ padding: space.md, gap: space.sm }}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={<AppText variant="title" accessibilityRole="header">{zone.title}</AppText>}
        sections={[
          {
            key: "members",
            data: memberRows,
            header: (
              <PanelCard style={{ gap: space.sm }}>
                <AppText variant="cardTitle" accessibilityRole="header">{t("active_tab")}</AppText>
                <SlidingTabs
                  variant="underline"
                  accessibilityLabel={t("members_tab_label")}
                  value={memberStatus}
                  onChange={setMemberStatus}
                  items={[
                    { id: "PENDING", label: t("pending_tab") },
                    { id: "ACTIVE", label: t("active_tab") },
                  ]}
                />
                {members.isPending ? <Skeleton height={48} /> : members.isError
                  ? loadError(members.error, () => void members.refetch())
                  : memberRows.length === 0
                    ? <AppText tone="secondary">{t(memberStatus === "PENDING" ? "no_pending" : "no_active_members")}</AppText>
                    : null}
              </PanelCard>
            ),
          },
          {
            key: "reports",
            data: reportRows,
            header: (
              <PanelCard style={{ gap: space.sm }}>
                <AppText variant="cardTitle" accessibilityRole="header">{t("queue_title")}</AppText>
                <SlidingTabs
                  variant="underline"
                  accessibilityLabel={t("reports_tab_label")}
                  value={reportStatus}
                  onChange={setReportStatus}
                  items={[
                    { id: "OPEN", label: t("queue_open") },
                    { id: "RESOLVED", label: t("queue_resolved") },
                  ]}
                />
                {reports.isPending ? <Skeleton height={48} /> : reportsError
                  ? loadError(reports.error, () => void reports.refetch())
                  : reportRows.length === 0 && !reports.hasNextPage
                    ? <AppText tone="secondary">{t(reportStatus === "OPEN" ? "no_reports" : "no_hidden_reports")}</AppText>
                    : null}
              </PanelCard>
            ),
            footer: !reportsError && reports.hasNextPage ? (
              <Button
                label={t(reports.isFetchNextPageError ? "retry" : "load_more")}
                variant="secondary"
                disabled={Boolean(busy)}
                loading={reports.isFetchingNextPage}
                onPress={() => void reports.fetchNextPage()}
              />
            ) : null,
          },
        ]}
        keyExtractor={(item) => "userId" in item ? item.userId : item.id}
        renderItem={renderRow}
        renderSectionHeader={({ section }) => section.header}
        renderSectionFooter={({ section }) => section.footer ?? null}
      />
      <ConfirmDialog
        visible={confirm !== null}
        title={t(confirmMember ? "remove_confirm_title" : "hide_confirm_title")}
        message={confirmMember
          ? t("remove_confirm", { name: confirmMember.displayName || t("unknown_author") })
          : t("hide_confirm")}
        confirmLabel={t(confirmMember ? "remove" : "hide")}
        cancelLabel={tCommon("cancel")}
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) void runAction(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
