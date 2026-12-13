import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { LeaderboardEntry, LeaderboardWindow } from "@mentor/types";
import { useQuery } from "@tanstack/react-query";
import { fetchCommunityLeaderboard, fetchCommunitySummary } from "../../lib/community-api.js";
import { formatLeagueResetParts } from "../../lib/community-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Skeleton, SlidingTabs, StateView } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEmpty } from "./community-empty.js";

const TITLES = { today: "rank_title_today", weekly: "rank_page_title", all_time: "rank_title_alltime" } as const;
/** Gold, silver, bronze: medals look the same in both themes, with one dark ink on them. */
const MEDALS: Record<number, string> = { 1: "#FFD15C", 2: "#D3DAE6", 3: "#EBB98F" };
const MEDAL_INK = "#2A1F10";

/** Topluluk → Lig: effort only, and only good news about a place (DESIGN.md §11, no shaming). */
export function LeaderboardView() {
  const { palette, space } = useThemeTokens();
  const { user } = useAuth();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const common = useTranslations("common");
  const [windowKey, setWindowKey] = useState<LeaderboardWindow>("weekly");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const summary = useQuery({ queryKey: ["community", "summary"], queryFn: fetchCommunitySummary, staleTime: 60_000 });
  const weekly = summary.data?.economyEnabled ? summary.data.leaderboard : null;
  const board = useQuery({
    queryKey: ["community", "leaderboard", windowKey],
    queryFn: () => fetchCommunityLeaderboard(windowKey),
    enabled: Boolean(weekly) && windowKey !== "weekly",
    retry: (count, error) => !(error instanceof ApiClientError && error.status === 404) && count < 2,
  });
  const data = windowKey === "weekly" ? weekly : board.data;
  const off = Boolean(summary.data && !weekly) || (board.error instanceof ApiClientError && board.error.status === 404);
  const left = formatLeagueResetParts(windowKey, now);
  const failed = windowKey === "weekly" ? summary : board;

  if (off) return <CommunityEmpty puhu={false} text={t("league_unavailable")} />;

  return (
    <>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <AppText accessibilityRole="header" style={styles.title}>{copy(TITLES[windowKey])}</AppText>
          {left ? (
            <AppText tone="muted" tabularNums style={styles.left}>
              {left.days > 0 ? copy("league_left_dh", { days: left.days, hours: left.hours })
                : copy("league_left_hm", { hours: left.hours, minutes: left.minutes })}
            </AppText>
          ) : null}
        </View>
        <SlidingTabs size="small" accessibilityLabel={t("league_title")} value={windowKey} onChange={setWindowKey}
          items={[{ id: "today", label: t("window_today") }, { id: "weekly", label: t("window_weekly") }, { id: "all_time", label: t("window_all_time") }]} />
      </View>

      {data ? (
        <>
          {data.me ? (
            <View accessible style={[styles.me, { backgroundColor: palette.playSelected }]}>
              <AppText tabularNums style={[styles.rank, styles.meRank, { color: palette.playSelectedInk }]}>{String(data.me.rank)}</AppText>
              <CommunityAvatar name={user?.displayName ?? t("unknown_author")} avatarUrl={user?.avatarUrl ?? null} size={36} />
              <View style={styles.text}>
                <AppText style={styles.name}>{copy("league_me")}</AppText>
                <AppText style={[styles.note, { color: palette.playSelectedInk }]}>{t("rank_percentile")}</AppText>
              </View>
              <AppText tabularNums style={styles.xp}>{t("xp_label", { xp: data.me.xp })}</AppText>
            </View>
          ) : null}
          {data.items.length === 0 ? <CommunityEmpty text={t("league_empty")} /> : data.items.map((entry) => <LeagueRow key={entry.userId} entry={entry} />)}
          <View style={styles.foot}>
            {data.items.length > 0 ? (
              <AppText tone="muted" tabularNums style={styles.footText}>{t("participants_count", { count: data.totalParticipants })}</AppText>
            ) : null}
            {summary.data && summary.data.badges.length > 0 ? (
              <AppText tone="muted" style={styles.footText}>
                {`${t("badges_title")}: ${summary.data.badges.map((badge) => t(`badge_${badge}`)).join(" · ")}`}
              </AppText>
            ) : null}
          </View>
        </>
      ) : failed.isError ? (
        <View style={{ padding: space.lg }}>
          <StateView tone="error" title={t("error_title")}
            body={failed.error instanceof ApiClientError ? failed.error.message : common("error_body")}
            actionLabel={t("retry")} onAction={() => void failed.refetch()} />
        </View>
      ) : (
        <View accessibilityRole="progressbar">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <View key={row} style={[styles.row, { borderBottomColor: palette.border }]}>
              <Skeleton width={28} height={28} borderRadius={14} />
              <Skeleton width={36} height={36} borderRadius={18} />
              <View style={styles.text}><Skeleton width="56%" height={15} /></View>
            </View>
          ))}
        </View>
      )}
    </>
  );
}

function LeagueRow({ entry }: { entry: LeaderboardEntry }) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const medal = MEDALS[entry.rank];
  const news = entry.movement === "up" ? t("movement_up") : entry.movement === "new" ? t("movement_new") : null;
  return (
    <View accessible style={[styles.row, { borderBottomColor: palette.border, backgroundColor: entry.isMe ? palette.playSelected : undefined }]}>
      <View style={[styles.medal, medal ? { backgroundColor: medal } : null]}>
        <AppText tabularNums style={[styles.rank, { color: medal ? MEDAL_INK : palette.secondary }]}>{String(entry.rank)}</AppText>
      </View>
      <CommunityAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} size={36} />
      <View style={styles.text}>
        <AppText numberOfLines={1} style={styles.name}>{entry.displayName}</AppText>
        {news ? <AppText style={[styles.news, { color: palette.success }]}>{news}</AppText> : null}
      </View>
      <AppText tabularNums style={styles.xp}>{t("xp_label", { xp: entry.xp })}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: 12, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14 },
  titleRow: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", justifyContent: "space-between", columnGap: 8 },
  title: { fontSize: 20, lineHeight: 27, fontWeight: "800" },
  left: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  me: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  meRank: { minWidth: 28, fontSize: 16, lineHeight: 22 },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  medal: { minWidth: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rank: { fontSize: 14.5, lineHeight: 20, fontWeight: "800", textAlign: "center" },
  text: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  note: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  news: { fontSize: 12.5, lineHeight: 17, fontWeight: "800" },
  xp: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  foot: { gap: 6, paddingHorizontal: 16, paddingVertical: 18 },
  footText: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
});
