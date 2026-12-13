import type { ReactNode } from "react";
import { RefreshControl } from "react-native";
import Animated, { type useAnimatedScrollHandler } from "react-native-reanimated";
import { useThemeTokens } from "../../providers/theme-provider.js";

/** What every Topluluk list needs to live under the sliding bar and over the tab bar. */
export type TabScroll = {
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  top: number;
  bottom: number;
  refreshing: boolean;
  onRefresh: () => void;
};

/** The plain scroller of Masalar and Lig. */
export function CommunityTabScroll({ scroll, children }: { scroll: TabScroll; children: ReactNode }) {
  const { palette } = useThemeTokens();
  return (
    <Animated.ScrollView onScroll={scroll.onScroll} contentContainerStyle={{ paddingTop: scroll.top, paddingBottom: scroll.bottom }}
      refreshControl={
        <RefreshControl refreshing={scroll.refreshing} onRefresh={scroll.onRefresh} progressViewOffset={scroll.top} tintColor={palette.playSelectedInk} />
      }>
      {children}
    </Animated.ScrollView>
  );
}
