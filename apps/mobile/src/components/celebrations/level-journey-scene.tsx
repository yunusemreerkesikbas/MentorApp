import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { getJourneyLevelByTier } from "@mentor/core";
import type { CommunityLevelView } from "@mentor/types";
import { levelArt } from "../../lib/art.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { PressableScale } from "../ui/motion.js";
import { SceneShell } from "./scene-shell.js";
import { LevelMedallion } from "./scenes.js";

const LAST_TIER = Object.keys(levelArt).length;
const ARROW_INK = "#F3F6FA";

/** Replays the journey from the student's level and lets them browse the rest of the ladder. */
export function LevelJourneyScene({ level, onClose }: {
  level: CommunityLevelView;
  onClose: () => void;
}) {
  const t = useTranslations("celebration");
  const reduceMotion = useReducedMotion();
  const [tier, setTier] = useState(level.tier);
  const { key } = getJourneyLevelByTier(tier);
  const name = t(`level_${key}_name`);

  function move(direction: -1 | 1) {
    setTier((current) => Math.min(LAST_TIER, Math.max(1, current + direction)));
  }

  return (
    <SceneShell
      art={(
        <View style={styles.gallery}>
          <Animated.View key={key} entering={reduceMotion ? undefined : FadeIn}>
            <LevelMedallion levelKey={key} />
          </Animated.View>
          <PressableScale accessibilityRole="button" accessibilityLabel={t("level_replay_previous")}
            accessibilityState={{ disabled: tier === 1 }} disabled={tier === 1} haptic="selection"
            style={[styles.arrow, styles.previous, tier === 1 && styles.disabled]} onPress={() => move(-1)}>
            <AltArrowLeftIcon size={22} color={ARROW_INK} />
          </PressableScale>
          <PressableScale accessibilityRole="button" accessibilityLabel={t("level_replay_next")}
            accessibilityState={{ disabled: tier === LAST_TIER }} disabled={tier === LAST_TIER} haptic="selection"
            style={[styles.arrow, styles.next, tier === LAST_TIER && styles.disabled]} onPress={() => move(1)}>
            <AltArrowRightIcon size={22} color={ARROW_INK} />
          </PressableScale>
        </View>
      )}
      eyebrow={t("level_intro_eyebrow")}
      title={t("level_title", { tier, name })}
      note={tier === level.tier ? t("level_replay_current") : tier > level.tier ? t("level_replay_locked") : undefined}
      body={t(`level_${key}_story`)}
      cta={t("level_replay_done")}
      onContinue={onClose}
      onClose={onClose}
      closeLabel={t("close")}
    />
  );
}

const styles = StyleSheet.create({
  gallery: { width: 276, alignItems: "center", justifyContent: "center" },
  arrow: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  previous: { left: 0 },
  next: { right: 0 },
  disabled: { opacity: 0.3 },
});
