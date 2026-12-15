import { test } from "node:test";
import assert from "node:assert/strict";
import { pageSwipe, positionOnPaper, contains } from "./notebook-drag.ts";

const paper = { x: 20, y: 120, width: 360, height: 509 };
const sticker = { width: 180, height: 180 };

test("only deliberate horizontal swipes turn pages", () => {
  assert.equal(pageSwipe(-80, 10), 1);
  assert.equal(pageSwipe(60, -20), -1);
  assert.equal(pageSwipe(59, 0), null);
  assert.equal(pageSwipe(80, 70), null);
});
test("drop centers on a scaled page, keeps edges inside and rejects outside", () => {
  assert.deepEqual(positionOnPaper(paper, sticker, 200, 320), { x: 450, y: 510 });
  assert.deepEqual(positionOnPaper(paper, sticker, 20, 629), { x: 0, y: 1347 });
  assert.equal(positionOnPaper(paper, sticker, 19, 120), null);
});
test("remove needs an actual hit inside the measured target", () => {
  assert.equal(contains(null, 0, 0), false);
  assert.equal(contains(paper, 30, 630), false);
  assert.equal(contains(paper, 30, 125), true);
});
