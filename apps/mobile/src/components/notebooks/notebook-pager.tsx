import { useEffect, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { pageSwipe } from "../../lib/notebook-drag.js";
import { haptics } from "../../lib/haptics.js";
import { DESK_LIFT, SnugText, useDeskRoom } from "./desk-scene.js";
import { SceneButton } from "./scene-button.js";

/** Web phone pager: ‹ where the book is open ›. `onLabel` makes the name in the middle the short way to the contents. */
export function NotebookPager({ label, prev, next, onLabel }: {
  label: string; prev: (() => void) | null; next: (() => void) | null; onLabel?: (() => void) | null;
}) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  const room = useDeskRoom();
  const turn = (go: () => void) => () => { haptics.selection(); go(); };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: space.md }}>
      <SceneButton label={t("prevPage")} disabled={!prev} onPress={turn(() => prev?.())}><AltArrowLeftIcon size={22} color={room.chipInk} /></SceneButton>
      <Pressable accessibilityLiveRegion="polite" accessibilityRole={onLabel ? "button" : "text"} accessibilityHint={onLabel ? t("contentsOpen") : undefined}
        hitSlop={5} onPress={() => onLabel?.()}
        style={({ pressed }) => ({ flexShrink: 1, minHeight: 34, justifyContent: "center", paddingHorizontal: space.md, borderRadius: 999,
          backgroundColor: room.chip, boxShadow: DESK_LIFT, opacity: pressed && onLabel ? 0.8 : 1 })}>
        <SnugText numberOfLines={1} style={{ fontWeight: "700", color: "#5d5348" }}>{label}</SnugText>
      </Pressable>
      <SceneButton label={t("nextPage")} disabled={!next} onPress={turn(() => next?.())}><AltArrowRightIcon size={22} color={room.chipInk} /></SceneButton>
    </View>
  );
}

/**
 * 0 → 1 while a leaf turns in; `still` leaves it lying flat. A shared value and not `entering`, which stays
 * frozen half way when it starts during the screen's own transition.
 */
export function useLeafTurn(still: boolean) {
  const turn = useSharedValue(still ? 1 : 0);
  useEffect(() => { turn.set(withTiming(1, { duration: 280 })); }, [turn]);
  return turn;
}

type LeafProps = {
  /** The side it comes from; 0 for the leaf the book was opened on. */
  dir: 1 | -1 | 0; swipe: boolean; onTurn: (dir: 1 | -1) => void; children: ReactNode;
};

/**
 * A leaf of the book that turns in from the side it comes from, tipping a little on its hinge
 * (D2-A: no curl). A horizontal swipe turns it too, where nothing on the leaf needs the finger.
 */
export function TurningLeaf({ turn, dir, swipe, onTurn, children }: LeafProps & { turn: SharedValue<number> }) {
  const { width } = useWindowDimensions();
  const pan = usePanGesture({
    enabled: swipe,
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    onDeactivate: (event) => {
      "worklet";
      const direction = pageSwipe(event.translationX, event.translationY);
      if (!event.canceled && direction) scheduleOnRN(onTurn, direction);
    },
  });
  const turning = useAnimatedStyle(() => {
    const left = 1 - turn.get();
    return { opacity: 1 - left * 0.6, transform: [{ perspective: 1200 }, { translateX: dir * width * 0.6 * left }, { rotateY: `${-dir * 14 * left}deg` }] };
  });
  return <GestureDetector gesture={pan}><Animated.View style={[{ flex: 1 }, turning]}>{children}</Animated.View></GestureDetector>;
}

/** A leaf with nothing to wait for turns by itself; give it a `key` for every place in the book. */
export function BookLeaf({ still, ...leaf }: LeafProps & { still: boolean }) {
  return <TurningLeaf turn={useLeafTurn(still || leaf.dir === 0)} {...leaf} />;
}
