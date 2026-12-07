import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { art } from "../../lib/art.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { EASE_OUT } from "../ui/motion.js";

/**
 * The scene lives beside the header so its touch targets can extend over the page.
 */
export const THEME_LAMP_SIZE = 44;
const SCENE = { width: 82, height: 104, hangOffset: 10 } as const;
const SHADE = { width: 35, centreX: 59, top: 6 } as const;
const CORD_LENGTH = 28;
/** The shade art is 320x282 with the painted lamp filling its width. */
const SHADE_HEIGHT = Math.round((SHADE.width * 282) / 320);
/** The owl sprites are 320 square; the body is about three quarters of the frame. */
const OWL_FRAME = 64;
const PULL_DISTANCE = 7;

export function ThemeLamp({ top, right }: { top: number; right: number }) {
  const { mode, palette, setThemePreference } = useThemeTokens();
  const t = useTranslations("nav");
  const reduced = useReducedMotion();
  const pull = useSharedValue(0);
  const cordStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pull.get() * PULL_DISTANCE }],
  }));
  const restStyle = useAnimatedStyle(() => ({ opacity: pull.get() > 0.02 ? 0 : 1 }));
  const reachStyle = useAnimatedStyle(() => ({ opacity: pull.get() > 0.02 ? 1 : 0 }));

  const toggle = () => {
    haptics.selection();
    if (!reduced) {
      cancelAnimation(pull);
      pull.set(0);
      pull.set(withSequence(
        withTiming(1, { duration: 140, easing: EASE_OUT }),
        withSpring(0, { duration: 240, dampingRatio: 1, overshootClamping: true }),
      ));
    }
    setThemePreference(mode === "dark" ? "light" : "dark");
  };

  const cordTop = SHADE.top + SHADE_HEIGHT - 2;

  return (
    <View pointerEvents="box-none" style={[styles.scene, { top: top - SCENE.hangOffset, right }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mode === "dark" ? t("theme_to_light") : t("theme_to_dark")}
        onPress={toggle}
        hitSlop={4}
        style={styles.lampTarget}
      />
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={toggle}
        style={styles.owl}
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.owl, restStyle]}>
          <Image source={art.puhuLampRest} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Animated.View>
        <Animated.View style={[styles.owl, reachStyle]}>
          <Image source={art.puhuLampReach} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Animated.View>
        <Animated.View
          style={[
            styles.cord,
            { top: cordTop, left: SHADE.centreX - 0.75 },
            cordStyle,
          ]}
        >
          <View style={[styles.cordLine, { backgroundColor: palette.muted }]} />
          <View style={[styles.cordKnob, { backgroundColor: palette.muted }]} />
        </Animated.View>
        <Image
          source={art.lampShade}
          style={[styles.shade, { left: SHADE.centreX - SHADE.width / 2, top: SHADE.top }]}
          contentFit="contain"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lampTarget: {
    position: "absolute",
    right: 0,
    top: SCENE.hangOffset,
    width: THEME_LAMP_SIZE,
    height: THEME_LAMP_SIZE,
  },
  scene: {
    position: "absolute",
    width: SCENE.width,
    height: SCENE.height,
    zIndex: 3,
  },
  shade: {
    position: "absolute",
    width: SHADE.width,
    height: SHADE_HEIGHT,
  },
  cord: {
    position: "absolute",
    alignItems: "center",
  },
  cordLine: {
    width: 1.5,
    height: CORD_LENGTH,
  },
  cordKnob: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  owl: {
    position: "absolute",
    left: 0,
    bottom: 0,
    width: OWL_FRAME,
    height: OWL_FRAME,
  },
});
