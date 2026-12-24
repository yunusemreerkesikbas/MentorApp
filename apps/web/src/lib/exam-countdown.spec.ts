import { describe, expect, it } from "vitest";
import { daysUntilExam } from "./exam-countdown";

const examAt = "2026-07-12T07:00:00.000Z";

describe("daysUntilExam", () => {
  it.each([
    ["the evening before in Istanbul", "2026-07-11T20:59:00.000Z", 1],
    ["just after midnight in Istanbul", "2026-07-11T21:00:00.000Z", 0],
    ["ten days earlier", "2026-07-02T09:00:00.000Z", 10],
    ["after the exam", "2026-07-14T09:00:00.000Z", 0],
  ])("counts from the current day: %s", (_label, now, days) => {
    expect(daysUntilExam(examAt, new Date(now))).toBe(days);
  });
});
