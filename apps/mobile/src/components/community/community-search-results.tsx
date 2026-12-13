import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ForumSearchView, ForumThreadSummary } from "@mentor/types";
import { communitySearchGroups, type CommunitySearchGroup } from "../../lib/community-discovery.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Skeleton } from "../ui/index.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEmpty } from "./community-empty.js";
import { Pill } from "./pill.js";
import { useCommunityNav } from "./use-community-nav.js";
import { ZoneIcon } from "./zone-icon.js";

export const communitySearchLabels = {
  zones: "search_zones", threads: "search_threads", questions: "search_questions", tags: "search_tags", people: "search_people",
} as const;

/** What the search found, kind by kind: flat rows, tags as pills. `onOpened` runs before any of them opens. */
export function CommunitySearchResults({ data, filter, onOpened, onShowAll }: {
  data: ForumSearchView;
  filter: CommunitySearchGroup;
  onOpened: () => void;
  onShowAll: () => void;
}) {
  const nav = useCommunityNav();
  const copy = useCommunityCopy();
  const { palette } = useThemeTokens();
  const groups = communitySearchGroups(data, filter);
  const opens = (open: () => void) => () => { onOpened(); open(); };

  if (groups.length === 0) {
    return communitySearchGroups(data, "all").length > 0
      ? <CommunityEmpty puhu={false} text={copy("feed_no_match")} action={copy("search_show_all")} onAction={onShowAll} />
      : <CommunityEmpty puhu={false} text={`${copy("feed_no_match")} ${copy("search_empty_hint")}`} />;
  }

  function rows(group: (typeof groups)[number]) {
    switch (group.id) {
      case "zones":
        return group.items.map((zone) => (
          <ResultRow key={zone.id} title={zone.title} meta={zone.description} onPress={opens(() => nav.openRoom(zone.slug))}
            leading={<ZoneIcon type={zone.type} size={24} color={palette.main} />} />
        ));
      case "tags":
        return (
          <View style={styles.tags}>
            {group.items.map((tag) => <Pill key={tag.id} label={`#${tag.name}`} onPress={opens(() => nav.openTag(tag.slug))} />)}
          </View>
        );
      case "people":
        return group.items.map((person) => (
          <ResultRow key={person.id} title={person.displayName} meta={`@${person.username}`} onPress={opens(() => nav.openMember(person.username))}
            leading={<CommunityAvatar name={person.displayName} avatarUrl={person.avatarUrl} size={40} />} />
        ));
      default:
        return group.items.map((thread) => (
          <ResultRow key={thread.id} title={thread.title} body={thread.title ? null : thread.bodyExcerpt} meta={threadMeta(thread)}
            onPress={opens(() => nav.openThread({ id: thread.id, zone: { type: thread.zoneType } }))} />
        ));
    }
  }

  function threadMeta({ zoneTitle, zoneType, commentCount }: ForumThreadSummary) {
    return commentCount > 0
      ? `${zoneTitle} · ${copy(zoneType === "QA" ? "answers_count" : "comments_count", { count: commentCount })}`
      : zoneTitle;
  }

  return groups.map((group) => (
    <View key={group.id}>
      {/* A chosen pill already says which kind this is. */}
      {filter === "all" ? <SearchHeading title={copy(communitySearchLabels[group.id])} /> : null}
      {rows(group)}
    </View>
  ));
}

export function SearchHeading({ title }: { title: string }) {
  return <AppText accessibilityRole="header" tone="muted" style={styles.heading}>{title}</AppText>;
}

function ResultRow({ leading, title, body, meta, onPress }: {
  leading?: ReactNode;
  title: string | null;
  body?: string | null;
  meta: string | null;
  onPress: () => void;
}) {
  const { palette } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" unstable_pressDelay={80} onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
      {leading}
      <View style={styles.text}>
        {title ? <AppText numberOfLines={2} style={styles.title}>{title}</AppText> : null}
        {body ? <AppText numberOfLines={2} style={styles.body}>{body}</AppText> : null}
        {meta ? <AppText numberOfLines={1} tone="muted" style={styles.meta}>{meta}</AppText> : null}
      </View>
    </Pressable>
  );
}

/** Loading rows in the shape of the results. */
export function CommunitySearchSkeleton() {
  const { palette } = useThemeTokens();
  const copy = useCommunityCopy();
  return (
    <View accessible accessibilityLabel={copy("search_loading")} accessibilityLiveRegion="polite" accessibilityRole="progressbar">
      {[0, 1, 2, 3].map((row) => (
        <View key={row} style={[styles.row, { borderBottomColor: palette.border }]}>
          <View style={[styles.text, styles.skeleton]}><Skeleton width="72%" height={15} /><Skeleton width="38%" height={12} /></View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 13, lineHeight: 18, fontWeight: "800", paddingHorizontal: 16, paddingTop: 18, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 62, paddingHorizontal: 16, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontSize: 15.5, lineHeight: 21, fontWeight: "800" },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "500" },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  tags: { flexDirection: "row", flexWrap: "wrap", columnGap: 8, paddingHorizontal: 16 },
  skeleton: { gap: 8 },
});
