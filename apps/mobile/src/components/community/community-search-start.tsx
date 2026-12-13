import { Pressable, StyleSheet, View } from "react-native";
import { ClockCircleIcon } from "@solar-icons/react-native/linear/clock-circle";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Skeleton } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { SearchHeading } from "./community-search-results.js";
import { useForumTrends } from "./community-trends.js";
import { Pill } from "./pill.js";
import { useCommunityNav } from "./use-community-nav.js";

/** Before the first letter: what this student searched lately, then the popular tags. */
export function CommunitySearchStart({ recent, onSearch, onClear }: {
  recent: string[];
  onSearch: (query: string) => void;
  onClear: () => void;
}) {
  const copy = useCommunityCopy();
  const nav = useCommunityNav();
  const { palette } = useThemeTokens();
  const trends = useForumTrends(8);

  return (
    <>
      {recent.length > 0 ? (
        <>
          <View style={styles.head}>
            <SearchHeading title={copy("search_recent")} />
            <Pressable accessibilityRole="button" accessibilityLabel={copy("search_recent_clear_label")} onPress={onClear} style={styles.clear}>
              <AppText style={[styles.clearLabel, { color: palette.playSelectedInk }]}>{copy("search_recent_clear")}</AppText>
            </Pressable>
          </View>
          {recent.map((query) => (
            <Pressable key={query} accessibilityRole="button" onPress={() => onSearch(query)}
              style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
              <ClockCircleIcon size={20} color={palette.muted} strokeWidth={1.75} />
              <AppText numberOfLines={1} style={styles.query}>{query}</AppText>
            </Pressable>
          ))}
        </>
      ) : null}

      <SearchHeading title={copy("search_trending")} />
      <View style={styles.tags}>
        {trends.isLoading || (trends.isError && trends.isFetching) ? (
          <View accessible accessibilityLabel={copy("search_loading_trends")} style={styles.note}><Skeleton height={36} /></View>
        ) : trends.isError ? (
          <View style={styles.note}>
            <AppText tone="secondary">{copy("search_trends_error")}</AppText>
            <Button variant="secondary" label={copy("search_retry")} onPress={() => void trends.refetch()} />
          </View>
        ) : trends.data?.items.length ? (
          trends.data.items.map((tag) => <Pill key={tag.id} label={`#${tag.name}`} onPress={() => nav.openTag(tag.slug)} />)
        ) : (
          <AppText tone="secondary" style={styles.note}>{copy("search_trends_empty")}</AppText>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  clear: { minHeight: 44, justifyContent: "flex-end", paddingHorizontal: 16, paddingBottom: 6 },
  clearLabel: { fontSize: 13, lineHeight: 18, fontWeight: "800" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  query: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: "700" },
  tags: { flexDirection: "row", flexWrap: "wrap", columnGap: 8, paddingHorizontal: 16 },
  note: { flex: 1, gap: 12 },
});
