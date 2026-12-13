import { useMemo, useState } from "react";
import { FlatList, Image, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import type { AchievementView, CommentView, PublicProfile } from "@mentor/types";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommunityAvatar } from "../../components/community/community-avatar.js";
import { CommunityEmpty } from "../../components/community/community-empty.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { PostRow, PostRowSkeleton } from "../../components/community/post-row.js";
import { ReplyRow } from "../../components/community/reply-row.js";
import { useCommunityNav } from "../../components/community/use-community-nav.js";
import { AppText, Button, Skeleton, SlidingTabs, StateView } from "../../components/ui/index.js";
import { achievementArt, levelArt } from "../../lib/art.js";
import { fetchProfileAchievements, fetchPublicProfile, followUser, unfollowUser } from "../../lib/community-api.js";
import { threadViewToPostModel, type CommunityPostModel } from "../../lib/community-view.js";
import { getUserForumActivity, isForumDisabled } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

type Row =
  | { kind: "post"; id: string; post: CommunityPostModel }
  | { kind: "reply"; id: string; comment: CommentView; place: string }
  | { kind: "achievement"; id: string; item: AchievementView };

/** A member: who they are, then their posts and replies in the feed's own rows, or what they earned. */
export default function CommunityMemberScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ username?: string }>();
  const username = typeof params.username === "string" ? params.username.trim() : "";
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const nav = useCommunityNav();
  const [tab, setTab] = useState<"posts" | "achievements">("posts");
  const [refreshing, setRefreshing] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["community", "profile", username],
    queryFn: () => fetchPublicProfile(username),
    enabled: username !== "",
    retry: (count, error) => !isMissing(error) && count < 2,
  });
  const profile = profileQuery.data;
  const achievements = useQuery({
    queryKey: ["community", "profile-achievements", username],
    queryFn: () => fetchProfileAchievements(username),
    enabled: Boolean(profile?.achievementsEnabled),
  });
  const activity = useInfiniteQuery({
    queryKey: ["forum", "member-activity", username],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getUserForumActivity(username, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: username !== "",
  });

  const showAchievements = tab === "achievements" && Boolean(profile?.achievementsEnabled);
  const list = showAchievements ? achievements : activity;
  const rows = useMemo<Row[]>(() => (showAchievements
    ? (achievements.data?.items ?? []).map((item) => ({ kind: "achievement", id: item.id, item }))
    : (activity.data?.pages.flatMap((page) => page.items) ?? []).map((entry) => (entry.type === "thread"
      ? {
        kind: "post",
        id: entry.thread.id,
        // Only questions carry a title, and the activity list does not say the room's type.
        post: threadViewToPostModel(entry.thread, { id: entry.thread.zoneId, ...entry.zone, type: entry.thread.title ? "QA" : "CHAT" }),
      }
      : { kind: "reply", id: entry.comment.id, comment: entry.comment, place: entry.zone.title }))),
  [achievements.data, activity.data, showAchievements]);

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["community", "profile", username] }),
        queryClient.invalidateQueries({ queryKey: ["community", "profile-achievements", username] }),
        queryClient.invalidateQueries({ queryKey: ["forum", "member-activity", username] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  const missing = username === "" || isMissing(profileQuery.error);
  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={t("profile_title")} />
      {missing ? <CommunityEmpty puhu={false} text={t("profile_not_found")} /> : profileQuery.isError && !profile ? (
        <View style={{ padding: space.lg }}>
          <StateView tone="error" title={t("error_title")}
            body={profileQuery.error instanceof ApiClientError ? profileQuery.error.message : common("error_body")}
            actionLabel={t("retry")} onAction={() => void profileQuery.refetch()} />
        </View>
      ) : !profile ? <ProfileSkeleton /> : (
        <FlatList
          style={styles.screen}
          data={rows}
          keyExtractor={(row) => row.id}
          contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if (!showAchievements && activity.hasNextPage && !activity.isFetching && !activity.isError) void activity.fetchNextPage();
          }}
          ListHeaderComponent={(
            <>
              <ProfileHead profile={profile} />
              {profile.achievementsEnabled ? (
                <SlidingTabs fill variant="underline" accessibilityLabel={t("profile_title")} value={tab} onChange={setTab}
                  items={[
                    { id: "posts", label: t("profile_tab_posts") },
                    { id: "achievements", label: t("profile_tab_achievements") },
                  ]} />
              ) : <View style={[styles.line, { backgroundColor: palette.border }]} />}
            </>
          )}
          ListEmptyComponent={list.isPending ? <PostRowSkeleton /> : isForumDisabled(list.error) ? (
            <CommunityEmpty puhu={false} text={t("soon_desc")} />
          ) : list.isError ? (
            <View style={{ padding: space.lg }}>
              <StateView tone="error" title={t("error_title")}
                body={list.error instanceof ApiClientError ? list.error.message : common("error_body")}
                actionLabel={t("retry")} onAction={() => void list.refetch()} />
            </View>
          ) : <CommunityEmpty text={t(showAchievements ? "profile_achievements_empty" : "profile_activity_empty")} />}
          renderItem={({ item: row }) => (row.kind === "post" ? <PostRow post={row.post} onOpenThread={nav.openThread} />
            : row.kind === "reply" ? (
              <ReplyRow reply={{ kind: "comment", item: row.comment }} threadId={row.comment.threadId} place={row.place}
                onOpen={() => nav.openReply(row.comment)} />
            ) : <AchievementRow item={row.item} />)}
          ListFooterComponent={showAchievements ? undefined : activity.isFetchingNextPage ? <PostRowSkeleton rows={1} />
            : activity.hasNextPage && activity.isError ? (
              <View style={{ padding: space.lg }}>
                <Button label={t("load_more")} variant="secondary" onPress={() => void activity.fetchNextPage()} />
              </View>
            ) : undefined}
        />
      )}
    </View>
  );
}

/** Name, words, numbers and the follow button, all on the page itself: no card, no chips. */
function ProfileHead({ profile }: { profile: PublicProfile }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { locale } = useLocale();
  const t = useTranslations("community");
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function toggleFollow() {
    if (busy) return;
    setBusy(true);
    haptics.selection();
    try {
      await (profile.isFollowing ? unfollowUser : followUser)(profile.username);
      await queryClient.invalidateQueries({ queryKey: ["community", "profile"] });
      void queryClient.invalidateQueries({ queryKey: ["forum", "feed"] });
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    } finally {
      setBusy(false);
    }
  }

  const counts = [
    [profile.followerCount, t("followers_label")],
    [profile.followingCount, t("following_label")],
    [profile.activityCount, t("activity_label")],
  ] as const;
  const facts = [
    profile.level ? t("profile_level_label", { tier: profile.level.tier }) : null,
    profile.xp !== null ? t("xp_label", { xp: profile.xp }) : null,
    profile.streak > 0 ? t("profile_streak", { count: profile.streak }) : null,
    ...profile.badges.map((badge) => t(`badge_${badge}`)),
  ].filter(Boolean).join(" · ");

  return (
    <View style={styles.head}>
      <View style={styles.identity}>
        <CommunityAvatar name={profile.displayName} avatarUrl={profile.avatarUrl} size={72} />
        <View style={styles.names}>
          <AppText accessibilityRole="header" style={styles.name}>{profile.displayName}</AppText>
          <AppText tone="secondary" style={styles.meta}>
            {[`@${profile.username}`, profile.examType].filter(Boolean).join(" · ")}
          </AppText>
          <AppText tone="muted" style={styles.meta}>{t("profile_member_since", { date: formatMemberSince(profile.createdAt, locale) })}</AppText>
        </View>
      </View>

      {profile.bio ? <AppText style={styles.bio}>{profile.bio}</AppText> : null}

      <View style={styles.counts}>
        {counts.map(([count, label]) => (
          <AppText key={label} tabularNums tone="secondary" style={styles.count}>
            <AppText tabularNums style={styles.number}>{String(count)}</AppText>{` ${label}`}
          </AppText>
        ))}
      </View>

      {facts ? (
        <View style={styles.facts}>
          {profile.level ? <Image source={levelArt[profile.level.key]} accessible={false} style={styles.levelArt} /> : null}
          <AppText tabularNums style={styles.factText}>{facts}</AppText>
        </View>
      ) : null}

      {user && profile.userId !== user.id ? (
        <Button style={styles.follow} loading={busy} variant={profile.isFollowing ? "secondary" : "primary"}
          label={profile.isFollowing ? t("following_state") : t("follow")} onPress={() => void toggleFollow()} />
      ) : null}
    </View>
  );
}

function AchievementRow({ item }: { item: AchievementView }) {
  const { palette } = useThemeTokens();
  const earned = item.status === "EARNED";
  return (
    <View accessible style={[styles.achievement, { borderBottomColor: palette.border }]}>
      <Image source={achievementArt[item.artKey]} accessible={false} resizeMode="contain" style={[styles.achievementArt, !earned && styles.locked]} />
      <View style={styles.names}>
        <AppText tone={earned ? undefined : "secondary"} style={styles.achievementTitle}>{item.title}</AppText>
        <AppText tone={earned ? "secondary" : "muted"} style={styles.meta}>{earned ? item.description : item.unlockHint}</AppText>
      </View>
    </View>
  );
}

function ProfileSkeleton() {
  return (
    <View accessibilityRole="progressbar">
      <View style={styles.head}>
        <View style={styles.identity}>
          <Skeleton width={72} height={72} borderRadius={36} />
          <View style={[styles.names, styles.skeleton]}>
            <Skeleton width="62%" height={22} />
            <Skeleton width="44%" height={14} />
          </View>
        </View>
        <Skeleton width="72%" height={16} />
      </View>
      <PostRowSkeleton />
    </View>
  );
}

function isMissing(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 404;
}

function formatMemberSince(iso: string, locale: "tr" | "en"): string {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: "Europe/Istanbul", month: "long", year: "numeric",
  }).format(new Date(iso));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  names: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 21, lineHeight: 27, fontWeight: "800" },
  meta: { fontSize: 13.5, lineHeight: 19, fontWeight: "600" },
  bio: { fontSize: 15, lineHeight: 22, fontWeight: "500" },
  counts: { flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 2 },
  count: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  number: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  facts: { flexDirection: "row", alignItems: "center", gap: 8 },
  levelArt: { width: 28, height: 28, borderRadius: 14 },
  factText: { flex: 1, fontSize: 13.5, lineHeight: 19, fontWeight: "700" },
  follow: { alignSelf: "flex-start", marginTop: 2 },
  line: { height: StyleSheet.hairlineWidth },
  achievement: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  achievementArt: { width: 44, height: 44 },
  achievementTitle: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  locked: { opacity: 0.4 },
  skeleton: { gap: 8 },
});
