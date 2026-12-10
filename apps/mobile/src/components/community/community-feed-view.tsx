import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { communityFeedQuery, type CommunityFeedContent, type CommunityFeedRank } from "../../lib/community-discovery.js";
import { feedItemToPostModel, type CommunityPostModel } from "../../lib/community-view.js";
import { getForumFeed, isForumDisabled } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Button, ScreenLoadingSkeleton, StateView } from "../ui/index.js";
import type { ComposerMode } from "./community-composer-sheet.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityFeedFilters } from "./community-feed-filters.js";
import { CommunityTextLink } from "./community-surface.js";
import { CommunityTrendRail } from "./community-trends.js";
import { FeedPostCard } from "./feed-post-card.js";

export function CommunityFeedView({
  refreshing, onRefresh, bottomInset,
  initialContentFilter,
  selectedTag,
  onClearTag,
  onSelectTag,
  onCompose,
  onOpenZone,
  onOpenThread,
  onOpenMember,
}: {
  refreshing: boolean;
  onRefresh: () => void;
  bottomInset: number;
  initialContentFilter: CommunityFeedContent;
  selectedTag: string | null;
  onClearTag: () => void;
  onSelectTag: (slug: string) => void;
  onCompose: (mode: ComposerMode) => void;
  onOpenZone: (slug: string) => void;
  onOpenThread: (post: CommunityPostModel) => void;
  onOpenMember: (username: string) => void;
}) {
  const { availability } = useAppAvailability();
  const { user } = useAuth();
  const { space, touchTargets } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const [sortTab, setSortTab] = useState<CommunityFeedRank>("featured");
  const [contentFilter, setContentFilter] = useState(initialContentFilter);
  const queryParams = communityFeedQuery(sortTab, contentFilter, selectedTag);

  const feedQuery = useInfiniteQuery({
    queryKey: ["forum", "feed", queryParams],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getForumFeed({ ...queryParams, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(availability?.forum),
  });

  const items = useMemo(
    () => (feedQuery.data?.pages.flatMap((page) => page.items) ?? []).map(feedItemToPostModel),
    [feedQuery.data],
  );

  if (!availability?.forum || isForumDisabled(feedQuery.error)) {
    return <StateView title={t("soon_title")} body={t("soon_desc")} />;
  }

  const header = (
    <View style={styles.root}>
      <CommunityFeedFilters rank={sortTab} tag={selectedTag} content={contentFilter} onContent={setContentFilter}
        onApply={(rank, tag) => {
          setSortTab(rank);
          if (tag) onSelectTag(tag);
          else onClearTag();
        }} />

      <PanelCard style={{ gap: space.xs }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("hub_share")} onPress={() => onCompose("CHAT")}
          style={[styles.composeRow, { minHeight: touchTargets.min, gap: space.md }]}>
          <CommunityAvatar name={user?.displayName ?? t("unknown_author")} avatarUrl={user?.avatarUrl ?? null} size={40} />
          <AppText tone="secondary" style={{ flex: 1 }}>{copy("composer_prompt")}</AppText>
        </Pressable>
        <View style={{ alignItems: "flex-end" }}>
          <CommunityTextLink label={t("hub_ask")} onPress={() => onCompose("QA")} />
        </View>
      </PanelCard>

    </View>
  );
  const empty = feedQuery.isLoading ? (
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
  ) : null;

  return (
    <FlatList
      data={feedQuery.isError ? [] : items}
      keyExtractor={(post) => post.id}
      contentContainerStyle={{ padding: space.lg, paddingBottom: bottomInset, gap: space.md }}
      refreshing={refreshing}
      onRefresh={onRefresh}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={empty ?? undefined}
      renderItem={({ item }) => (
        <FeedPostCard post={item} onOpenThread={onOpenThread} onOpenMember={onOpenMember}
          onOpenZone={onOpenZone} onSelectTag={onSelectTag} />
      )}
      ListFooterComponent={
        <View style={styles.root}>
          {feedQuery.hasNextPage && !feedQuery.isError ? (
            <Button label={t("load_more")} loading={feedQuery.isFetchingNextPage}
              onPress={() => void feedQuery.fetchNextPage()} variant="secondary" />
          ) : null}
          <CommunityTrendRail onSelectTag={onSelectTag} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  composeRow: { flexDirection: "row", alignItems: "center" },
});
