import { useEffect, useRef, useState } from "react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import type { WeeklyRecapAudioKey, WeeklyRecapStorySlide } from "@mentor/core";
import characterReveal from "../../../../web/public/audio/mixkit-shot-light-energy-flowing-2589.wav";
import digitalClouds from "../../../../web/public/audio/mixkit-digital-clouds-175.mp3";
import discover from "../../../../web/public/audio/mixkit-discover-587.mp3";
import funkeeMonkeee from "../../../../web/public/audio/mixkit-funkee-monkeee-1140.mp3";
import gimmeThatGroove from "../../../../web/public/audio/mixkit-gimme-that-groove-872.mp3";
import popTrack03 from "../../../../web/public/audio/mixkit-pop-track-03-729.mp3";
import { syncRecapTrack } from "./recap-track.js";

const tracks = {
  characterReveal, digitalClouds, discover, funkeeMonkeee, gimmeThatGroove, popTrack03,
} satisfies Record<WeeklyRecapAudioKey, number>;

/** Mount once per slide. The player is released on slide change or story exit. */
export function RecapAudio({ audio, elapsedMs, playing }: {
  audio: WeeklyRecapStorySlide["audio"];
  elapsedMs: number;
  playing: boolean;
}) {
  const player = useAudioPlayer(tracks[audio.key]);
  const { isLoaded } = useAudioPlayerStatus(player);
  // Android can report buffering during a seek. Only the first ready event starts a cue.
  const [ready, setReady] = useState(isLoaded);
  useEffect(() => { if (isLoaded) setReady(true); }, [isLoaded]);
  const elapsed = useRef(elapsedMs);
  useEffect(() => { elapsed.current = elapsedMs; }, [elapsedMs]);
  useEffect(() => {
    if (!ready) return;
    player.volume = 0.4;
    return syncRecapTrack(player, playing, audio.startSeconds, elapsed.current);
  }, [audio.startSeconds, ready, player, playing]);
  return null;
}
