import { useEffect } from "react";
import { type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { EASE_IN_OUT } from "./motion.js";

export interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Dimension-matched skeleton block (`DESIGN.md` §10) with gentle opacity pulse (disabled under reduced motion).
 */
export function Skeleton({
  width = "100%",
  height = 20,
  borderRadius,
  style,
}: SkeletonProps) {
  const { palette, radii } = useThemeTokens();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(opacity);
      opacity.set(1);
      return;
    }
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.55, { duration: 750, easing: EASE_IN_OUT }),
          withTiming(1, { duration: 750, easing: EASE_IN_OUT }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: borderRadius ?? radii.inner,
          backgroundColor: palette.surfaceAlt,
          borderCurve: "continuous",
        },
        style,
        pulseStyle,
      ]}
    />
  );
}
