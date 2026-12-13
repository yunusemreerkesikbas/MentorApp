import { useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunityEmpty } from "../../components/community/community-empty.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { PostRow, PostRowSkeleton } from "../../components/community/post-row.js";
import { ReplyRow } from "../../components/community/reply-row.js";
import { useCommunityNav } from "../../components/community/use-community-nav.js";
import { AppText, Button, StateView } from "../../components/ui/index.js";
import { threadViewToPostModel, zoneOfThread } from "../../lib/community-view.js";
import { getBookmarks, isForumDisabled, listForumZones } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/** Kaydedilenler: saved posts and replies in the feed's own rows, newest saved first. */
export default function CommunitySavedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const nav = useCommunityNav();
  const [refreshing, setRefreshing] = useState(false);
  const enabled = Boolean(availability?.forum);

  const saved = useInfiniteQuery({
    queryKey: ["forum", "bookmarks"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getBookmarks(pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  });
  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones, enabled }).data;

  const rows = useMemo(() => (saved.data?.pages.flatMap((page) => page.items) ?? []).map((entry) => (entry.type === "thread"
    ? { id: entry.thread.id, post: threadViewToPostModel(entry.thread, zoneOfThread(entry.thread, zones ?? [])) }
    : { id: entry.comment.id, reply: { kind: "comment" as const, item: entry.comment } })), [saved.data, zones]);

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["forum", "bookmarks"] });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={t("saved_title")} />
      {!enabled || isForumDisabled(saved.error) ? (
        <View style={{ padding: space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>
      ) : (
        <FlatList
          style={styles.screen}
          data={rows}
          keyExtractor={(row) => row.id}
          contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          onEndReachedThreshold={0.6}
          onEndReached={() => { if (saved.hasNextPage && !saved.isFetching && !saved.isError) void saved.fetchNextPage(); }}
          ListHeaderComponent={rows.length > 0 ? (
            <AppText tone="muted" style={[styles.note, { borderBottomColor: palette.border }]}>{t("saved_subtitle")}</AppText>
          ) : undefined}
          ListEmptyComponent={saved.isPending ? <PostRowSkeleton /> : saved.isError ? (
            <View style={{ padding: space.lg }}>
              <StateView tone="error" title={t("error_title")}
                body={saved.error instanceof ApiClientError ? saved.error.message : t("soon_desc")}
                actionLabel={t("retry")} onAction={() => void saved.refetch()} />
            </View>
          ) : (
            <CommunityEmpty text={t("saved_empty")} action={copy("saved_go_feed")}
              onAction={() => router.dismissTo({ pathname: "/(app)/(tabs)/community", params: { tab: "feed" } })} />
          )}
          renderItem={({ item }) => (item.post ? (
            <PostRow post={item.post} onOpenThread={nav.openThread} onOpenMember={nav.openMember} />
          ) : (
            <ReplyRow reply={item.reply} threadId={item.reply.item.threadId} onOpenMember={nav.openMember}
              onOpen={() => nav.openReply(item.reply.item)} />
          ))}
          ListFooterComponent={saved.isFetchingNextPage ? <PostRowSkeleton rows={1} /> : saved.hasNextPage && saved.isError ? (
            <View style={{ padding: space.lg }}><Button label={t("load_more")} variant="secondary" onPress={() => void saved.fetchNextPage()} /></View>
          ) : undefined}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  note: { fontSize: 13, lineHeight: 18, fontWeight: "600", paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
