import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import type { ForumSearchView } from "@mentor/types";
import { communitySearchGroups, type CommunitySearchGroup } from "../../lib/community-discovery.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, StateView } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";

export const communitySearchLabels = {
  zones: "search_zones", threads: "search_threads", questions: "search_questions", tags: "search_tags", people: "search_people",
} as const;

type Result = ForumSearchView[keyof ForumSearchView][number];

export function CommunitySearchResults({ data, filter }: { data: ForumSearchView; filter: CommunitySearchGroup }) {
  const router = useRouter();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const { palette, space, touchTargets } = useThemeTokens();
  const groups = communitySearchGroups(data, filter);

  function presentation(item: Result) {
    if ("displayName" in item) {
      const username = item.username;
      return {
        title: item.displayName, metadata: `@${username}`,
        avatar: <CommunityAvatar name={item.displayName} avatarUrl={item.avatarUrl} size={34} />,
        open: () => router.push({ pathname: "/(app)/community-member", params: { username } }),
      };
    }
    if ("bodyExcerpt" in item) {
      const kind = item.zoneType === "QA" ? "question" : "thread";
      return {
        title: item.title ?? item.bodyExcerpt,
        metadata: kind === "question" ? `${item.zoneTitle} · ${t("status_answers", { count: item.commentCount })}` : item.zoneTitle,
        open: () => router.push({ pathname: "/(app)/community-thread", params: { id: item.id, kind } }),
      };
    }
    if ("title" in item) {
      return {
        title: item.title, metadata: item.description,
        open: () => router.replace({ pathname: "/(app)/(tabs)/community", params: { tab: "forum", zoneSlug: item.slug } }),
      };
    }
    return {
      title: `#${item.slug}`,
      open: () => router.replace({ pathname: "/(app)/(tabs)/community", params: { tab: "feed", tag: item.slug } }),
    };
  }

  if (groups.length === 0) {
    return <StateView title={copy("search_empty_title")} body={copy("search_empty_hint")} />;
  }
  return groups.map(({ id, items }) => (
    <PanelCard key={id} style={{ gap: space.sm }}>
      <AppText accessibilityRole="header" variant="cardTitle">{copy(communitySearchLabels[id])}</AppText>
      {items.map((item) => {
        const row = presentation(item);
        return (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={row.title} onPress={row.open}
            style={[styles.row, { minHeight: touchTargets.min, borderColor: palette.playLine, gap: space.sm, paddingVertical: space.sm }]}>
            {row.avatar}
            <View style={styles.text}>
              <AppText variant="cardTitle" numberOfLines={2}>{row.title}</AppText>
              {row.metadata ? <AppText variant="caption" tone="secondary" numberOfLines={2}>{row.metadata}</AppText> : null}
            </View>
          </Pressable>
        );
      })}
    </PanelCard>
  ));
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", borderTopWidth: StyleSheet.hairlineWidth },
  text: { flex: 1 },
});
