import { StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { getForumTrends } from "../../lib/forum-api.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText, Chip } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";

export function useForumTrends(limit: number, enabled = true) {
  return useQuery({
    queryKey: ["forum", "trends", "relevant", limit],
    queryFn: () => getForumTrends("relevant", limit),
    enabled,
  });
}

export function CommunityTrendRail({ onSelectTag }: { onSelectTag: (slug: string) => void }) {
  const t = useCommunityCopy();
  const { data, isError } = useForumTrends(5);
  if (isError || !data?.items.length) return null;

  return (
    <PanelCard style={styles.card}>
      <AppText accessibilityRole="header" variant="cardTitle">{t("search_trending")}</AppText>
      <View style={styles.tags}>
        {data.items.map((tag) => (
          <Chip key={tag.id} label={`#${tag.slug}`} onPress={() => onSelectTag(tag.slug)} />
        ))}
      </View>
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
