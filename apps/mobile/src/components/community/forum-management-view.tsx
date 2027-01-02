import { useCallback, useRef, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { ReportStatus, ReportView, ZoneMemberView, ZoneView } from "@mentor/types";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { AppText, Button, ConfirmDialog, SlidingTabs, StateView } from "../ui/index.js";
import { CommunityEmpty } from "./community-empty.js";
import { ForumMemberRow, ForumReportRow, type ModerationAction } from "./forum-moderation-rows.js";
import { PostRowSkeleton } from "./post-row.js";
import { useCommunityNav } from "./use-community-nav.js";

type Queue = "pending" | "reports" | "members" | "hidden";
const EMPTY = { pending: "no_pending", reports: "no_reports", members: "no_active_members", hidden: "no_hidden_reports" } as const;

function reportTarget(report: ReportView): string {
  return `${report.targetType}:${report.targetId}`;
}

/** One list at a time: what waits for an answer first (with how many), then the members and what was hidden. */
export function ForumManagementView({ zone, reportsFirst }: { zone: ZoneView; reportsFirst: boolean }) {
  const t = useTranslations("community");
  const tCommon = useTranslations("common");
  const insets = useSafeAreaInsets();
  const { space } = useThemeTokens();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { openMember } = useCommunityNav();
  const [queue, setQueue] = useState<Queue>(reportsFirst ? "reports" : "pending");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ModerationAction | null>(null);
  const [restored, setRestored] = useState<ReadonlySet<string>>(() => new Set());
  const writeInFlight = useRef(false);
  // The two waiting lists always load, so their tabs can say how much waits.
  const pending = useQuery({
    queryKey: ["forum", "moderation", zone.id, "members", "PENDING"],
    queryFn: () => listZoneMembers(zone.id, "PENDING"),
  });
  const members = useQuery({
    queryKey: ["forum", "moderation", zone.id, "members", "ACTIVE"],
    queryFn: () => listZoneMembers(zone.id, "ACTIVE"),
    enabled: queue === "members",
  });
  const reports = useZoneReports(zone.id, "OPEN", true);
  const hidden = useZoneReports(zone.id, "RESOLVED", queue === "hidden");

  const runAction = useCallback(async (action: ModerationAction) => {
    if (writeInFlight.current) return;
    writeInFlight.current = true;
    setBusy(true);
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
      setBusy(false);
    }
  }, [queryClient, t, toast, zone.id]);

  const onAction = useCallback((action: ModerationAction) => {
    if (writeInFlight.current) return;
    if (action.kind === "remove" || action.kind === "hide") setConfirm(action);
    else void runAction(action);
  }, [runAction]);

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["forum", "moderation", zone.id] });
    } finally {
      setRefreshing(false);
    }
  }

  const reportList = queue === "reports" ? reports : queue === "hidden" ? hidden : null;
  const list = reportList ?? (queue === "members" ? members : pending);
  const rows: (ZoneMemberView | ReportView)[] = reportList
    ? reportList.data?.pages.flatMap((page) => page.items).filter((report) => queue === "reports" || !restored.has(reportTarget(report))) ?? []
    : (queue === "members" ? members.data : pending.data) ?? [];
  const confirmMember = confirm && "member" in confirm ? confirm.member : null;
  const withCount = (label: string, count = 0) => (count > 0 ? `${label} (${count})` : label);

  return (
    <>
      <AppText tone="secondary" numberOfLines={1} style={styles.room}>{zone.title}</AppText>
      <SlidingTabs variant="underline" accessibilityLabel={t("manage_title")} value={queue} onChange={setQueue} inset={16}
        items={[
          { id: "pending", label: withCount(t("pending_tab"), pending.data?.length) },
          { id: "reports", label: withCount(t("queue_title"), reports.data?.pages[0]?.total) },
          { id: "members", label: t("active_tab") },
          { id: "hidden", label: t("queue_resolved") },
        ]} />
      <FlatList
        key={queue}
        style={styles.list}
        data={rows}
        keyExtractor={(row) => ("userId" in row ? row.userId : row.id)}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (reportList?.hasNextPage && !reportList.isFetching && !reportList.isError) void reportList.fetchNextPage();
        }}
        ListEmptyComponent={list.isPending || (reportList?.hasNextPage && !reportList.isError) ? <PostRowSkeleton /> : list.isError ? (
          <View style={{ padding: space.lg }}>
            <StateView tone="error" title={t("error_title")}
              body={list.error instanceof ApiClientError ? list.error.message : t("manage_load_error")}
              actionLabel={t("retry")} onAction={() => void list.refetch()} />
          </View>
        ) : <CommunityEmpty puhu={false} text={t(EMPTY[queue])} />}
        renderItem={({ item }) => ("userId" in item
          ? <ForumMemberRow member={item} busy={busy} onAction={onAction} onOpen={openMember} />
          : <ForumReportRow report={item} busy={busy} onAction={onAction} />)}
        ListFooterComponent={reportList?.isFetchingNextPage ? <PostRowSkeleton rows={1} />
          : reportList?.hasNextPage && reportList.isError ? (
            <View style={{ padding: space.lg }}>
              <Button label={t("retry")} variant="secondary" onPress={() => void reportList.fetchNextPage()} />
            </View>
          ) : undefined}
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

function useZoneReports(zoneId: string, status: ReportStatus, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["forum", "moderation", zoneId, "reports", status],
    queryFn: ({ pageParam }) => listZoneReports(zoneId, status, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) => (page * pageSize < total ? page + 1 : undefined),
    enabled,
  });
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  room: { fontSize: 14.5, lineHeight: 20, fontWeight: "700", paddingHorizontal: 16, paddingTop: 12 },
});
