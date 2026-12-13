import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, EASE_OUT } from "../ui/index.js";

/** One bare icon-and-word action under a post or reply: no pill, a 44dp target, an optional pop. */
export function RowAction({ icon, label, color, strong = false, pop = false, selected, disabled = false, accessibilityLabel, onPress }: {
  icon?: ReactNode;
  label?: string;
  color?: string;
  strong?: boolean;
  pop?: boolean;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { palette } = useThemeTokens();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  function press() {
    if (pop && !reduced) {
      scale.set(0.88);
      scale.set(withSequence(
        withTiming(1.12, { duration: 100, easing: EASE_OUT }),
        withSpring(1, { duration: 220, dampingRatio: 0.72, reduceMotion: ReduceMotion.System }),
      ));
    }
    onPress();
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }} disabled={disabled} onPress={press}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
      {icon ? <Animated.View style={iconStyle}>{icon}</Animated.View> : null}
      {label ? (
        <AppText tabularNums numberOfLines={1} style={[styles.label, { color: color ?? palette.secondary, fontWeight: strong ? "800" : "700" }]}>
          {label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { minWidth: 44, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  label: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
});
