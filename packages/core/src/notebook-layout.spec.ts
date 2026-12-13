import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NotebookPageItem } from "@mentor/types";
import { NOTEBOOK_PAGE_CANVAS } from "@mentor/types";
import {
  centredAt,
  createNoteItem,
  createStickerItem,
  ENTRY_HEIGHT,
  ENTRY_LEFT,
  ENTRY_WIDTH,
  entrySlot,
} from "../dist/notebook-layout.js";

function entryItem(
  index: number,
  placement: { y?: number; height?: number } = {},
): NotebookPageItem {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
    kind: "entry",
    entryId: `11111111-1111-4111-8111-11111111111${index}`,
    x: ENTRY_LEFT,
    y: placement.y ?? 0,
    width: ENTRY_WIDTH,
    height: placement.height ?? 100,
    rotation: 0,
    opacity: 1,
    z: index,
  };
}

const sticker: NotebookPageItem = {
  id: "22222222-2222-4222-8222-222222222222",
  kind: "sticker",
  asset: "STAR",
  x: 0,
  y: 0,
  width: 80,
  height: 80,
  rotation: 0,
  opacity: 1,
  z: 9,
};

describe("entrySlot", () => {
  it("puts the first card at the top of an empty page", () => {
    const slot = entrySlot([]);
    assert.ok(slot.y < ENTRY_HEIGHT);
    assert.equal(slot.z, 1);
  });

  it("starts below where the last card actually ends", () => {
    // Not `count × fixed step`: once cards are sized from their own photos the heights differ, and
    // a fixed step overlaps the tall ones while leaving a hole under the short ones.
    const tall = entryItem(1, { y: 90, height: 420 });
    assert.ok(entrySlot([tall]).y > tall.y + tall.height);

    const short = entryItem(1, { y: 90, height: 180 });
    assert.ok(entrySlot([short]).y < entrySlot([tall]).y);
  });

  it("gives a photo the card its own ratio, never a cropped-to-fit box", () => {
    // The bars in the notebook came from clamping the height alone, which changed the box's shape
    // and left `object-contain` a gap to fill.
    for (const aspect of [0.5, 0.75, 1, 1.6, 3]) {
      const slot = entrySlot([], aspect);
      assert.ok(Math.abs(slot.width / slot.height - aspect) < 0.05);
    }
  });

  it("scales a very tall photo down instead of squashing it", () => {
    const slot = entrySlot([], 0.4);
    assert.ok(slot.height <= 420);
    assert.ok(slot.width < ENTRY_WIDTH);
    assert.ok(Math.abs(slot.width / slot.height - 0.4) < 0.05);
  });

  it("centres a card narrower than the writing area", () => {
    const narrow = entrySlot([], 0.4);
    const full = entrySlot([], 1.6);
    assert.ok(narrow.x > full.x);
    assert.ok(narrow.x + narrow.width < full.x + full.width);
  });

  it("keeps a text-only card on the fixed shape — it has no ratio to follow", () => {
    const slot = entrySlot([]);
    assert.equal(slot.height, ENTRY_HEIGHT);
    assert.equal(slot.width, ENTRY_WIDTH);
  });

  it("counts only entry cards — stickers and notes never use up a slot", () => {
    assert.equal(entrySlot([sticker]).y, entrySlot([]).y);
  });

  it("stacks above whatever is on top, decoration included", () => {
    assert.equal(entrySlot([sticker]).z, sticker.z + 1);
  });

  it("never refuses a card: a crowded page takes it at the bottom, on the paper", () => {
    // "Bu sayfa doldu" while the facing page sat empty was the notebook deciding for the student.
    const crowded = Array.from({ length: 6 }, (_, i) =>
      entryItem(i, { y: 90 + i * 240, height: 200 }),
    );
    const slot = entrySlot(crowded);
    assert.ok(slot.y + slot.height <= NOTEBOOK_PAGE_CANVAS.height);
    assert.ok(slot.y > crowded[4]!.y);
  });

  it("fills a gap the student opened instead of stacking under the last card", () => {
    const top = entryItem(1, { y: 90, height: 300 });
    const bottom = entryItem(2, { y: 1100, height: 300 });
    const slot = entrySlot([top, bottom]);
    assert.ok(slot.y > top.y + top.height);
    assert.ok(slot.y + slot.height < bottom.y);
  });
});

describe("centredAt", () => {
  it("centres the item on the point", () => {
    assert.deepEqual(centredAt({ x: 500, y: 600 }, { width: 200, height: 100 }), {
      x: 400,
      y: 550,
    });
  });

  it("keeps the centre on the paper when the point is off it", () => {
    const placed = centredAt({ x: -300, y: 99999 }, { width: 200, height: 100 });
    assert.equal(placed.x, -100);
    assert.equal(placed.y, NOTEBOOK_PAGE_CANVAS.height - 50);
  });
});

describe("new stickers and notes", () => {
  it("land in the middle of the page, on top, under the id the caller gives", () => {
    const below = entryItem(3);
    for (const item of [createStickerItem("a", "STAR", [below]), createNoteItem("a", "Formül", [below])]) {
      assert.equal(item.id, "a");
      assert.equal(item.z, below.z + 1);
      assert.equal(item.x + item.width / 2, NOTEBOOK_PAGE_CANVAS.width / 2);
      assert.ok(Math.abs(item.y + item.height / 2 - NOTEBOOK_PAGE_CANVAS.height / 2) <= 1);
    }
  });
});
