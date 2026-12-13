import assert from "node:assert/strict";
import { test } from "node:test";
import { createAnswerRequest, deckSummary } from "./review-session.ts";

test("the same answer after a failure keeps its review id, a changed one gets a new id", () => {
  const first = createAnswerRequest(null, "a", true, () => "r1");
  assert.deepEqual(first, { id: "a", solved: true, reviewId: "r1" });
  assert.equal(createAnswerRequest(first, "a", true, () => "r2").reviewId, "r1");
  assert.equal(createAnswerRequest(first, "a", false, () => "r2").reviewId, "r2");
  assert.equal(createAnswerRequest(first, "b", true, () => "r2").reviewId, "r2");
});

const now = new Date("2026-12-13T09:00:00.000Z");
const back = (days: number, solved: boolean) => ({ solved, entry: { status: "ACTIVE" as const, nextReviewAt: new Date(now.getTime() + days * 86_400_000).toISOString() } });
const healed = { solved: true, entry: { status: "HEALED" as const, nextReviewAt: null } };

test("a finished deck says how many were solved and when the next one is back", () => {
  assert.deepEqual(deckSummary(3, [back(7, true), back(2, false), healed], now), {
    title: "doneTitle", line: { key: "doneSummary", values: { total: 3, solved: 2 } },
    next: { key: "doneNext", values: { days: 2 } }, healed: { key: "doneHealedOne", values: { count: 1 } },
  });
  assert.equal(deckSummary(1, [back(1, true)], now).next?.key, "doneNextOne");
  assert.equal(deckSummary(2, [healed, healed], now).healed?.key, "doneHealed");
});
test("nothing solved is not read out as a score", () => {
  assert.deepEqual(deckSummary(2, [back(2, false), back(2, false)], now).line, { key: "doneNone", values: { count: 2 } });
  const one = deckSummary(1, [back(2, false)], now);
  assert.equal(one.line.key, "doneNoneOne");
  // The line already names the day.
  assert.equal(one.next, null);
});
test("a deck left half way tells what still waits today, not a day further off", () => {
  assert.deepEqual(deckSummary(4, [back(7, true)], now), {
    title: "leftTitle", line: { key: "leftSummary", values: { answered: 1, skipped: 3 } }, next: null, healed: null,
  });
});
