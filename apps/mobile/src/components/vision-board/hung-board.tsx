import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import type { VisionBoardDoc } from "@mentor/types";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BoardStage } from "./board-stage.js";

// The wallpaper's cord and nail (board-export.ts); objects, like the wood frame, so not theme colours.
const CORD = "#8a6a45";
const NAIL = "#9a7440";
/** The web's damped pendulum (hung-board-sway.ts): a swing every ~0.57 s, settled at about 1.3 s. */
const SWAY_SPRING = { stiffness: 120, damping: 4, mass: 1 };
/** Push in degrees per second; the first swing peaks at about a fifteenth of it. */
const KICK = { arrival: 42, tap: 22 };

/**
 * Swing the board from rest with a push. Reanimated starts no spring whose target is the current
 * value, and drops a velocity pointing away from the target, so a board at rest is first set a
 * hair off zero on the side opposite the push; the push then carries it through and it swings.
 */
function push(angle: SharedValue<number>, velocity: number) {
  if (angle.get() === 0) angle.set(-Math.sign(velocity) * 0.001);
  angle.set(withSpring(0, { ...SWAY_SPRING, velocity }));
}

let hung = false;
/** The editor saved a published board: the next sight of it on the panel is a fresh hanging. */
export function markBoardHung() {
  hung = true;
}

/**
 * The board hung from a nail on a patch of wall, as the web panel card shows it (web hung-board.tsx):
 * the cord meets the board 19% in from each side. It sways about the nail once when a freshly saved
 * board is first seen, and when tapped, toward the side the finger pushed.
 */
export function HungBoard({ doc, accessibilityLabel }: { doc: VisionBoardDoc; accessibilityLabel?: string }) {
  const { palette, radii } = useThemeTokens();
  const reduced = useReducedMotion();
  const angle = useSharedValue(0);
  const width = useSharedValue(0);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
  const nudge = (velocity: number) => {
    if (!reduced) push(angle, velocity);
  };
  // The panel stays mounted under the editor, so "first sight" is the screen regaining focus.
  useFocusEffect(useCallback(() => {
    if (!hung) return;
    hung = false;
    if (!reduced) push(angle, KICK.arrival);
  }, [reduced, angle]));
  return <Pressable accessibilityRole="image" accessibilityLabel={accessibilityLabel}
    onLayout={(event) => width.set(event.nativeEvent.layout.width)}
    // About a pivot at the top, positive rotation carries the bottom left: a push from the left is negative.
    onPress={(event) => nudge(event.nativeEvent.locationX < width.get() / 2 ? -KICK.tap : KICK.tap)}
    style={{ backgroundColor: palette.surfaceAlt, borderRadius: radii.card, paddingHorizontal: "7%", paddingTop: "4%", paddingBottom: "9%", overflow: "hidden" }}>
    <Animated.View style={[{ transformOrigin: "50% 1.6%" }, swing]}>
      <Svg width="100%" style={{ aspectRatio: 100 / 20 }} viewBox="0 0 100 20" aria-hidden>
        <Path d="M19 20 L50 2 L81 20" fill="none" stroke={CORD} strokeWidth={0.5} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={50} cy={2} r={1.35} fill={NAIL} />
      </Svg>
      <View style={{ boxShadow: "0px 6px 14px rgba(37, 73, 150, 0.22)" }}>
        <BoardStage doc={doc} />
      </View>
    </Animated.View>
  </Pressable>;
}
