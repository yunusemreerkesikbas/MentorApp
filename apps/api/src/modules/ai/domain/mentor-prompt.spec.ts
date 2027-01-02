import {
  CoachIntent,
  CoachTone,
  CoachTurnMode,
  CoachActionType,
  CoachDirectnessPreference,
  CoachEvidenceType,
  CoachSupportPreference,
  type CoachMemoryFactDto,
} from "@mentor/types";
import type { CoachTurnPlan } from "./coach-turn-planner";
import { boundChatHistory, buildMentorV2Prompt } from "./mentor-prompt";

const turn = {
  strategyVersion: "mentor-v2.2" as const,
  intent: CoachIntent.PLAN,
  tone: CoachTone.WARM,
  mode: CoachTurnMode.ANSWER,
  usedEvidence: [
    {
      type: CoachEvidenceType.TODAY_PLAN,
      summary: "Bugünkü planın 1/3 tamamlandı.",
      observedAt: "2026-08-01T09:00:00.000Z",
    },
  ],
  allowedAction: CoachActionType.CREATE_PLAN_TASK,
  policy: {
    maxSentences: 5,
    humor: "NONE" as const,
    directness: "MEDIUM" as const,
  },
  preferences: null,
};

describe("Mentor V2 prompt", () => {
  it("injects only planner-selected evidence and structured memory", () => {
    const memories: CoachMemoryFactDto[] = [
      {
        id: "fact-1",
        key: "STUDY_TIME",
        value: "EVENING",
        source: "CHAT",
        expiresAt: null,
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z",
      },
    ];
    const prompt = buildMentorV2Prompt({
      locale: "tr",
      turn,
      memories,
      memoryEnabled: true,
    });

    expect(prompt).toContain("mentor-yol arkadaşı");
    expect(prompt).toContain("Puhu değilsin");
    expect(prompt).toContain("Bugünkü planın 1/3 tamamlandı.");
    expect(prompt).toContain("STUDY_TIME=EVENING");
    expect(prompt).not.toContain("Son 28 günde");
    expect(prompt).toContain("<<MEMORY");
  });

  it("keeps Turkish and English personas separate", () => {
    const prompt = buildMentorV2Prompt({
      locale: "en",
      turn,
      memories: [],
      memoryEnabled: false,
    });
    expect(prompt).toContain("unnamed mentor-companion");
    expect(prompt).not.toContain("mentor-yol arkadaşı");
    expect(prompt).not.toContain("Sen PuhuKoç");
    expect(prompt).not.toContain("<<MEMORY");
  });

  it("writes a different prompt for each of the nine preference pairs", () => {
    const prompts = Object.values(CoachSupportPreference).flatMap((support) =>
      Object.values(CoachDirectnessPreference).map((directness) =>
        buildMentorV2Prompt({
          locale: "tr",
          turn: { ...turn, preferences: { support, directness } },
          memories: [],
          memoryEnabled: false,
        }),
      ),
    );

    expect(new Set(prompts).size).toBe(9);
  });

  it("adds no style lines for balanced preferences or a situation turn", () => {
    const build = (preferences: CoachTurnPlan["preferences"]) =>
      buildMentorV2Prompt({
        locale: "tr",
        turn: { ...turn, preferences },
        memories: [],
        memoryEnabled: false,
      });

    expect(build(null)).not.toContain("STUDENT'S CHOSEN STYLE");
    expect(build({ support: "BALANCED", directness: "BALANCED" })).toBe(
      build(null),
    );
  });

  it("bounds history by message count and character budget, preserving newest turns", () => {
    const history = [
      { role: "user" as const, content: "a".repeat(20) },
      { role: "assistant" as const, content: "b".repeat(20) },
      { role: "user" as const, content: "newest" },
    ];
    expect(boundChatHistory(history, 2, 25)).toEqual([
      { role: "user", content: "newest" },
    ]);
  });

  it("adds aggregate analysis evidence without note or photo fields", () => {
    const prompt = buildMentorV2Prompt({
      locale: "tr",
      turn,
      memories: [],
      memoryEnabled: false,
      analysisContext: {
        focus: {
          subjectName: "Matematik",
          topicName: "Sayısal mantık",
          source: "PHOTO_SIGNAL",
          evidenceCount: 5,
        },
        focusTrend: null,
        topics: [],
        cycle: null,
        dominantError: { errorType: "UNKNOWN_TOPIC", count: 4, sharePercent: 50 },
        notebookStats: { savedCount: 8, reviewedCount: 3, dueCount: 2, healedCount: 1 },
      },
    });
    expect(prompt).toContain("Sayısal mantık");
    expect(prompt).toContain("UNKNOWN_TOPIC");
    expect(prompt).not.toContain("storageKey");
    expect(prompt).not.toContain("solutionNote");
  });
});
