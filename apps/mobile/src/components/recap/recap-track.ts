import type { AudioPlayer } from "expo-audio";

/** A rapid swipe, hold or mute can overtake a native seek. Only the latest request may play. */
export function syncRecapTrack(
  player: Pick<AudioPlayer, "seekTo" | "play" | "pause">,
  playing: boolean,
  startSeconds: number,
  elapsedMs: number,
) {
  let cancelled = false;
  if (!playing) player.pause();
  else {
    void player.seekTo(startSeconds + elapsedMs / 1000).then(() => {
      if (!cancelled) player.play();
    }).catch(() => {
      // A missing cue must never block the visual story.
    });
  }
  return () => { cancelled = true; };
}
