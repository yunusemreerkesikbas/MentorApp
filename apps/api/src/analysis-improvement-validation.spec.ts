import { describe, expect, it } from "vitest";
import {
  aiChatSchema,
  createAnalysisPlanTaskSchema,
  createNotebookEntrySchema,
  listNotebookEntriesQuerySchema,
} from "@mentor/validation";

const baseAnalysisTask = {
  examId: "00000000-0000-4000-8000-000000000001",
  baselineMockExamId: "00000000-0000-4000-8000-000000000002",
  expectedSubjectRef: "matematik",
  expectedTopicRef: "sayisal-mantik",
  title: "Sayısal mantık tekrarını yap",
  taskDate: "2026-09-08",
};

describe("analysis improvement validation", () => {
  it("accepts editable task fields without accepting a client subject", () => {
    expect(createAnalysisPlanTaskSchema.safeParse(baseAnalysisTask).success).toBe(true);
    expect(
      createAnalysisPlanTaskSchema.safeParse({
        ...baseAnalysisTask,
        subject: "Türkçe",
      }).success,
    ).toBe(false);
  });

  it("accepts analysis notebook filters and rejects malformed ids", () => {
    expect(
      listNotebookEntriesQuerySchema.safeParse({
        examId: baseAnalysisTask.examId,
        mockExamId: baseAnalysisTask.baselineMockExamId,
        subjectRef: "matematik",
        topicRef: "sayisal-mantik",
        errorType: "UNKNOWN_TOPIC",
        page: "1",
        pageSize: "20",
      }).success,
    ).toBe(true);
    expect(
      listNotebookEntriesQuerySchema.safeParse({ examId: "not-a-uuid" }).success,
    ).toBe(false);
  });

  // Postgres and ParseUUIDPipe take any uuid; seeded exams carry hash ids without RFC version bits.
  it("accepts a stored mock exam id whatever its uuid version", () => {
    const mockExamId = "3f2b8c1d-77aa-d4e1-29bc-5a6f0e9d8c7b";
    const accepted = [
      createAnalysisPlanTaskSchema.safeParse({ ...baseAnalysisTask, baselineMockExamId: mockExamId }),
      aiChatSchema.safeParse({ message: "Bu denemeyi değerlendirelim", contextMockExamId: mockExamId }),
      createNotebookEntrySchema.safeParse({ examId: baseAnalysisTask.examId, mockExamId, errorType: "UNKNOWN_TOPIC", note: "x" }),
      listNotebookEntriesQuerySchema.safeParse({ mockExamId }),
    ].map((result) => result.success);
    expect(accepted).toEqual([true, true, true, true]);
    expect(
      createAnalysisPlanTaskSchema.safeParse({ ...baseAnalysisTask, baselineMockExamId: "not-a-uuid" }).success,
    ).toBe(false);
  });
});
