import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_FEED_FILTER, type CommunityFeedContent, type CommunityFeedFilter, type CommunityFeedRank } from "../../lib/community-discovery.js";
import { listForumTags } from "../../lib/forum-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Skeleton } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { useForumTrends } from "./community-trends.js";
import { Pill } from "./pill.js";

function useFeedChoices() {
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const ranks: Record<CommunityFeedRank, string> = {
    featured: t("feed_sort_trending"), recent: t("feed_sort_recent"),
    top: copy("feed_sort_top"), following: copy("feed_scope_following"),
  };
  const contents: Record<CommunityFeedContent, string> = {
    all: t("feed_content_all"), posts: t("feed_content_posts"),
    questions: t("feed_content_questions"), waiting: copy("feed_content_waiting"),
  };
  return { ranks, contents };
}

/** "Sorular · #Planlama": only what differs from the plain feed. */
export function useFilterLabel({ rank, content, tag }: CommunityFeedFilter): string {
  const { ranks, contents } = useFeedChoices();
  const tags = useQuery({ queryKey: ["forum", "tags"], queryFn: listForumTags, enabled: tag !== null });
  return [
    rank !== DEFAULT_FEED_FILTER.rank ? ranks[rank] : null,
    content !== DEFAULT_FEED_FILTER.content ? contents[content] : null,
    tag ? `#${tags.data?.find((item) => item.slug === tag)?.name ?? tag}` : null,
  ].filter(Boolean).join(" · ");
}

/** Mount it to open it: the choices are a draft until "Akışı göster". */
export function FeedFilterSheet({ filter, onApply, onClose }: {
  filter: CommunityFeedFilter;
  onApply: (filter: CommunityFeedFilter) => void;
  onClose: () => void;
}) {
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const { ranks, contents } = useFeedChoices();
  const [draft, setDraft] = useState(filter);
  const tags = useQuery({ queryKey: ["forum", "tags"], queryFn: listForumTags });
  const popular = useForumTrends(5).data?.items.map((tag) => tag.id) ?? [];
  const place = (id: string) => { const at = popular.indexOf(id); return at < 0 ? popular.length : at; };
  const ordered = (tags.data ?? []).filter((tag) => tag.isActive || tag.slug === draft.tag).sort((a, b) => place(a.id) - place(b.id));

  return (
    <FormSheet visible title={copy("feed_filters")} closeLabel={common("cancel")} onClose={onClose}
      footer={<Button label={copy("feed_apply_filters")} onPress={() => onApply(draft)} />}>
      <Group title={copy("feed_sort_label")}>
        {(Object.keys(ranks) as CommunityFeedRank[]).map((rank) => (
          <Pill key={rank} role="radio" label={ranks[rank]} selected={rank === draft.rank} onPress={() => setDraft({ ...draft, rank })} />
        ))}
      </Group>
      <Group title={copy("feed_content_label")}>
        {(Object.keys(contents) as CommunityFeedContent[]).map((content) => (
          <Pill key={content} role="radio" label={contents[content]} selected={content === draft.content} onPress={() => setDraft({ ...draft, content })} />
        ))}
      </Group>
      <Group title={copy("compose_tag")}>
        <Pill role="radio" label={copy("feed_all_tags")} selected={draft.tag === null} onPress={() => setDraft({ ...draft, tag: null })} />
        {ordered.map((tag) => (
          <Pill key={tag.id} role="radio" label={`#${tag.name}`} selected={tag.slug === draft.tag} onPress={() => setDraft({ ...draft, tag: tag.slug })} />
        ))}
      </Group>
      {tags.isPending ? <Skeleton height={36} /> : null}
      {tags.isError ? <Button label={copy("search_retry")} variant="secondary" onPress={() => void tags.refetch()} /> : null}
    </FormSheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <AppText accessibilityRole="header" style={styles.title}>{title}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.pills}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, lineHeight: 20, fontWeight: "800", marginBottom: 4 },
  pills: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
