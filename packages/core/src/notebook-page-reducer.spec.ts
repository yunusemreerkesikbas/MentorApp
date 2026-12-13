import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  NotebookInkStroke,
  NotebookPageDoc,
  NotebookPageItem,
} from "@mentor/types";
import { createNoteItem } from "../dist/notebook-layout.js";
import {
  initialNotebookPageState,
  notebookPageReducer,
  pageLimit,
} from "../dist/notebook-page-reducer.js";

const sticker: NotebookPageItem = {
  id: "11111111-1111-4111-8111-111111111111",
  kind: "sticker",
  asset: "STAR",
  x: 10,
  y: 10,
  width: 80,
  height: 80,
  rotation: 0,
  opacity: 1,
  z: 1,
};

function makeStroke(id: string): NotebookInkStroke {
  return {
    id,
    tool: "pen",
    color: "#111111",
    size: 8,
    opacity: 1,
    points: [0, 0, 0.5, 10, 10, 0.5],
  };
}

const doc: NotebookPageDoc = {
  version: 1,
  paper: "ruled",
  items: [sticker],
  ink: [],
};
const base = initialNotebookPageState(doc);

describe("notebookPageReducer", () => {
  it("preserves a private mobile photo through web load, movement and undo", () => {
    const photo: NotebookPageItem = {
      ...sticker, kind: "image", frame: "none",
      storageKey: "notebook/user/page-file.png", url: "/v1/storage/media/read/grant",
    };
    const loaded = notebookPageReducer(base, { type: "replace", doc: { ...doc, items: [photo] } });
    const moved = notebookPageReducer(notebookPageReducer(loaded, { type: "checkpoint" }), {
      type: "patch", id: photo.id, patch: { x: 24 }, transient: true,
    });
    assert.deepEqual(moved.doc.items, [{ ...photo, x: 24 }]);
    assert.deepEqual(notebookPageReducer(moved, { type: "undo" }).doc.items, [photo]);
  });

  it("does not make a page load undoable — opening a page is not an edit", () => {
    const state = notebookPageReducer(
      { ...base, past: [doc], dirty: true },
      { type: "replace", doc },
    );
    assert.deepEqual(state.past, []);
    assert.equal(state.dirty, false);
  });

  it("takes no history snapshot on patch, so a drag cannot flood the undo stack", () => {
    let state = notebookPageReducer(base, { type: "checkpoint" });
    for (let i = 0; i < 50; i += 1) {
      state = notebookPageReducer(state, {
        type: "patch",
        id: sticker.id,
        patch: { x: i },
        transient: true,
      });
    }
    assert.equal(state.past.length, 1);
    assert.equal(state.doc.items[0]!.x, 49);
  });

  it("undo restores the document the checkpoint captured", () => {
    let state = notebookPageReducer(base, { type: "checkpoint" });
    state = notebookPageReducer(state, {
      type: "patch",
      id: sticker.id,
      patch: { x: 999 },
        transient: true,
    });
    state = notebookPageReducer(state, { type: "undo" });
    assert.equal(state.doc.items[0]!.x, 10);
  });

  it("drops a selection the undone document never had", () => {
    let state = notebookPageReducer(base, {
      type: "add",
      item: { ...sticker, id: "22222222-2222-4222-8222-222222222222" },
    });
    assert.equal(state.selectedId, "22222222-2222-4222-8222-222222222222");
    state = notebookPageReducer(state, { type: "undo" });
    assert.equal(state.selectedId, null);
  });

  it("clears the selection when the selected item is removed", () => {
    const state = notebookPageReducer(
      { ...base, selectedId: sticker.id },
      { type: "remove", id: sticker.id },
    );
    assert.equal(state.selectedId, null);
    assert.deepEqual(state.doc.items, []);
  });

  it("bounds the history so a long session cannot grow it without limit", () => {
    let state: Parameters<typeof notebookPageReducer>[0] = base;
    for (let i = 0; i < 60; i += 1) {
      state = notebookPageReducer(state, { type: "checkpoint" });
    }
    assert.ok(state.past.length <= 30);
  });

  describe("ink", () => {
    it("makes each stroke its own undo step", () => {
      let state = notebookPageReducer(base, {
        type: "addStroke",
        stroke: makeStroke("a1111111-1111-4111-8111-111111111111"),
      });
      state = notebookPageReducer(state, {
        type: "addStroke",
        stroke: makeStroke("a2222222-2222-4222-8222-222222222222"),
      });
      assert.equal(state.doc.ink.length, 2);

      state = notebookPageReducer(state, { type: "undo" });
      assert.equal(state.doc.ink.length, 1);
      assert.equal(state.dirty, true);
    });

    it("erases a whole swipe in one step, however many strokes it caught", () => {
      let state: Parameters<typeof notebookPageReducer>[0] = base;
      for (const id of ["a1", "a2", "a3"]) {
        state = notebookPageReducer(state, {
          type: "addStroke",
          stroke: makeStroke(id),
        });
      }
      const before = state.past.length;

      state = notebookPageReducer(state, {
        type: "eraseStrokes",
        ids: ["a1", "a3"],
      });
      assert.deepEqual(state.doc.ink.map((s) => s.id), ["a2"]);
      assert.equal(state.past.length, before + 1);

      state = notebookPageReducer(state, { type: "undo" });
      assert.equal(state.doc.ink.length, 3);
    });

    it("does not record an undo step for an erase that hit nothing", () => {
      const state = notebookPageReducer(base, {
        type: "eraseStrokes",
        ids: ["nothing-here"],
      });
      // Swiping the eraser over blank paper should not leave a step that appears to do nothing.
      assert.equal(state, base);
    });

    it("leaves items alone when clearing ink", () => {
      let state = notebookPageReducer(base, {
        type: "addStroke",
        stroke: makeStroke("a1"),
      });
      state = notebookPageReducer(state, { type: "clearInk" });
      assert.deepEqual(state.doc.ink, []);
      assert.deepEqual(state.doc.items, [sticker]);
    });

    it("treats clearing an already-blank page as a no-op", () => {
      assert.equal(notebookPageReducer(base, { type: "clearInk" }), base);
    });
  });

  describe("redo", () => {
    it("puts back what undo took", () => {
      let state = notebookPageReducer(base, {
        type: "addStroke",
        stroke: makeStroke("a1"),
      });
      state = notebookPageReducer(state, { type: "undo" });
      assert.equal(state.doc.ink.length, 0);

      state = notebookPageReducer(state, { type: "redo" });
      assert.equal(state.doc.ink.length, 1);
    });

    it("does nothing when there is nothing ahead", () => {
      assert.equal(notebookPageReducer(base, { type: "redo" }), base);
    });

    /*
     * The branch that actually bites: undo, then draw something new. The undone stroke is now
     * unreachable, and redoing it would drop it into a page that has moved on.
     */
    it("discards the redo stack once a new edit lands", () => {
      let state = notebookPageReducer(base, {
        type: "addStroke",
        stroke: makeStroke("a1"),
      });
      state = notebookPageReducer(state, { type: "undo" });
      assert.equal(state.future.length, 1);

      state = notebookPageReducer(state, {
        type: "addStroke",
        stroke: makeStroke("a2"),
      });
      assert.deepEqual(state.future, []);

      state = notebookPageReducer(state, { type: "redo" });
      assert.deepEqual(state.doc.ink.map((s) => s.id), ["a2"]);
    });

    it("is cleared by loading a page, not carried across", () => {
      let state = notebookPageReducer(base, { type: "checkpoint" });
      state = notebookPageReducer(state, { type: "undo" });
      state = notebookPageReducer(state, { type: "replace", doc });
      assert.deepEqual(state.future, []);
      assert.deepEqual(state.past, []);
    });

    it("survives a drag, which patches without checkpointing", () => {
      let state = notebookPageReducer(base, { type: "checkpoint" });
      state = notebookPageReducer(state, {
        type: "patch",
        id: sticker.id,
        patch: { x: 500 },
        transient: true,
      });
      state = notebookPageReducer(state, { type: "undo" });
      state = notebookPageReducer(state, { type: "redo" });
      assert.equal(state.doc.items[0]!.x, 500);
    });
  });
});

describe("patch", () => {
  it("is one undo step unless it belongs to a gesture", () => {
    const moved = notebookPageReducer(base, { type: "patch", id: sticker.id, patch: { x: 24 } });
    assert.equal(moved.past.length, 1);
    assert.equal(notebookPageReducer(moved, { type: "undo" }).doc.items[0]!.x, sticker.x);
  });
});

describe("a note nobody has written in yet", () => {
  const blank = createNoteItem("n1", "", doc.items);

  it("leaves nothing to undo or redo once it is taken back", () => {
    const added = notebookPageReducer(base, { type: "add", item: blank });
    const back = notebookPageReducer(added, { type: "undo" });
    assert.deepEqual(back.doc, doc);
    assert.deepEqual(back.past, []);
    assert.deepEqual(back.future, []);
  });

  it("never comes back through undo after it is removed", () => {
    let state = notebookPageReducer(base, { type: "add", item: blank });
    state = notebookPageReducer(state, { type: "remove", id: "n1" });
    while (state.past.length > 0) {
      state = notebookPageReducer(state, { type: "undo" });
      assert.deepEqual(state.doc.items, [sticker]);
    }
  });

  it("is an ordinary step as soon as it has words", () => {
    let state = notebookPageReducer(base, { type: "add", item: blank });
    state = notebookPageReducer(state, { type: "patch", id: "n1", patch: { text: "Formül" }, transient: true });
    state = notebookPageReducer(state, { type: "undo" });
    assert.deepEqual(state.doc, doc);
    assert.equal(notebookPageReducer(state, { type: "redo" }).doc.items.length, 2);
  });
});

describe("page limits", () => {
  const entry = (id: string): NotebookPageItem => ({
    id, kind: "entry", entryId: id, x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, z: 1,
  });
  const strokeOf = (samples: number, id = "s"): NotebookInkStroke => ({
    ...makeStroke(id), points: Array.from({ length: samples * 3 }, () => 0.5),
  });
  const times = <T,>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
  const pageWith = (has: { entries?: number; stickers?: number; strokes?: number; points?: number }): NotebookPageDoc => ({
    ...doc,
    items: [
      ...times(has.entries ?? 0, (i) => entry(`e${i}`)),
      ...times(has.stickers ?? 0, (i) => ({ ...sticker, id: `n${i}` })),
    ],
    ink: has.points ? [strokeOf(has.points)] : times(has.strokes ?? 0, (i) => strokeOf(2, `s${i}`)),
  });

  it("refuses the 13th card, the 41st item, the 201st stroke and the 12,001st point", () => {
    assert.equal(pageLimit(pageWith({ entries: 12 }), { item: entry("x") }), "entries");
    assert.equal(pageLimit(pageWith({ stickers: 40 }), { item: sticker }), "items");
    assert.equal(pageLimit(pageWith({ strokes: 200 }), { stroke: strokeOf(2) }), "strokes");
    assert.equal(pageLimit(pageWith({ points: 11_999 }), { stroke: strokeOf(2) }), "points");
  });

  it("takes everything up to them", () => {
    assert.equal(pageLimit(pageWith({ entries: 11 }), { item: entry("x") }), null);
    assert.equal(pageLimit(pageWith({ entries: 12 }), { item: sticker }), null);
    assert.equal(pageLimit(pageWith({ stickers: 39 }), { item: sticker }), null);
    assert.equal(pageLimit(pageWith({ strokes: 199 }), { stroke: strokeOf(2) }), null);
    assert.equal(pageLimit(pageWith({ points: 11_998 }), { stroke: strokeOf(2) }), null);
  });

  it("leaves no trace of a refused add", () => {
    const full = initialNotebookPageState(pageWith({ entries: 12 }));
    assert.equal(notebookPageReducer(full, { type: "add", item: entry("x") }), full);
    const inked = initialNotebookPageState(pageWith({ strokes: 200 }));
    assert.equal(notebookPageReducer(inked, { type: "addStroke", stroke: strokeOf(2) }), inked);
  });

  it("lets a page that is already over the limit let go of a card", () => {
    const over = initialNotebookPageState(pageWith({ entries: 13 }));
    assert.equal(notebookPageReducer(over, { type: "remove", id: over.doc.items[0]!.id }).doc.items.length, 12);
  });
});
