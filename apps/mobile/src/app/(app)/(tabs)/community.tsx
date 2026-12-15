import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue } from "react-native-reanimated";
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
import { COMMUNITY_TABS, communityTabAt, DEFAULT_FEED_FILTER, type CommunityTab } from "../../../lib/community-discovery.js";
import { tabBarClearance } from "../../../lib/layout.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

const TITLE_HEIGHT = 52;
/** 44 to touch plus the hairline under it. */
const TABS_HEIGHT = 45;

function usePageScroll() {
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    y.value = Math.min(Math.max(event.contentOffset.y, 0), TITLE_HEIGHT);
  });
  return { y, onScroll };
}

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
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const bindPager = useCallback((view: ScrollViewInstance | null) => { pager.current = view; }, []);
  const reduced = useReducedMotion();
  const animateNext = useRef(false);
  const { y: feedY, onScroll: feedScroll } = usePageScroll();
  const { y: tablesY, onScroll: tablesScroll } = usePageScroll();
  const { y: leagueY, onScroll: leagueScroll } = usePageScroll();

  // Only animate taps. A swipe has already settled, and rotation and links should snap.
  useLayoutEffect(() => {
    pager.current?.scrollTo({ x: COMMUNITY_TABS.indexOf(tab) * width, animated: animateNext.current });
    animateNext.current = false;
  }, [tab, width]);

  // A link's tab or tag is used once and then cleared, so the same link works a second time.
  useEffect(() => {
    if (!params.tab && !params.tag) return;
    if (params.tag && (params.tag !== filter.tag || filter.content !== DEFAULT_FEED_FILTER.content || filter.rank !== DEFAULT_FEED_FILTER.rank)) {
      feedY.value = 0;
      setFilter({ ...DEFAULT_FEED_FILTER, tag: params.tag });
    }
    setTab(params.tag ? "feed" : COMMUNITY_TABS.find((id) => id === params.tab) ?? "feed");
    router.setParams({ tab: undefined, tag: undefined });
  }, [params.tab, params.tag, router, feedY, filter]);

  function openTab(next: CommunityTab) {
    if (tab === next) return;
    animateNext.current = !reduced;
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

  // Blend the three title offsets during the swipe so a collapsed title never snaps open.
  const position = useSharedValue(0);
  const onPageScroll = useAnimatedScrollHandler((event) => {
    position.value = event.contentOffset.x / width;
  });
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -interpolate(position.value, [0, 1, 2], [feedY.value, tablesY.value, leagueY.value]) }],
  }));
  const scroll: Omit<TabScroll, "onScroll"> = {
    refreshing, onRefresh: () => void refresh(),
    top: TITLE_HEIGHT + TABS_HEIGHT, bottom: tabBarClearance(insets.bottom),
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={styles.viewport}>
        <Animated.ScrollView ref={bindPager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
          onScroll={onPageScroll} scrollEventThrottle={16}
          onMomentumScrollEnd={({ nativeEvent }) => setTab(communityTabAt(nativeEvent.contentOffset.x, width))}>
          {COMMUNITY_TABS.map((page) => (
            <View key={page} style={{ width }} accessibilityElementsHidden={page !== tab}
              importantForAccessibility={page === tab ? "auto" : "no-hide-descendants"}>
              {page === "feed" ? (
                <CommunityFeedView scroll={{ ...scroll, onScroll: feedScroll }} filter={filter} onOpenTables={() => openTab("tables")}
                  onFilter={(next) => { feedY.value = 0; setFilter(next); }} />
              ) : (
                <CommunityTabScroll scroll={{ ...scroll, onScroll: page === "tables" ? tablesScroll : leagueScroll }}>
                  {page === "tables" ? <TablesView active={tab === page} /> : <LeaderboardView active={tab === page} />}
                </CommunityTabScroll>
              )}
            </View>
          ))}
        </Animated.ScrollView>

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
