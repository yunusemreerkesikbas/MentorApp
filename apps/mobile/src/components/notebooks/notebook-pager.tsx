import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, { withTiming, type EntryAnimationsValues } from "react-native-reanimated";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, PressableScale } from "../ui/index.js";

/** Web phone pager: ‹ where the book is open › — round paper buttons around a label pill. */
export function NotebookPager({ label, prev, next }: { label: string; prev: (() => void) | null; next: (() => void) | null }) {
  const t = useTranslations("notebooks");
  const { palette, space, touchTargets } = useThemeTokens();
  const round = (disabled: boolean) => ({ width: touchTargets.comfortable, height: touchTargets.comfortable, borderRadius: 999,
    alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: palette.surface, opacity: disabled ? 0.45 : 1, elevation: 4 });
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: space.sm }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={t("prevPage")} accessibilityState={{ disabled: !prev }} disabled={!prev}
        scale={0.94} haptic="selection" onPress={() => prev?.()} style={round(!prev)}>
        <AltArrowLeftIcon size={20} color={palette.main} />
      </PressableScale>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: space.md, borderRadius: 999,
        backgroundColor: palette.surface, elevation: 2 }}>
        <AppText variant="caption" tone="secondary">{label}</AppText>
      </View>
      <PressableScale accessibilityRole="button" accessibilityLabel={t("nextPage")} accessibilityState={{ disabled: !next }} disabled={!next}
        scale={0.94} haptic="selection" onPress={() => next?.()} style={round(!next)}>
        <AltArrowRightIcon size={20} color={palette.main} />
      </PressableScale>
    </View>
  );
}

/**
 * A leaf of the book that turns in from the side it comes from, tipping a little on its hinge
 * (D2-A: no curl). A horizontal swipe turns it too, where nothing on the leaf needs the finger.
 */
export function TurningLeaf({ turnKey, dir, still, swipe, onTurn, children }: {
  turnKey: string; dir: 1 | -1; still: boolean; swipe: boolean; onTurn: (dir: 1 | -1) => void; children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const pan = usePanGesture({
    enabled: swipe,
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    onDeactivate: (event) => {
      "worklet";
      if (event.canceled || Math.abs(event.translationX) < 60) return;
      scheduleOnRN(onTurn, event.translationX < 0 ? 1 : -1);
    },
  });
  const entering = (values: EntryAnimationsValues) => {
    "worklet";
    const from = dir * Math.min(width, values.targetWidth || width) * 0.6;
    return {
      initialValues: { opacity: 0.4, transform: [{ perspective: 1200 }, { translateX: from }, { rotateY: `${-dir * 14}deg` }] },
      animations: {
        opacity: withTiming(1, { duration: 280 }),
        transform: [{ perspective: 1200 }, { translateX: withTiming(0, { duration: 280 }) }, { rotateY: withTiming("0deg", { duration: 280 }) }],
      },
    };
  };
  return (
    <GestureDetector gesture={pan}>
      <Animated.View key={turnKey} entering={still ? undefined : entering} style={{ flex: 1 }}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
