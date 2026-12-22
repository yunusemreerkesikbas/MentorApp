import { describe, expect, it } from "vitest";
import { parseAnalysisPlanPrefill } from "./analysis-plan-prefill";

describe("parseAnalysisPlanPrefill", () => {
  it("preserves a valid weekly report handoff and rejects forged IDs", () => {
    const input = { add: "1", source: "weekly-report", title: "Review", subject: "Mathematics", weeklyReportId: "00000000-0000-4000-8000-000000000001" };
    expect(parseAnalysisPlanPrefill(input)?.weeklyReportId).toBe(input.weeklyReportId);
    expect(parseAnalysisPlanPrefill({ ...input, weeklyReportId: "forged" })).toBeNull();
  });
  it("keeps the verified refs needed by the analysis task endpoint", () => {
    expect(
      parseAnalysisPlanPrefill({
        add: "1",
        source: "analysis",
        title: "Sayısal mantık tekrarı",
        subject: "Matematik",
        topic: "Sayısal mantık",
        examId: "00000000-0000-4000-8000-000000000001",
        baselineMockExamId: "00000000-0000-4000-8000-000000000002",
        subjectRef: "matematik",
        topicRef: "sayisal-mantik",
      }),
    ).toMatchObject({
      source: "analysis",
      examId: "00000000-0000-4000-8000-000000000001",
      baselineMockExamId: "00000000-0000-4000-8000-000000000002",
      subjectRef: "matematik",
      topicRef: "sayisal-mantik",
    });
  });

  it("rejects an incomplete analysis handoff", () => {
    expect(
      parseAnalysisPlanPrefill({
        add: "1",
        source: "analysis",
        title: "Tekrar",
        subject: "Matematik",
        topic: null,
        examId: null,
        baselineMockExamId: null,
        subjectRef: "matematik",
        topicRef: null,
      }),
    ).toBeNull();
  });

  it("returns a trimmed Plan task prefill only for the analysis add intent", () => {
    expect(
      parseAnalysisPlanPrefill({
        add: "1",
        subject: "  Tarih  ",
        title: "  Tarih tekrar et  ",
      }),
    ).toEqual({ subject: "Tarih", title: "Tarih tekrar et" });
  });

  it("returns null when the add intent or task title is missing", () => {
    expect(parseAnalysisPlanPrefill({ add: null, subject: "Tarih", title: "Tarih tekrar et" })).toBeNull();
    expect(parseAnalysisPlanPrefill({ add: "1", subject: "Tarih", title: "   " })).toBeNull();
  });

  it("caps query values to the existing task validation limits", () => {
    expect(
      parseAnalysisPlanPrefill({
        add: "1",
        subject: "s".repeat(100),
        title: "t".repeat(220),
      }),
    ).toEqual({ subject: "s".repeat(80), title: "t".repeat(200) });
  });
});
