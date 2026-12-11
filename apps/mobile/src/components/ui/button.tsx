import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { haptics } from "../../lib/haptics.js";
import { PRESS_DURATION_MS } from "../../lib/sheet-motion.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { EASE_OUT } from "./motion.js";
import { AppText } from "./text.js";

export type ButtonVariant = "primary" | "secondary" | "danger";

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Play-ledge tactile CTA button (`DESIGN.md` §1 Rule 2 & §6):
 * - Primary: sky-blue (`#55ACEE`) fill, `4px` `--cta-play-edge` bottom ledge, deep navy ink (`#0F2233`).
 * - Secondary: solid surface fill, `1px` border + `2px` bottom ledge.
 * - Minimum 48dp touch height, continuous corners, haptic punctuation on press-in.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { palette, radii, touchTargets, ledge, space } = useThemeTokens();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const depressY = useSharedValue(0);
  const isInteractive = !disabled && !loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: depressY.get() }],
  }));

  const colors =
    variant === "primary"
      ? {
          bg: palette.ctaPlayBg,
          edge: palette.ctaPlayEdge,
          ink: palette.ctaPlayInk,
          borderWidth: 0,
          bottomWidth: ledge.primaryBottomWidth,
        }
      : variant === "danger"
        ? {
            bg: palette.danger,
            edge: palette.dangerEdge,
            ink: palette.dangerInk,
            borderWidth: 0,
            bottomWidth: ledge.primaryBottomWidth,
          }
        : {
            bg: palette.surface,
            edge: palette.border,
            ink: palette.main,
            borderWidth: 1,
            bottomWidth: ledge.secondaryBottomWidth,
          };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      disabled={!isInteractive}
      pressRetentionOffset={16}
      onPressIn={() => {
        if (!isInteractive) return;
        setPressed(true);
        haptics.lightImpact();
        depressY.set(
          reduced
            ? ledge.pressTranslateY
            : withTiming(ledge.pressTranslateY, { duration: PRESS_DURATION_MS, easing: EASE_OUT }),
        );
      }}
      onPressOut={() => {
        setPressed(false);
        depressY.set(
          reduced ? 0 : withTiming(0, { duration: PRESS_DURATION_MS, easing: EASE_OUT }),
        );
      }}
      onPress={onPress}
      style={style}
    >
      <Animated.View
        style={[
          styles.base,
          {
            minHeight: touchTargets.comfortable,
            borderRadius: radii.button,
            paddingHorizontal: space.xl,
            backgroundColor: colors.bg,
            borderColor: colors.edge,
            borderWidth: colors.borderWidth,
            borderBottomWidth: pressed ? Math.max(1, colors.bottomWidth - 2) : colors.bottomWidth,
            opacity: disabled ? 0.55 : 1,
          },
          animatedStyle,
        ]}
      >
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.ink} />
          ) : (
            <AppText
              variant="cardTitle"
              numberOfLines={1}
              style={{ color: colors.ink }}
            >
              {label}
            </AppText>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    justifyContent: "center",
    alignItems: "center",
    borderCurve: "continuous",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
