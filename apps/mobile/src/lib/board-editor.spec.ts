import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NotebookPageItem, VisionBoardItem, VisionDto } from "@mentor/types";
import { createStickerItem, createTextItem } from "@mentor/core/board-document";
import { boardReducer, initialBoardState } from "@mentor/core/board-reducer";
import {
  boardIsEmpty,
  cornerScale,
  editorBackStep,
  finishTextEdit,
  hitCorner,
  hitItem,
  normalizeRotation,
  scaleLimits,
  transformItem,
  wallpaperGeometry,
} from "./board-editor.ts";
import { openBoard } from "./vision-board-view.ts";

const uid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const box = (n: number, patch: Partial<VisionBoardItem>): VisionBoardItem =>
  ({ ...createTextItem(uid(n), `kutu ${n}`, []), rotation: 0, ...patch }) as VisionBoardItem;

const vision: VisionDto = { goalTitle: "Yazılım & Bilişim", targetCityCode: "34", targetCity: null,
  targetUniversityId: null, targetTitleId: null, targetInstitutionId: null, careerGroup: "YAZILIM",
  motivation: null, aiNote: null, board: null, createdAt: "", updatedAt: "",
  targetNames: { universityName: "İstanbul Kent Üniversitesi", cityName: "İstanbul", titleName: null, institutionName: null } };

describe("hitItem", () => {
  it("picks the top z", () => {
    const low = box(1, { x: 0, y: 0, width: 400, height: 400, z: 1 });
    const high = box(2, { x: 100, y: 100, width: 400, height: 400, z: 5 });
    assert.equal(hitItem([high, low], { x: 200, y: 200 }), high.id);
    assert.equal(hitItem([high, low], { x: 50, y: 50 }), low.id);
  });

  it("respects rotation", () => {
    const bar = box(1, { x: 600, y: 500, width: 400, height: 100, rotation: 90, z: 1 });
    const cx = 800, cy = 550;
    assert.equal(hitItem([bar], { x: cx, y: cy + 150 }), bar.id);
    assert.equal(hitItem([bar], { x: cx + 150, y: cy }), null);
  });

  it("finds nothing on an empty spot", () => {
    assert.equal(hitItem([box(1, { x: 0, y: 0, width: 10, height: 10 })], { x: 900, y: 900 }), null);
  });
});

describe("transformItem", () => {
  it("clamps a huge pinch to the schema", () => {
    const text = createTextItem(uid(1), "Hedef", []);
    const big = transformItem(text, { dx: 0, dy: 0, scale: 10, rotation: 0 });
    assert.equal(big.kind === "text" && big.size, 160);
    assert.equal(big.width, 1733);
    assert.equal(big.height, 400);
    const small = transformItem(text, { dx: 0, dy: 0, scale: 0.01, rotation: 0 });
    assert.equal(small.kind === "text" && small.size, 12);
    assert.equal(small.width, 130);
    assert.equal(small.height, 30);
  });

  it("keeps the centre while scaling", () => {
    const sticker = createStickerItem(uid(1), "STAR", []);
    const next = transformItem(sticker, { dx: 0, dy: 0, scale: 2, rotation: 0 });
    assert.equal(next.x + next.width / 2, sticker.x + sticker.width / 2);
    assert.equal(next.y + next.height / 2, sticker.y + sticker.height / 2);
  });

  it("moves and turns", () => {
    const sticker = { ...createStickerItem(uid(1), "STAR", []), rotation: 170 };
    const next = transformItem(sticker, { dx: 30, dy: -20, scale: 1, rotation: 30 });
    assert.equal(next.x, sticker.x + 30);
    assert.equal(next.y, sticker.y - 20);
    assert.equal(next.rotation, -160);
  });
});

describe("a notebook page's items", () => {
  const card: NotebookPageItem = { id: uid(7), kind: "entry", entryId: uid(8), x: 170, y: 100, width: 800, height: 300, rotation: 0, opacity: 1, z: 3 };

  it("finds the card on top of a sticker", () => {
    const sticker = { ...createStickerItem(uid(1), "STAR", []), x: 170, y: 100 };
    assert.equal(hitItem([card, sticker], { x: 180, y: 110 }), card.id);
  });

  it("scales a card with its ratio and keeps what it points at", () => {
    const next = transformItem(card, { dx: 0, dy: 0, scale: 0.5, rotation: 0 });
    assert.equal(next.width / next.height, card.width / card.height);
    assert.equal(next.kind === "entry" && next.entryId, uid(8));
  });
});

describe("scaleLimits", () => {
  it("stops a pinch where the schema would refuse the item", () => {
    const text = createTextItem(uid(1), "Hedef", []);
    assert.deepEqual(scaleLimits(text), { low: 12 / 48, high: 160 / 48 });
    const sticker = createStickerItem(uid(1), "STAR", []);
    assert.deepEqual(scaleLimits(sticker), {
      low: 8 / Math.min(sticker.width, sticker.height),
      high: 5_000 / Math.max(sticker.width, sticker.height),
    });
  });
});

describe("normalizeRotation", () => {
  it("wraps into [-180, 180)", () => {
    assert.equal(normalizeRotation(400), 40);
    assert.equal(normalizeRotation(-190), 170);
    assert.equal(normalizeRotation(180), -180);
  });
});

describe("finishTextEdit", () => {
  it("removes an emptied text", () => {
    assert.deepEqual(finishTextEdit("id", "   ", "Hedef"), { type: "remove", id: "id" });
  });
  it("does nothing when unchanged", () => {
    assert.equal(finishTextEdit("id", "Hedef", "Hedef"), null);
  });
  it("restores the trimmed original", () => {
    assert.deepEqual(finishTextEdit("id", "Hedef ", "Hedef"),
      { type: "patch", id: "id", patch: { text: "Hedef" }, transient: true });
  });
  it("keeps new words and drops the goal marker", () => {
    assert.deepEqual(finishTextEdit("id", " Yeni ", "Hedef"),
      { type: "patch", id: "id", patch: { text: "Yeni", source: undefined }, transient: true });
  });
});

describe("boardIsEmpty", () => {
  it("counts only the user's own items", () => {
    const seeded = openBoard(vision);
    assert.equal(boardIsEmpty(seeded), true);
    assert.equal(boardIsEmpty({ ...seeded, items: [...seeded.items, createStickerItem(uid(9), "STAR", [])] }), false);
  });
});

describe("editorBackStep", () => {
  it("closes the panel, then the selection, then leaves", () => {
    assert.equal(editorBackStep({ panelOpen: true, selectedId: "a" }), "closePanel");
    assert.equal(editorBackStep({ panelOpen: false, selectedId: "a" }), "deselect");
    assert.equal(editorBackStep({ panelOpen: false, selectedId: null }), "leave");
  });
});

describe("wallpaperGeometry", () => {
  it("hangs the board like the web wallpaper", () => {
    const geometry = wallpaperGeometry(1170, 0.048);
    assert.equal(geometry.height, 2532);
    assert.ok(Math.abs(geometry.board.x - (1170 - 1001.52) / 2) < 1e-9);
    assert.ok(Math.abs(geometry.nail.y - (geometry.board.y - 0.07 * 2532)) < 1e-9);
    assert.equal(geometry.nail.x, 585);
  });
});

describe("opening the editor", () => {
  it("leaves nothing to undo on a seeded board", () => {
    const state = initialBoardState(openBoard(vision));
    assert.equal(state.past.length, 0);
    assert.equal(boardReducer(state, { type: "undo" }), state);
  });
});

describe("a selected item's corners", () => {
  const item = { id: "a", kind: "entry", x: 100, y: 100, width: 200, height: 100, rotation: 0, z: 1 };

  it("answers to a finger near a corner, inside or just outside the box", () => {
    assert.equal(hitCorner(item, { x: 105, y: 95 }, 40), true);
    assert.equal(hitCorner(item, { x: 320, y: 215 }, 40), true);
    assert.equal(hitCorner(item, { x: 200, y: 150 }, 40), false);
  });

  it("follows the item when it is turned", () => {
    const turned = { ...item, rotation: 90 };
    assert.equal(hitCorner(turned, { x: 250, y: 50 }, 20), true);
    assert.equal(hitCorner(turned, { x: 100, y: 100 }, 20), false);
  });

  it("leaves the middle of a small item to dragging", () => {
    const small = { ...item, width: 40, height: 40 };
    assert.equal(hitCorner(small, { x: 120, y: 120 }, 60), false);
    assert.equal(hitCorner(small, { x: 104, y: 104 }, 60), true);
  });

  it("pulling a corner away from the middle grows the item, going round it changes nothing", () => {
    assert.equal(cornerScale(item, { x: 300, y: 200 }, { x: 400, y: 250 }), 2);
    assert.equal(cornerScale(item, { x: 300, y: 150 }, { x: 200, y: 250 }), 1);
  });
});
