import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMPTY_BOARD, createSeedItems, createTextItem, duplicateItem, nextZ } from "../dist/board-document.js";
import { boardReducer, initialBoardState } from "../dist/board-reducer.js";

const uid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

describe("boardReducer", () => {
  it("undo restores the document before a patch", () => {
    const text = createTextItem(uid(1), "Hedef", []);
    let state = boardReducer(initialBoardState(EMPTY_BOARD), { type: "add", item: text });
    state = boardReducer(state, { type: "patch", id: text.id, patch: { x: 10 } });
    state = boardReducer(state, { type: "undo" });
    assert.equal(state.doc.items[0]!.x, text.x);
    assert.equal(state.future.length, 1);
  });

  it("load clears history", () => {
    let state = boardReducer(initialBoardState(EMPTY_BOARD), {
      type: "add",
      item: createTextItem(uid(1), "Hedef", []),
    });
    state = boardReducer(state, { type: "load", doc: EMPTY_BOARD });
    assert.equal(state.past.length, 0);
    assert.equal(state.dirty, false);
  });

  it("transient patch does not grow history", () => {
    const text = createTextItem(uid(1), "Hedef", []);
    let state = boardReducer(initialBoardState(EMPTY_BOARD), { type: "add", item: text });
    const before = state.past.length;
    state = boardReducer(state, { type: "patch", id: text.id, patch: { x: 1 }, transient: true });
    state = boardReducer(state, { type: "patch", id: text.id, patch: { x: 2 }, transient: true });
    assert.equal(state.past.length, before);
  });
});

describe("duplicateItem", () => {
  it("offsets by 40, lands on top and forgets the goal marker", () => {
    const items = createSeedItems("Yazılım", "İstanbul");
    const goal = items[0]!;
    const copy = duplicateItem(goal, uid(9), items);
    assert.equal(copy.id, uid(9));
    assert.equal(copy.x, goal.x + 40);
    assert.equal(copy.y, goal.y + 40);
    assert.equal(copy.z, nextZ(items));
    assert.equal("source" in copy && copy.source, false);
  });
});
