import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import type { ForumThreadSummary, ZoneView } from "@mentor/types";
import { PinIcon } from "@solar-icons/react-native/bold/pin";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunityEmpty } from "../../components/community/community-empty.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { PostRow, PostRowSkeleton } from "../../components/community/post-row.js";
import { useCommunityNav } from "../../components/community/use-community-nav.js";
import { useRoomMembership } from "../../components/community/use-room-membership.js";
import { WRITE_BUTTON_SPACE, WriteButton } from "../../components/community/write-button.js";
import { ActionSheet } from "../../components/panel/primitives.js";
import { AppText, Button, ConfirmDialog, SlidingTabs, StateView } from "../../components/ui/index.js";
import { roomAccess, threadViewToPostModel } from "../../lib/community-view.js";
import { getZoneFeed, isForumDisabled, listForumZones, type ThreadSort } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

const NO_PINNED: ForumThreadSummary[] = [];

/** One room: what it is, its pinned posts and its posts; a bar to join at the bottom for a visitor. */
export default function CommunityRoomScreen() {
  const { slug = "" } = useLocalSearchParams<{ slug?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const nav = useCommunityNav();
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const [sort, setSort] = useState<ThreadSort>("recent");
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const enabled = Boolean(availability?.forum) && slug !== "";

  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones, enabled });
  const feed = useInfiniteQuery({
    queryKey: ["forum", "zone-feed", slug, sort],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getZoneFeed(slug, sort, pageParam),
    getNextPageParam: (last) => last.feed.nextCursor ?? undefined,
    enabled,
  });
  // The list gives the header at once; the room's own answer also covers rooms outside that list.
  const zone = feed.data?.pages[0]?.zone ?? zones.data?.find((item) => item.slug === slug) ?? null;
  const pinned = feed.data?.pages[0]?.pinnedThreads ?? NO_PINNED;
  // The server puts pinned posts first in the list as well; their own rows already show them.
  const posts = useMemo(() => (zone && feed.data
    ? feed.data.pages.flatMap((page) => page.feed.items)
      .filter((thread) => !pinned.some((item) => item.id === thread.id))
      .map((thread) => threadViewToPostModel(thread, zone))
    : []), [feed.data, pinned, zone]);
  const { busy, join, leave } = useRoomMembership(zone);

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["forum", "zone-feed", slug] });
    } finally {
      setRefreshing(false);
    }
  }

  const access = zone ? roomAccess(zone) : null;
  const menu = zone && access ? [
    ...(zone.canModerate ? [{
      label: copy("room_manage"),
      onPress: () => router.push({ pathname: "/(app)/community/manage", params: { slug: zone.slug } }),
    }] : []),
    ...(access.canLeave ? [{ label: t("leave_zone_cta"), tone: "danger" as const, onPress: () => setLeaveOpen(true) }] : []),
  ] : [];
  const write = zone && access?.canPost ? () => nav.compose(zone.type === "QA" ? "QA" : "CHAT", zone.id) : null;

  if (!enabled || isForumDisabled(feed.error)) {
    return (
      <View style={[styles.screen, { backgroundColor: palette.bg }]}>
        <DetailBar title={copy("rooms_title")} />
        <View style={{ padding: space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={zone?.title ?? copy("rooms_title")} onMenu={menu.length > 0 ? () => setMenuOpen(true) : undefined} />
      <FlatList
        style={styles.screen}
        data={posts}
        keyExtractor={(post) => post.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + (write ? WRITE_BUTTON_SPACE : 0) + space.lg }}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        onEndReachedThreshold={0.6}
        onEndReached={() => { if (feed.hasNextPage && !feed.isFetching && !feed.isError) void feed.fetchNextPage(); }}
        ListHeaderComponent={zone ? (
          <RoomHead zone={zone} sort={sort} onSort={setSort} pinned={pinned} />
        ) : undefined}
        ListEmptyComponent={feed.isPending ? <PostRowSkeleton /> : feed.isError ? (
          <View style={{ padding: space.lg }}>
            <StateView tone="error" title={t("error_title")}
              body={feed.error instanceof ApiClientError ? feed.error.message : common("error_body")}
              actionLabel={t("retry")} onAction={() => void feed.refetch()} />
          </View>
        ) : write ? (
          <CommunityEmpty text={t("threads_empty")} action={copy("write")} onAction={write} />
        ) : pinned.length > 0 ? undefined : <CommunityEmpty text={copy("room_empty_visitor")} />}
        renderItem={({ item }) => <PostRow post={item} showZone={false} onOpenThread={nav.openThread} onOpenMember={nav.openMember} />}
        ListFooterComponent={feed.isFetchingNextPage ? <PostRowSkeleton rows={1} /> : feed.hasNextPage && feed.isError ? (
          <View style={{ padding: space.lg }}><Button label={t("load_more")} variant="secondary" onPress={() => void feed.fetchNextPage()} /></View>
        ) : undefined}
      />

      {write ? <WriteButton bottom={insets.bottom + 16} onPress={write} /> : null}

      {zone && access && access.bar !== "none" ? (
        <View style={[styles.bar, { paddingBottom: insets.bottom + 12, borderTopColor: palette.border, backgroundColor: palette.bg }]}>
          <AppText tone="secondary" style={styles.barText}>
            {access.bar === "pending" ? copy("room_bar_pending") : access.bar === "request" ? copy("room_bar_request") : copy("room_bar_join", { count: zone.memberCount })}
          </AppText>
          <Button loading={busy} variant={access.bar === "pending" ? "secondary" : "primary"}
            label={access.bar === "pending" ? copy("room_withdraw") : access.bar === "request" ? copy("room_request") : t("join_zone_cta")}
            onPress={() => void (access.bar === "pending" ? leave() : join())} />
        </View>
      ) : null}

      <ActionSheet title={menuOpen ? zone?.title ?? "" : null} actions={menu} onClose={() => setMenuOpen(false)} />
      <ConfirmDialog visible={leaveOpen} destructive title={t("leave_zone_confirm_title")} message={t("leave_zone_confirm_body")}
        confirmLabel={t("leave_zone_cta")} cancelLabel={common("cancel")}
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => { setLeaveOpen(false); void leave(); }} />
    </View>
  );
}

function RoomHead({ zone, sort, onSort, pinned }: {
  zone: ZoneView;
  sort: ThreadSort;
  onSort: (sort: ThreadSort) => void;
  pinned: readonly ForumThreadSummary[];
}) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const { openThread } = useCommunityNav();
  return (
    <>
      <View style={styles.head}>
        {zone.description ? <AppText tone="secondary" style={styles.about}>{zone.description}</AppText> : null}
        <AppText tone="muted" tabularNums style={styles.counts}>
          {`${t("members_count", { count: zone.memberCount })} · ${copy("room_posts", { count: zone.threadCount })}`}
        </AppText>
      </View>
      <SlidingTabs variant="underline" accessibilityLabel={copy("feed_sort_label")} value={sort} onChange={onSort} style={styles.sort}
        items={[{ id: "recent", label: t("sort_recent") }, { id: "popular", label: copy("feed_sort_top") }]} />
      {pinned.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${copy("pinned")}, ${item.title ?? item.bodyExcerpt}`}
          onPress={() => openThread({ id: item.id, zone: { type: item.zoneType } })}
          style={({ pressed }) => [styles.pinned, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
          <PinIcon size={18} color={palette.muted} />
          <AppText numberOfLines={1} style={styles.pinnedText}>{item.title ?? item.bodyExcerpt}</AppText>
          <AltArrowRightIcon size={17} color={palette.muted} strokeWidth={2} />
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { gap: 4, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  about: { fontSize: 14.5, lineHeight: 21, fontWeight: "600" },
  counts: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  sort: { paddingHorizontal: 16 },
  pinned: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pinnedText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: "700" },
  bar: { gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  barText: { fontSize: 14, lineHeight: 20, fontWeight: "700", textAlign: "center" },
});
