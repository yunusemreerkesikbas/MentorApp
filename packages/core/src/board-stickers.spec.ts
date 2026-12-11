import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VISION_STICKERS } from "@mentor/types";
import { STICKER_GROUPS } from "../dist/board-stickers.js";

describe("STICKER_GROUPS", () => {
  it("puts every sticker in exactly one group", () => {
    const all = STICKER_GROUPS.flatMap((group) => group.stickers);
    assert.equal(all.length, new Set(all).size);
    assert.deepEqual([...all].sort(), [...VISION_STICKERS].sort());
  });

  it("keeps the group sizes", () => {
    assert.deepEqual(
      Object.fromEntries(STICKER_GROUPS.map((group) => [group.id, group.stickers.length])),
      { puhu: 15, paper: 22, shapes: 19, scenes: 13, objects: 8 },
    );
  });
});
