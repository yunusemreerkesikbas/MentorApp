import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookmarkIcon } from "@solar-icons/react-native/linear/bookmark";
import { MagnifierIcon } from "@solar-icons/react-native/linear/magnifier";
import { useQueryClient } from "@tanstack/react-query";
import { CommunityFeedView } from "../../../components/community/community-feed-view.js";
import { CommunityTabScroll, type TabScroll } from "../../../components/community/community-tab-scroll.js";
import { LeaderboardView } from "../../../components/community/leaderboard-view.js";
import { TablesView } from "../../../components/community/tables-view.js";
import { NotificationBell } from "../../../components/navigation/notification-bell.js";
import { AppText, SlidingTabs } from "../../../components/ui/index.js";
import { DEFAULT_FEED_FILTER } from "../../../lib/community-discovery.js";
import { tabBarClearance } from "../../../lib/layout.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

const TABS = ["feed", "tables", "league"] as const;
type CommunityTab = (typeof TABS)[number];

const TITLE_HEIGHT = 52;
/** 44 to touch plus the hairline under it. */
const TABS_HEIGHT = 45;

/** Topluluk: one bar (no app header here), three tabs. Scrolling slides the title away, the tabs stay. */
export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string; tag?: string }>();
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const [tab, setTab] = useState<CommunityTab>("feed");
  const [filter, setFilter] = useState(DEFAULT_FEED_FILTER);
  const [refreshing, setRefreshing] = useState(false);
  const scrollY = useSharedValue(0);

  // A link's tab or tag is used once and then cleared, so the same link works a second time.
  useEffect(() => {
    if (!params.tab && !params.tag) return;
    scrollY.value = 0;
    if (params.tag) setFilter({ ...DEFAULT_FEED_FILTER, tag: params.tag });
    setTab(params.tag ? "feed" : TABS.find((id) => id === params.tab) ?? "feed");
    router.setParams({ tab: undefined, tag: undefined });
  }, [params.tab, params.tag, router, scrollY]);

  function openTab(next: CommunityTab) {
    scrollY.value = 0;
    setTab(next);
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([["forum"], ["community"], ["study-rooms"], ["coaching", "focusing"]]
        .map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    } finally {
      setRefreshing(false);
    }
  }

  const onScroll = useAnimatedScrollHandler((event) => { scrollY.value = event.contentOffset.y; });
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(Math.max(scrollY.value, 0), TITLE_HEIGHT) }],
  }));
  const scroll: TabScroll = {
    onScroll, refreshing, onRefresh: () => void refresh(),
    top: TITLE_HEIGHT + TABS_HEIGHT, bottom: tabBarClearance(insets.bottom),
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={styles.viewport}>
        {tab === "feed" ? (
          <CommunityFeedView scroll={scroll} filter={filter} onOpenTables={() => openTab("tables")}
            onFilter={(next) => { scrollY.value = 0; setFilter(next); }} />
        ) : (
          <CommunityTabScroll key={tab} scroll={scroll}>
            {tab === "tables" ? <TablesView /> : <LeaderboardView />}
          </CommunityTabScroll>
        )}

        <Animated.View style={[styles.bar, { backgroundColor: palette.bg }, barStyle]}>
          <View style={styles.titleRow}>
            <AppText accessibilityRole="header" numberOfLines={1} style={styles.title}>{t("title")}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={t("search_cta")} onPress={() => router.push("/(app)/community-search")} style={styles.icon}>
              <MagnifierIcon size={22} color={palette.main} strokeWidth={1.75} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("saved_cta")} onPress={() => router.push("/(app)/community-saved")} style={styles.icon}>
              <BookmarkIcon size={22} color={palette.main} strokeWidth={1.75} />
            </Pressable>
            <NotificationBell ground={palette.bg} />
          </View>
          <SlidingTabs variant="underline" fill accessibilityLabel={t("title")} value={tab} onChange={openTab}
            items={[{ id: "feed", label: t("tab_feed") }, { id: "tables", label: t("tab_rooms") }, { id: "league", label: t("tab_league") }]} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  viewport: { flex: 1, overflow: "hidden" },
  bar: { position: "absolute", top: 0, left: 0, right: 0 },
  titleRow: { height: TITLE_HEIGHT, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 8 },
  title: { flex: 1, fontSize: 23, lineHeight: 29, fontWeight: "800" },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
