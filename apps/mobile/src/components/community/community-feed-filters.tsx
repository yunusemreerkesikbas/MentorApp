import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { FilterIcon } from "@solar-icons/react-native/linear/filter";
import { useQuery } from "@tanstack/react-query";
import type { CommunityFeedContent, CommunityFeedRank } from "../../lib/community-discovery.js";
import { listForumTags } from "../../lib/forum-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Chip, Skeleton } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";

export function CommunityFeedFilters({ rank, tag, content, onApply, onContent }: {
  rank: CommunityFeedRank;
  tag: string | null;
  content: CommunityFeedContent;
  onApply: (rank: CommunityFeedRank, tag: string | null) => void;
  onContent: (content: CommunityFeedContent) => void;
}) {
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const [open, setOpen] = useState(false);
  const [draftRank, setDraftRank] = useState(rank);
  const [draftTag, setDraftTag] = useState(tag);
  const tags = useQuery({ queryKey: ["forum", "tags"], queryFn: listForumTags, enabled: open });

  const ranks = {
    featured: t("feed_sort_trending"), recent: t("feed_sort_recent"),
    top: copy("feed_sort_top"), following: copy("feed_scope_following"),
  };
  const contents = {
    all: t("feed_content_all"), posts: t("feed_content_posts"),
    questions: t("feed_content_questions"), waiting: copy("feed_content_waiting"),
  };
  const filterLabel = tag ? `#${tag}` : ranks[rank];

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${copy("feed_filters")} · ${filterLabel}`}
          accessibilityState={{ expanded: open }} onPress={() => {
            setDraftRank(rank);
            setDraftTag(tag);
            setOpen(true);
          }} style={({ pressed }) => [styles.filter, {
            minHeight: touchTargets.min, borderRadius: radii.pill, gap: space.xs, paddingHorizontal: space.md,
            borderColor: palette.border, backgroundColor: pressed ? palette.surfaceHover : palette.surface,
          }]}>
          <FilterIcon size={16} color={palette.main} />
          <AppText variant="caption" style={{ fontWeight: "800" }}>{filterLabel}</AppText>
        </Pressable>
        {(Object.keys(contents) as CommunityFeedContent[]).map((key) => (
          <Chip key={key} label={contents[key]} selected={key === content} onPress={() => onContent(key)} />
        ))}
      </ScrollView>
      <FormSheet visible={open} title={copy("feed_filters")} closeLabel={common("cancel")} onClose={() => setOpen(false)}
        footer={<Button label={copy("feed_apply_filters")} onPress={() => {
          onApply(draftRank, draftTag);
          setOpen(false);
        }} />}>
        <AppText accessibilityRole="header" variant="cardTitle">{copy("feed_sort_label")}</AppText>
        <View style={styles.options}>
          {(Object.keys(ranks) as CommunityFeedRank[]).map((key) => (
            <Chip key={key} label={ranks[key]} selected={key === draftRank} onPress={() => setDraftRank(key)} />
          ))}
        </View>
        <View style={styles.options}>
          <Chip label={copy("feed_all_tags")} selected={draftTag === null} onPress={() => setDraftTag(null)} />
          {tags.data?.map((entry) => (
            <Chip key={entry.id} label={`#${entry.slug}`} selected={entry.slug === draftTag} onPress={() => setDraftTag(entry.slug)} />
          ))}
        </View>
        {tags.isLoading ? <Skeleton height={44} /> : null}
        {tags.isError ? <Button label={copy("search_retry")} variant="secondary" onPress={() => void tags.refetch()} /> : null}
      </FormSheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  filter: { flexDirection: "row", alignItems: "center", borderWidth: 1 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
