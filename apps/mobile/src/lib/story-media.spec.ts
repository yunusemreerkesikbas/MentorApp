import assert from "node:assert/strict";
import { it } from "node:test";
import { syncRecapTrack } from "../components/recap/recap-track.ts";
import { adjacentTier } from "../components/celebrations/journey-motion.ts";

it("resumes a reused track at the slide cue plus elapsed story time", async () => {
  const calls: (number | string)[] = [];
  const player = {
    seekTo: async (time: number) => { calls.push(time); },
    play: () => calls.push("play"),
    pause: () => calls.push("pause"),
  };
  syncRecapTrack(player, true, 14, 1250);
  await Promise.resolve();
  syncRecapTrack(player, false, 14, 2000);
  assert.deepEqual(calls, [15.25, "play", "pause"]);
});

it("never starts an old slide after a late seek", async () => {
  let played = false;
  const cancel = syncRecapTrack({
    seekTo: async () => {}, play: () => { played = true; }, pause: () => {},
  }, true, 7, 0);
  cancel();
  await Promise.resolve();
  assert.equal(played, false);
});

it("keeps swipes within the level ladder", () => {
  assert.equal(adjacentTier(1, -1, 12), 1);
  assert.equal(adjacentTier(12, 1, 12), 12);
  assert.equal(adjacentTier(3, -1, 12), 2);
  assert.equal(adjacentTier(3, 1, 12), 4);
});
