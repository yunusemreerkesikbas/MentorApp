import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { VisionBoardItem } from "@mentor/types";
import { createSeedItems, createStickerItem, createTextItem } from "../dist/board-document.js";

const uid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

describe("createSeedItems", () => {
  it("gives the seeded title room for two lines", () => {
    const [title, where] = createSeedItems("Yazılım & Bilişim", "İstanbul Kent Üniversitesi · İstanbul");
    assert.equal(title!.width, 1200);
    assert.equal(title!.x, 210);
    assert.ok(title!.height >= Math.ceil(72 * 1.2 * 2));
    assert.equal(where!.width, 1200);
    assert.ok(where!.y >= title!.y + title!.height);
  });
});

describe("dropPosition", () => {
  it("drops a sticker on a seeded board clear of the goal lines", () => {
    const seed = createSeedItems("Yazılım & Bilişim", "İstanbul Kent Üniversitesi · İstanbul");
    const cap = createStickerItem(uid(9), "GRADCAP", seed);
    assert.deepEqual({ x: cap.x, y: cap.y }, { x: 720, y: 180 });
  });

  it("falls back to the stagger when every spot is taken", () => {
    const items: VisionBoardItem[] = [];
    for (const x of [0, 540, 1080]) {
      for (const y of [0, 360, 720]) {
        items.push({ ...createTextItem(uid(items.length + 1), "dolu", []), x, y, width: 600, height: 400 });
      }
    }
    const sticker = createStickerItem(uid(99), "STAR", items);
    assert.deepEqual({ x: sticker.x, y: sticker.y }, { x: 804, y: 534 });
  });
});
