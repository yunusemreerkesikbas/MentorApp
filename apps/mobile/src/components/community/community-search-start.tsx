import { Pressable, StyleSheet, View } from "react-native";
import { ClockCircleIcon } from "@solar-icons/react-native/linear/clock-circle";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Chip, Skeleton } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { useForumTrends } from "./community-trends.js";

export function CommunitySearchStart({ recent, onSearch, onClear }: {
  recent: string[];
  onSearch: (query: string) => void;
  onClear: () => void;
}) {
  const t = useCommunityCopy();
  const { palette, space, touchTargets } = useThemeTokens();
  const trends = useForumTrends(5);

  return (
    <>
      {recent.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <View style={styles.header}>
            <AppText accessibilityRole="header" variant="cardTitle">{t("search_recent")}</AppText>
            <Chip label={t("search_recent_clear")} onPress={onClear} />
          </View>
          {recent.map((query) => (
            <Pressable key={query} accessibilityRole="button" accessibilityLabel={query} onPress={() => onSearch(query)}
              style={[styles.recent, { minHeight: touchTargets.min, gap: space.sm }]}>
              <ClockCircleIcon size={18} color={palette.secondary} />
              <AppText style={styles.query}>{query}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <AppText accessibilityRole="header" variant="cardTitle">{t("search_trending")}</AppText>
        {trends.isLoading || (trends.isError && trends.isFetching) ? (
          <CommunitySearchSkeleton label={t("search_loading_trends")} />
        ) : trends.isError ? (
          <>
            <AppText tone="secondary">{t("search_trends_error")}</AppText>
            <Button variant="secondary" label={t("search_retry")} onPress={() => void trends.refetch()} />
          </>
        ) : trends.data?.items.length ? trends.data.items.map((tag) => (
          <Pressable key={tag.id} accessibilityRole="button" accessibilityLabel={`#${tag.slug}`}
            onPress={() => onSearch(tag.slug)} style={{ minHeight: touchTargets.min }}>
            <AppText variant="cardTitle">{`#${tag.slug}`}</AppText>
            <AppText variant="caption" tone="secondary">
              {t(tag.threadCount === 1 ? "trend_count_single" : "trend_count_multiple", { count: tag.threadCount })}
            </AppText>
          </Pressable>
        )) : (
          <AppText tone="secondary">{t("search_trends_empty")}</AppText>
        )}
      </View>
    </>
  );
}

export function CommunitySearchSkeleton({ label }: { label: string }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityLiveRegion="polite" style={styles.skeleton}>
      {[0, 1, 2].map((index) => (
        <View key={index} style={styles.skeletonRow}>
          <Skeleton width={36} height={36} borderRadius={18} />
          <View style={styles.skeletonLines}>
            <Skeleton width="55%" height={12} />
            <Skeleton width="84%" height={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  recent: { flexDirection: "row", alignItems: "center" },
  query: { flexShrink: 1 },
  skeleton: { gap: 8 },
  skeletonRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  skeletonLines: { flex: 1, gap: 8 },
});
