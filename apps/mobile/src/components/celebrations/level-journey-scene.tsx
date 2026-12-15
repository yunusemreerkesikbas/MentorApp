import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import { getJourneyLevelByTier } from "@mentor/core";
import type { CommunityLevelView, JourneyLevelCelebrationView } from "@mentor/types";
import { levelArt } from "../../lib/art.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { Button } from "../ui/button.js";
import { EASE_OUT } from "../ui/motion.js";
import { AppText } from "../ui/text.js";
import { adjacentTier, DROP_MS, REACH_MS, SETTLE_MS, SWEEP, SWEEP_MS } from "./journey-motion.js";
import { JourneySpotlight, stage } from "./journey-spotlight.js";

const LAST_TIER = Object.keys(levelArt).length;
type Props = {
  level: CommunityLevelView | JourneyLevelCelebrationView;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
};

export function LevelJourneyScene({ level, onClose, busy, error }: Props) {
  const t = useTranslations("celebration");
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const spacing = Math.min(width * 0.39, 200);
  const rigHeight = Math.max(260, Math.min(height * 0.56, 520));
  const size = Math.min(spacing * 1.24, rigHeight * 0.52, 220);
  const [tier, setTier] = useState(level.tier);
  const position = useSharedValue(level.tier);
  const aim = useSharedValue(still ? 0.5 : SWEEP[0]!);
  const reveal = useSharedValue(still ? 1 : 0);
  const { key } = getJourneyLevelByTier(tier);
  const celebration = "kind" in level;
  const locked = tier > level.tier;

  useEffect(() => {
    if (still) return;
    const beat = SWEEP_MS / (SWEEP.length - 1);
    aim.set(withDelay(DROP_MS, withSequence(...SWEEP.slice(1).map(x => withTiming(x, { duration: beat })))));
    reveal.set(withDelay(DROP_MS + beat / 2, withTiming(1, { duration: 650, easing: EASE_OUT })));
  }, [aim, reveal, still]);

  function move(direction: -1 | 1) {
    const next = adjacentTier(tier, direction, LAST_TIER);
    if (next === tier) return;
    haptics.selection();
    setTier(next);
    reveal.set(1);
    if (still) {
      position.set(next);
      return;
    }
    aim.set(withSequence(
      withTiming(0.5 + direction * 0.42, { duration: REACH_MS }),
      withTiming(0.5, { duration: SETTLE_MS }),
    ));
    position.set(withDelay(REACH_MS, withTiming(next, { duration: SETTLE_MS, easing: EASE_OUT })));
  }

  const pan = usePanGesture({
    activeOffsetX: [-18, 18],
    failOffsetY: [-16, 16],
    onUpdate: (event) => {
      "worklet";
      if (still) return;
      reveal.set(1);
      aim.set(Math.max(0.08, Math.min(0.92, event.x / width)));
    },
    onDeactivate: (event) => {
      "worklet";
      if (!still) aim.set(withTiming(0.5, { duration: SETTLE_MS }));
      if (!event.canceled && Math.abs(event.translationX) >= 48) {
        scheduleOnRN(move, event.translationX < 0 ? 1 : -1);
      }
    },
  });
  const entrance = useAnimatedStyle(() => ({
    opacity: reveal.get(), transform: [{ translateY: (1 - reveal.get()) * 28 }],
  }));
  const exit = busy ? undefined : onClose;
  return (
    <Modal visible animationType={still ? "none" : "fade"} statusBarTranslucent onRequestClose={exit}>
      <GestureHandlerRootView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <GestureDetector gesture={pan}>
            <View style={[styles.stage, { height: rigHeight }]}>
              <JourneySpotlight aim={aim} height={rigHeight} still={still} />
              <Animated.View style={[styles.row, { bottom: rigHeight * 0.31 - size / 2, height: size }, entrance]}>
                {[-2, -1, 0, 1, 2].map(offset => {
                  const value = tier + offset;
                  if (value < 1 || value > LAST_TIER) return null;
                  return (
                    <Badge key={value} tier={value} position={position} aim={aim} size={size}
                      spacing={spacing} locked={value > level.tier} current={value === level.tier} />
                  );
                })}
                {([-1, 1] as const).map(direction => {
                  const target = adjacentTier(tier, direction, LAST_TIER);
                  if (target === tier) return null;
                  const name = t(`level_${getJourneyLevelByTier(target).key}_name`);
                  return (
                    <Pressable key={direction} accessibilityRole="button"
                      accessibilityLabel={`${t(direction < 0 ? "level_replay_previous" : "level_replay_next")}, ${name}`}
                      onPress={() => move(direction)}
                      style={[styles.target, { width: spacing * 0.53, transform: [{ translateX: direction * spacing }] }]} />
                  );
                })}
              </Animated.View>
            </View>
          </GestureDetector>
          <Animated.View style={[styles.copy, entrance]}>
            <AppText style={styles.eyebrow}>
              {celebration && level.kind === "LEVEL_UP" && tier === level.tier ? t("level_up_eyebrow") : t("level_intro_eyebrow")}
            </AppText>
            <Animated.View key={tier} entering={still ? undefined : FadeIn.delay(REACH_MS).duration(SETTLE_MS)}
              accessibilityLiveRegion="polite">
              <AppText style={styles.title}>{t("level_title", { tier, name: t(`level_${key}_name`) })}</AppText>
              {tier === level.tier && !celebration && <AppText style={styles.current}>{t("level_replay_current")}</AppText>}
              <AppText style={styles.story}>{locked ? t("level_replay_locked") : t(`level_${key}_story`)}</AppText>
            </Animated.View>
            <View style={styles.steps} accessible={false}>
              {Array.from({ length: LAST_TIER }, (_, index) => (
                <View key={index} style={[styles.dot, index + 1 <= level.tier && styles.earned, index + 1 === tier && styles.selected]} />
              ))}
            </View>
          </Animated.View>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
            {error && <AppText accessibilityRole="alert" style={styles.story}>{error}</AppText>}
            <Button label={t(celebration ? "level_continue" : "level_replay_done")} onPress={onClose} loading={busy} />
          </View>
        </ScrollView>
        {!celebration && (
          <Pressable accessibilityRole="button" accessibilityLabel={t("close")} onPress={exit}
            style={[styles.close, { top: insets.top + 8 }]}>
            <CloseCircleIcon size={28} color={stage.ink} />
          </Pressable>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

function Badge({ tier, position, aim, size, spacing, locked, current }: {
  tier: number; position: SharedValue<number>; aim: SharedValue<number>;
  size: number; spacing: number; locked: boolean; current: boolean;
}) {
  const lighting = useAnimatedStyle(() => {
    const offset = tier - position.get();
    const distance = Math.min(1, Math.abs(offset));
    const delta = aim.get() - 0.5 - offset * 0.42;
    const intensity = Math.max(0, 1 - 4 * delta * delta);
    return {
      opacity: (0.32 + intensity * 0.68) * Math.max(0, Math.min(1, 2 - Math.abs(offset))),
      transform: [
        { translateX: offset * spacing }, { translateY: distance * size * 0.09 },
        { perspective: 800 }, { rotateY: `${delta * 26}deg` }, { scale: 1 - distance * 0.64 },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.badge, { width: size, height: size, borderRadius: size / 2 },
      current && styles.ring, lighting]}>
      <Image source={levelArt[getJourneyLevelByTier(tier).key]} contentFit="cover" accessible={false}
        style={[StyleSheet.absoluteFill, locked && styles.locked]} />
      {locked && (
        <Svg width="36%" height="36%" viewBox="0 0 24 24">
          <Path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z" strokeWidth="2"
            stroke={stage.ink} fill={stage.surface} strokeLinejoin="round" />
        </Svg>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: stage.ground },
  content: { flexGrow: 1, alignItems: "center" },
  stage: { width: "100%", alignItems: "center", overflow: "hidden" },
  row: { position: "absolute", width: "100%", alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", overflow: "hidden", backgroundColor: stage.surface, alignItems: "center", justifyContent: "center" },
  locked: { opacity: 0.35 },
  ring: { borderWidth: 3, borderColor: stage.beam },
  target: { position: "absolute", height: "64%" },
  close: { position: "absolute", right: 12, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  copy: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
  eyebrow: { color: stage.beam, fontSize: 14, fontWeight: "800" },
  title: { textAlign: "center", color: stage.ink, fontSize: 28, lineHeight: 34, fontWeight: "800" },
  current: { textAlign: "center", marginTop: 6, color: stage.ring, fontSize: 13, fontWeight: "800" },
  story: { textAlign: "center", marginTop: 10, color: stage.body, fontSize: 16, lineHeight: 23 },
  steps: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 16 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: stage.secondary, opacity: 0.4 },
  earned: { backgroundColor: stage.ring, opacity: 1 },
  selected: { width: 20, backgroundColor: stage.beam, opacity: 1 },
  footer: { width: "100%", maxWidth: 420, paddingHorizontal: 20, gap: 12 },
});
