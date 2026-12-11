import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useReducedMotion } from "react-native-reanimated";
import { premiumMomentArt } from "../../lib/art.js";
import { SceneShell } from "./scene-shell.js";

type T = (key: string, params?: Record<string, string | number>) => string;

const ART = 230;

/**
 * Premium opened: masked Puhu flies through a round window in the night sky. The loop's navy
 * matches the stage, so the circle reads as a porthole rather than a pasted video. Reduced
 * motion and a player error keep its first frame.
 */
export function PremiumStartScene({ t, onClose }: { t: T; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const still = reduceMotion || failed;
  const player = useVideoPlayer(still ? null : premiumMomentArt.flightLoop, (created) => {
    created.muted = true;
    created.loop = true;
    created.play();
  });

  useEffect(() => {
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next === "error") setFailed(true);
    });
    return () => status.remove();
  }, [player]);

  return (
    <SceneShell
      art={
        <View style={styles.window}>
          <Image source={premiumMomentArt.flightPoster} style={StyleSheet.absoluteFill} contentFit="cover" />
          {still ? null : (
            <VideoView
              player={player}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              nativeControls={false}
              // A surface view punches through the Modal on Android (see the chest scene).
              surfaceType="textureView"
            />
          )}
        </View>
      }
      eyebrow={t("startEyebrow")}
      title={t("startTitle")}
      body={t("startBody")}
      cta={t("startCta")}
      onContinue={onClose}
    />
  );
}

/** Renewal switched off; Premium still runs to the end of the period. */
export function PremiumCancelScene({ t, until, onClose }: { t: T; until: string | null; onClose: () => void }) {
  return (
    <SceneShell
      quiet
      art={<Image source={premiumMomentArt.cancel} style={styles.puhu} contentFit="contain" />}
      eyebrow={t("cancelEyebrow")}
      title={until ? t("cancelTitle", { date: until }) : t("cancelTitleNoDate")}
      body={t("cancelBody")}
      cta={t("cancelCta")}
      onContinue={onClose}
    />
  );
}

/** Premium ended. The way back is offered once, with a plain way to say no. */
export function PremiumEndScene({
  t,
  canSell,
  onBack,
  onClose,
}: {
  t: T;
  canSell: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  return (
    <SceneShell
      quiet
      art={<Image source={premiumMomentArt.end} style={styles.puhu} contentFit="contain" />}
      eyebrow={t("endEyebrow")}
      title={t("endTitle")}
      body={t("endBody")}
      cta={canSell ? t("endCta") : t("endOk")}
      onContinue={canSell ? onBack : onClose}
      secondaryLabel={canSell ? t("endLater") : undefined}
      onSecondary={canSell ? onClose : undefined}
    />
  );
}

const styles = StyleSheet.create({
  window: {
    width: ART,
    height: ART,
    borderRadius: ART / 2,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(124, 196, 255, 0.45)",
  },
  puhu: { width: ART, height: ART },
});
