import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { communityFeedQuery, type CommunityFeedContent, type CommunityFeedRank } from "../../lib/community-discovery.js";
import { feedItemToPostModel, type CommunityPostModel } from "../../lib/community-view.js";
import { getForumFeed, isForumDisabled } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { LedgeButton } from "../panel/primitives.js";
import { AppText, Button, ScreenLoadingSkeleton, StateView } from "../ui/index.js";
import type { ComposerMode } from "./community-composer-sheet.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityFeedFilters } from "./community-feed-filters.js";
import { CommunityTrendRail } from "./community-trends.js";
import { FeedPostCard } from "./feed-post-card.js";

export function CommunityFeedView({
  selectedTag,
  onClearTag,
  onSelectTag,
  onCompose,
  onOpenZone,
  onOpenThread,
  onOpenMember,
}: {
  selectedTag: string | null;
  onClearTag: () => void;
  onSelectTag: (slug: string) => void;
  onCompose: (mode: ComposerMode) => void;
  onOpenZone: (slug: string) => void;
  onOpenThread: (post: CommunityPostModel) => void;
  onOpenMember: (username: string) => void;
}) {
  const { availability } = useAppAvailability();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const [sortTab, setSortTab] = useState<CommunityFeedRank>("featured");
  const [contentFilter, setContentFilter] = useState<CommunityFeedContent>("all");
  const queryParams = communityFeedQuery(sortTab, contentFilter, selectedTag);

  const feedQuery = useInfiniteQuery({
    queryKey: ["forum", "feed", queryParams],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getForumFeed({ ...queryParams, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: availability.forum,
  });

  const items = useMemo(
    () => (feedQuery.data?.pages.flatMap((page) => page.items) ?? []).map(feedItemToPostModel),
    [feedQuery.data],
  );

  if (!availability.forum || isForumDisabled(feedQuery.error)) {
    return <StateView title={t("soon_title")} body={t("soon_desc")} />;
  }

  return (
    <View style={styles.root}>
      <View style={styles.composeRow}>
        <View style={styles.composeMain}>
          <LedgeButton accessibilityLabel={t("hub_share")} onPress={() => onCompose("CHAT")}>
            {(ink) => (
              <AppText style={[styles.ledgeText, { color: ink }]} numberOfLines={1}>
                {t("hub_share")}
              </AppText>
            )}
          </LedgeButton>
        </View>
        <Button label={t("hub_ask")} onPress={() => onCompose("QA")} variant="secondary" />
      </View>

      <CommunityFeedFilters rank={sortTab} tag={selectedTag} content={contentFilter} onContent={setContentFilter}
        onApply={(rank, tag) => {
          setSortTab(rank);
          if (tag) onSelectTag(tag);
          else onClearTag();
        }} />

      {feedQuery.isLoading ? (
        <ScreenLoadingSkeleton />
      ) : feedQuery.isError ? (
        <StateView
          tone="error"
          title={t("error_title")}
          body={feedQuery.error instanceof ApiClientError ? feedQuery.error.message : t("soon_desc")}
          actionLabel={t("retry")}
          onAction={() => void feedQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <StateView
          title={contentFilter === "waiting" ? copy("feed_waiting_empty_title") : t("feed_empty_title")}
          body={
            contentFilter === "waiting"
              ? copy("feed_waiting_empty")
              : sortTab === "following"
              ? t("following_feed_empty")
              : t("feed_empty_filtered")
          }
        />
      ) : (
        <View style={styles.list}>
          {items.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              onOpenThread={onOpenThread}
              onOpenMember={onOpenMember}
              onOpenZone={onOpenZone}
              onSelectTag={onSelectTag}
            />
          ))}
          {feedQuery.hasNextPage ? (
            <Button
              label={t("load_more")}
              loading={feedQuery.isFetchingNextPage}
              onPress={() => void feedQuery.fetchNextPage()}
              variant="secondary"
            />
          ) : null}
        </View>
      )}
      <CommunityTrendRail onSelectTag={onSelectTag} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  composeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  composeMain: { flex: 1 },
  ledgeText: { fontSize: 15, fontWeight: "800" },
  list: { gap: 12 },
});
