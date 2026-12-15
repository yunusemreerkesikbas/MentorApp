import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { EASE_OUT } from "../ui/motion.js";
import { DROP_MS } from "./journey-motion.js";

// Native counterpart of .journey-spotlight-theme in @mentor/ui.
export const stage = {
  ground: "#08090c", surface: "#101218", ink: "#f6f6f7", body: "#d6d6da",
  secondary: "#9a9aa4", beam: "#fff4d6", edge: "#cfd8ec", ring: "#9ec8f0",
};

export function JourneySpotlight({ aim, height, still }: {
  aim: SharedValue<number>; height: number; still: boolean;
}) {
  const drop = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) drop.set(withTiming(1, { duration: DROP_MS, easing: EASE_OUT }));
  }, [drop, still]);
  const rig = useAnimatedStyle(() => ({
    opacity: drop.get(),
    transform: [
      { translateY: (drop.get() - 1) * height * 0.3 },
      { rotate: `${(0.5 - aim.get()) * 76}deg` },
    ],
  }));
  const light = useAnimatedStyle(() => ({
    opacity: interpolate(drop.get(), [0, 0.7, 1], [0, 0, 1]) * (1 - Math.abs(aim.get() - 0.5) * 0.9),
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.rig, { height, width: height }, rig]}>
      <Animated.View style={[StyleSheet.absoluteFill, light]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 400">
          <Defs>
            <LinearGradient id="cone" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0" stopColor={stage.beam} stopOpacity={0.85} />
              <Stop offset="0.35" stopColor={stage.beam} stopOpacity={0.24} />
              <Stop offset="1" stopColor={stage.edge} stopOpacity={0} />
            </LinearGradient>
            <RadialGradient id="pool">
              <Stop offset="0" stopColor={stage.beam} stopOpacity={0.44} />
              <Stop offset="1" stopColor={stage.edge} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d="M174 98 18 386H382L226 98Z" fill="url(#cone)" opacity={0.32} />
          <Path d="M176 98 54 386H346L224 98Z" fill="url(#cone)" />
          <Ellipse cx="200" cy="106" rx="74" ry="42" fill="url(#pool)" />
          <Ellipse cx="200" cy="379" rx="154" ry="19" fill="url(#pool)" />
        </Svg>
      </Animated.View>
      <Svg width="100%" height="100%" viewBox="0 0 400 400">
        <Defs>
          <LinearGradient id="metal">
            <Stop offset="0" stopColor={stage.surface} />
            <Stop offset="0.32" stopColor={stage.secondary} />
            <Stop offset="0.75" stopColor={stage.surface} />
            <Stop offset="1" stopColor={stage.secondary} />
          </LinearGradient>
        </Defs>
        <Path d="M200 -10V67" stroke={stage.secondary} strokeWidth="2" />
        <Path d="M191 77V66H209V77M171 99Q175 74 200 74T229 99Z" fill="url(#metal)" />
        <Ellipse cx="200" cy="99" rx="29" ry="5" fill={stage.beam} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rig: { position: "absolute", top: 0, transformOrigin: "top center" },
});
