import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { ApiClientError } from "@mentor/api-client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { art } from "../../lib/art.js";
import { fetchFocusingNow } from "../../lib/community-api.js";
import {
  communityFeedQuery, DEFAULT_FEED_FILTER, isDefaultFeed, WAITING_LIMIT, waitingLabel, type CommunityFeedFilter,
} from "../../lib/community-discovery.js";
import { feedItemToPostModel } from "../../lib/community-view.js";
import { getForumFeed, isForumDisabled } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, StateView } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEmpty } from "./community-empty.js";
import type { TabScroll } from "./community-tab-scroll.js";
import { FeedFilterSheet, useFilterLabel } from "./feed-filter-sheet.js";
import { FeedStrip } from "./feed-strip.js";
import { LiveRow } from "./live-row.js";
import { PostRow, PostRowSkeleton } from "./post-row.js";
import { PuhuBand } from "./puhu-band.js";
import { useCommunityNav } from "./use-community-nav.js";
import { WRITE_BUTTON_SPACE, WriteButton } from "./write-button.js";

/** "Şu an n kişi çalışıyor" follows this post, or the last one in a shorter feed. */
const LIVE_ROW_AFTER = 3;

/** Topluluk → Akış: the strip, one line from Puhu or the active filter, then the posts. */
export function CommunityFeedView({ scroll, filter, onFilter, onOpenTables }: {
  scroll: TabScroll;
  filter: CommunityFeedFilter;
  onFilter: (filter: CommunityFeedFilter) => void;
  onOpenTables: () => void;
}) {
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const nav = useCommunityNav();
  const [filterOpen, setFilterOpen] = useState(false);
  const plain = isDefaultFeed(filter);
  const filterLabel = useFilterLabel(filter);
  const query = communityFeedQuery(filter.rank, filter.content, filter.tag);
  const enabled = Boolean(availability?.forum);

  const feed = useInfiniteQuery({
    queryKey: ["forum", "feed", query],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getForumFeed({ ...query, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
  const waiting = useQuery({
    queryKey: ["forum", "feed", "waiting-count"],
    queryFn: () => getForumFeed({ scope: "relevant", sort: "recent", unanswered: true, limit: WAITING_LIMIT }),
    enabled: enabled && plain,
  }).data?.items.length ?? 0;
  const live = useQuery({
    queryKey: ["coaching", "focusing"],
    queryFn: fetchFocusingNow,
    enabled: enabled && plain && Boolean(availability?.studyRooms),
  }).data ?? 0;

  const posts = useMemo(
    () => (feed.data?.pages.flatMap((page) => page.items) ?? []).map(feedItemToPostModel),
    [feed.data],
  );

  if (!enabled || isForumDisabled(feed.error)) {
    return <View style={{ padding: space.lg, paddingTop: scroll.top + space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>;
  }

  const questions = filter.content === "questions" || filter.content === "waiting";
  const write = () => nav.compose(questions ? "QA" : "CHAT");
  const clear = () => onFilter(DEFAULT_FEED_FILTER);
  const liveAfter = plain && live > 0 ? Math.min(LIVE_ROW_AFTER, posts.length) - 1 : -1;

  return (
    <>
      <Animated.FlatList
        // A new filter is a new list: it opens at its top.
        key={`${filter.rank} ${filter.content} ${filter.tag ?? ""}`}
        data={posts}
        keyExtractor={(post) => post.id}
        onScroll={scroll.onScroll}
        contentContainerStyle={{ paddingTop: scroll.top, paddingBottom: scroll.bottom + WRITE_BUTTON_SPACE }}
        progressViewOffset={scroll.top}
        refreshing={scroll.refreshing}
        onRefresh={scroll.onRefresh}
        onEndReachedThreshold={0.6}
        onEndReached={() => { if (feed.hasNextPage && !feed.isFetching && !feed.isError) void feed.fetchNextPage(); }}
        ListHeaderComponent={
          <>
            <FeedStrip filtered={!plain} onOpenFilter={() => setFilterOpen(true)} />
            {!plain ? (
              <View style={[styles.active, { borderColor: palette.border }]}>
                <AppText numberOfLines={1} style={styles.activeLabel}>{filterLabel}</AppText>
                <Pressable accessibilityRole="button" accessibilityLabel={t("feed_clear_filters")} onPress={clear} style={styles.clear}>
                  <AppText style={[styles.clearLabel, { color: palette.playSelectedInk }]}>{copy("feed_clear")}</AppText>
                </Pressable>
              </View>
            ) : waiting > 0 ? (
              <PuhuBand peek image={art.puhuEncouraging} text={copy("waiting_band", { count: waitingLabel(waiting) })}
                action={copy("row_help")} onPress={() => onFilter({ ...DEFAULT_FEED_FILTER, content: "waiting" })} />
            ) : null}
          </>
        }
        ListEmptyComponent={feed.isPending ? <PostRowSkeleton /> : feed.isError ? (
          <View style={{ padding: space.lg }}>
            <StateView tone="error" title={t("error_title")}
              body={feed.error instanceof ApiClientError ? feed.error.message : t("soon_desc")}
              actionLabel={t("retry")} onAction={() => void feed.refetch()} />
          </View>
        ) : plain ? (
          <CommunityEmpty text={copy("feed_empty_fresh")} action={copy("write")} onAction={write} />
        ) : filter.content === "waiting" && filter.tag === null ? (
          <CommunityEmpty text={copy("feed_waiting_empty")} action={t("hub_ask")} onAction={write} />
        ) : (
          <CommunityEmpty puhu={false} text={filter.rank === "following" ? t("following_feed_empty") : copy("feed_no_match")}
            action={copy("feed_clear")} onAction={clear} />
        )}
        renderItem={({ item, index }) => (
          <>
            <PostRow post={item} onOpenThread={nav.openThread} onOpenMember={nav.openMember} />
            {index === liveAfter ? <LiveRow count={live} onPress={onOpenTables} /> : null}
          </>
        )}
        ListFooterComponent={feed.isFetchingNextPage ? <PostRowSkeleton rows={1} /> : feed.hasNextPage && feed.isError ? (
          <View style={{ padding: space.lg }}><Button label={t("load_more")} variant="secondary" onPress={() => void feed.fetchNextPage()} /></View>
        ) : undefined}
      />
      <WriteButton bottom={scroll.bottom} onPress={write} />
      {filterOpen ? (
        <FeedFilterSheet filter={filter} onClose={() => setFilterOpen(false)}
          onApply={(next) => { setFilterOpen(false); onFilter(next); }} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  active: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 16, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  activeLabel: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  clear: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  clearLabel: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
});
