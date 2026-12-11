import assert from "node:assert/strict";
import test from "node:test";
import { coachWeekFocus } from "./coach-week-focus.ts";

test("keeps focus minutes on their Istanbul week day and leaves future days blank", () => {
  assert.deepEqual(
    coachWeekFocus("2026-11-25", [45, 20, 12, 0]),
    [
      { date: "2026-11-23", minutes: 20 },
      { date: "2026-11-24", minutes: 12 },
      { date: "2026-11-25", minutes: 0 },
      { date: "2026-11-26", minutes: null },
      { date: "2026-11-27", minutes: null },
      { date: "2026-11-28", minutes: null },
      { date: "2026-11-29", minutes: null },
    ],
  );
  assert.deepEqual(
    coachWeekFocus("2026-11-25", [9]).slice(0, 3).map((day) => day.minutes),
    [0, 0, 9],
  );
});
