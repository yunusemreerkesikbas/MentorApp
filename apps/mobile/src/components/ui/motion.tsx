import { useMemo, type ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { haptics } from "../../lib/haptics.js";
import { clampStaggerDelay, PRESS_DURATION_MS, PRESS_SCALE } from "../../lib/sheet-motion.js";

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

export const SHEET_OPEN_SPRING = {
  duration: 300,
  dampingRatio: 0.85,
  reduceMotion: ReduceMotion.System,
} as const;

export const SHEET_SNAP_BACK_SPRING = {
  duration: 320,
  dampingRatio: 0.82,
  reduceMotion: ReduceMotion.System,
} as const;

export const SHEET_DISMISS_SPRING = {
  duration: 260,
  dampingRatio: 1,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
} as const;

export interface PressableScaleProps extends Omit<PressableProps, "style"> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scale?: number;
  haptic?: "light" | "selection" | "none";
}

/**
 * Tactile press scale on the UI thread (`120ms`, `0.97` default), skipping transform under reduced motion.
 */
export function PressableScale({
  children,
  style,
  scale = PRESS_SCALE,
  haptic = "none",
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const sv = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sv.get() }],
  }));

  return (
    <Pressable
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(event) => {
        if (!disabled) {
          if (haptic === "light") haptics.lightImpact();
          else if (haptic === "selection") haptics.selection();
          if (!reduced) {
            sv.set(withTiming(scale, { duration: PRESS_DURATION_MS, easing: EASE_OUT }));
          }
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduced) {
          sv.set(withTiming(1, { duration: PRESS_DURATION_MS, easing: EASE_OUT }));
        }
        onPressOut?.(event);
      }}
      {...rest}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

/**
 * Non-virtualized section entrance with clamped stagger (`DESIGN.md` §9 Content tier).
 */
export function StaggerReveal({
  index,
  children,
  style,
}: {
  index: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const entering = useMemo(
    () =>
      reduced
        ? FadeIn.duration(140)
        : FadeInDown.duration(240).delay(clampStaggerDelay(index)).easing(EASE_OUT),
    [index, reduced],
  );

  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}
