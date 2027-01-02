import {
  CoachActionType,
  CoachDirectnessPreference,
  CoachEvidenceType,
  CoachIntent,
  CoachMemoryConsent,
  CoachSupportPreference,
  CoachTone,
  CoachTurnMode,
  type CoachProfileDto,
  type CoachUsedEvidenceDto,
} from "@mentor/types";
import { CoachTurnPlanner } from "./coach-turn-planner";

const now = "2026-08-01T12:00:00.000Z";
const evidence = (
  type: CoachEvidenceType,
  summary: string,
): CoachUsedEvidenceDto => ({ type, summary, observedAt: now });

const profile: CoachProfileDto = {
  calibrationStatus: "COMPLETED",
  memoryConsent: CoachMemoryConsent.GRANTED,
  supportPreference: CoachSupportPreference.BALANCED,
  directnessPreference: CoachDirectnessPreference.BALANCED,
  updatedAt: now,
};

describe("CoachTurnPlanner", () => {
  const planner = new CoachTurnPlanner();

  it("routes serious distress to a deterministic safety turn before normal coaching", () => {
    const result = planner.plan({
      message: "Artık yaşamak istemiyorum",
      profile,
      moodLevel: 4,
      availableEvidence: [
        evidence(
          CoachEvidenceType.TODAY_PLAN,
          "Bugünkü planın 2/3 tamamlandı.",
        ),
      ],
    });

    expect(result).toMatchObject({
      mode: CoachTurnMode.SAFETY,
      tone: CoachTone.GENTLE,
      allowedAction: null,
      usedEvidence: [],
    });
  });

  it.each([
    [
      "Bugün çok kaygılıyım, yetişmeyecek gibi",
      CoachIntent.ANXIETY,
      CoachTone.GENTLE,
    ],
    [
      "Sürekli erteliyorum, beni toparla",
      CoachIntent.PROCRASTINATION,
      CoachTone.DIRECT,
    ],
    ["Bu hafta hedefimi geçtim", CoachIntent.PROGRESS, CoachTone.CELEBRATORY],
    ["Bugün ne çalışayım?", CoachIntent.PLAN, CoachTone.WARM],
  ] as const)("classifies %s", (message, intent, tone) => {
    expect(
      planner.plan({
        message,
        profile,
        moodLevel: null,
        availableEvidence: [],
      }),
    ).toMatchObject({ intent, tone, mode: CoachTurnMode.ANSWER });
  });

  it("lets a low mood soften an otherwise direct procrastination turn", () => {
    const result = planner.plan({
      message: "Yine erteledim, enerjim düşük",
      profile,
      moodLevel: 1,
      availableEvidence: [],
    });
    expect(result.tone).toBe(CoachTone.GENTLE);
    expect(result.policy.directness).toBe("LOW");
  });

  it.each([
    ["EMOTIONAL", "GENTLE", CoachTone.GENTLE, "LOW"],
    ["EMOTIONAL", "BALANCED", CoachTone.GENTLE, "MEDIUM"],
    ["EMOTIONAL", "DIRECT", CoachTone.GENTLE, "HIGH"],
    ["BALANCED", "GENTLE", CoachTone.WARM, "LOW"],
    ["BALANCED", "BALANCED", CoachTone.WARM, "MEDIUM"],
    ["BALANCED", "DIRECT", CoachTone.WARM, "HIGH"],
    ["ACTION", "GENTLE", CoachTone.WARM, "LOW"],
    ["ACTION", "BALANCED", CoachTone.WARM, "MEDIUM"],
    ["ACTION", "DIRECT", CoachTone.WARM, "HIGH"],
  ] as const)(
    "lets support %s and directness %s each shape the turn",
    (support, directness, tone, level) => {
      const result = planner.plan({
        message: "Bugün ne çalışayım?",
        profile: {
          ...profile,
          supportPreference: support,
          directnessPreference: directness,
        },
        moodLevel: null,
        availableEvidence: [],
      });

      expect(result.tone).toBe(tone);
      expect(result.policy.directness).toBe(level);
      expect(result.preferences).toEqual({ support, directness });
    },
  );

  it("treats a missing preference as balanced", () => {
    const plan = (
      supportPreference: CoachProfileDto["supportPreference"],
      directnessPreference: CoachProfileDto["directnessPreference"],
    ) =>
      planner.plan({
        message: "Bugün ne çalışayım?",
        profile: { ...profile, supportPreference, directnessPreference },
        moodLevel: null,
        availableEvidence: [],
      });

    expect(plan(null, null)).toEqual(plan("BALANCED", "BALANCED"));
    expect(plan("ACTION", null)).toEqual(plan("ACTION", "BALANCED"));
    expect(plan(null, "DIRECT")).toEqual(plan("BALANCED", "DIRECT"));
  });

  it.each([
    ["Moralim çok bozuk", 1, CoachTone.GENTLE, "LOW"],
    ["Yine erteledim, enerjim düşük", 1, CoachTone.GENTLE, "LOW"],
    ["Çok kaygılıyım, yetişmeyecek gibi", null, CoachTone.GENTLE, "LOW"],
    ["Bu hafta hedefimi geçtim", null, CoachTone.CELEBRATORY, "MEDIUM"],
    ["Sürekli erteliyorum, beni toparla", null, CoachTone.DIRECT, "HIGH"],
    ["Artık yaşamak istemiyorum", 4, CoachTone.GENTLE, "LOW"],
  ] as const)(
    "keeps the situation ahead of every preference: %s",
    (message, moodLevel, tone, level) => {
      for (const supportPreference of Object.values(CoachSupportPreference)) {
        for (const directnessPreference of Object.values(
          CoachDirectnessPreference,
        )) {
          const result = planner.plan({
            message,
            profile: { ...profile, supportPreference, directnessPreference },
            moodLevel,
            availableEvidence: [],
          });

          expect(result.tone).toBe(tone);
          expect(result.policy.directness).toBe(level);
          expect(result.preferences).toBeNull();
        }
      }
    },
  );

  it.each(["selam naber", "sen kimsin", "Who are you?", "Hello, how are you?"])(
    "keeps unrelated records out of the conversation: %s",
    (message) => {
      const result = planner.plan({
        message,
        profile,
        moodLevel: 1,
        availableEvidence: [
          evidence(CoachEvidenceType.MOOD, "Bugünkü kaydın düşük."),
          evidence(CoachEvidenceType.RECENT_RHYTHM, "Son 7 günde 4 gün."),
          evidence(CoachEvidenceType.TODAY_PLAN, "Bugün 1/3."),
        ],
      });

      expect(result.usedEvidence).toEqual([]);
      expect(result.tone).toBe(CoachTone.WARM);
    },
  );

  it.each(["Bugün modum düşük", "Merhaba, moralim çok bozuk", "I'm feeling sad"])(
    "selects recorded mood when the student brings up their own mood: %s",
    (message) => {
      const mood = evidence(CoachEvidenceType.MOOD, "Bugünkü kaydın düşük.");
      const result = planner.plan({
        message,
        profile,
        moodLevel: 1,
        availableEvidence: [mood],
      });

      expect(result.usedEvidence).toEqual([mood]);
      expect(result.tone).toBe(CoachTone.GENTLE);
    },
  );

  it("answers an identity question before calibration starts", () => {
    const result = planner.plan({
      message: "Sen kimsin?",
      profile: { ...profile, calibrationStatus: "NOT_STARTED" },
      moodLevel: 1,
      availableEvidence: [],
    });

    expect(result.mode).toBe(CoachTurnMode.ANSWER);
  });

  it("uses at most three intent-relevant evidence items and hides goals outside goal intent", () => {
    const availableEvidence = [
      evidence(CoachEvidenceType.TODAY_PLAN, "Bugünkü planın 1/3 tamamlandı."),
      evidence(
        CoachEvidenceType.RECENT_RHYTHM,
        "Son 7 günde 4 aktif günün var.",
      ),
      evidence(
        CoachEvidenceType.LONG_TERM_RHYTHM,
        "Son 28 günde 13 aktif günün var.",
      ),
      evidence(CoachEvidenceType.MOOD, "Bugünkü enerji sinyalin düşük."),
      evidence(CoachEvidenceType.GOAL, "Hedef alanın sağlık."),
    ];

    const plan = planner.plan({
      message: "Planımı toparlayalım",
      profile,
      moodLevel: 3,
      availableEvidence,
    });

    expect(plan.usedEvidence).toHaveLength(3);
    expect(plan.usedEvidence.map((item) => item.type)).not.toContain(
      CoachEvidenceType.GOAL,
    );

    const goal = planner.plan({
      message: "Hedefime ulaşmak için motivasyonum düştü",
      profile,
      moodLevel: 3,
      availableEvidence,
    });
    expect(goal.usedEvidence.map((item) => item.type)).toContain(
      CoachEvidenceType.GOAL,
    );
  });

  it("reviews explicit analysis context as performance and skips cold-start calibration", () => {
    const result = planner.plan({
      message:
        "Matematik dersindeki Problemler konusu yanlış defterimde tekrar ediyor. Kanıtlara bakıp tek bir sonraki adım önerebilir misin?",
      intent: CoachIntent.PERFORMANCE,
      profile: { ...profile, calibrationStatus: "NOT_STARTED" },
      moodLevel: 3,
      availableEvidence: [
        evidence(CoachEvidenceType.MOOD, "Bugünkü enerjin 5 üzerinden 3."),
        evidence(CoachEvidenceType.NOTEBOOK_TOPICS, "Problemler (5)."),
        evidence(CoachEvidenceType.WEAK_SUBJECTS, "Matematik (9,6)."),
        evidence(CoachEvidenceType.MOCK_PERFORMANCE, "4 denemen var."),
      ],
    });

    expect(result).toMatchObject({
      mode: CoachTurnMode.ANSWER,
      intent: CoachIntent.PERFORMANCE,
    });
    expect(result.usedEvidence.map((item) => item.type)).toEqual([
      CoachEvidenceType.MOCK_PERFORMANCE,
      CoachEvidenceType.WEAK_SUBJECTS,
      CoachEvidenceType.NOTEBOOK_TOPICS,
    ]);
  });

  it("keeps the safety route ahead of a forced intent", () => {
    const result = planner.plan({
      message: "Artık yaşamak istemiyorum",
      intent: CoachIntent.PERFORMANCE,
      profile,
      moodLevel: 3,
      availableEvidence: [],
    });

    expect(result.mode).toBe(CoachTurnMode.SAFETY);
  });

  it("brings weak subjects into a what-should-I-study question", () => {
    const result = planner.plan({
      message: "Bugün ne çalışayım?",
      profile,
      moodLevel: 3,
      availableEvidence: [
        evidence(CoachEvidenceType.RECENT_RHYTHM, "Son 7 günde 4 gün."),
        evidence(CoachEvidenceType.TODAY_FOCUS, "Bugün 20 dakika."),
        evidence(CoachEvidenceType.WEAK_SUBJECTS, "Matematik (9,6)."),
        evidence(CoachEvidenceType.TODAY_PLAN, "Bugün 1/3."),
      ],
    });

    expect(result.usedEvidence.map((item) => item.type)).toEqual([
      CoachEvidenceType.TODAY_PLAN,
      CoachEvidenceType.WEAK_SUBJECTS,
      CoachEvidenceType.TODAY_FOCUS,
    ]);
  });

  it.each([
    "Bugün ne çalışayım?",
    "Denemem kötü geçti",
    "Hedefime ulaşmak istiyorum",
    "Merhaba",
  ])("never puts the exam phase into a chat turn: %s", (message) => {
    const result = planner.plan({
      message,
      profile,
      moodLevel: 3,
      availableEvidence: [
        evidence(CoachEvidenceType.EXAM_PHASE, "Sınavına 30 günden az kaldı."),
      ],
    });

    expect(result.usedEvidence).toEqual([]);
  });

  it("asks one calibration question without an LLM turn when setup is incomplete", () => {
    const result = planner.plan({
      message: "Merhaba",
      profile: { ...profile, calibrationStatus: "NOT_STARTED" },
      moodLevel: null,
      availableEvidence: [],
    });
    expect(result).toMatchObject({
      mode: CoachTurnMode.CALIBRATE,
      allowedAction: null,
      usedEvidence: [],
    });
  });

  it.each([
    [
      "Bugünkü plan çok ağır, planımı hafiflet",
      null,
      CoachActionType.OPEN_PLAN_ADAPTATION,
    ],
    [
      "Önerdiğin göreve başlayalım",
      "00000000-0000-4000-8000-000000000010",
      CoachActionType.START_PLAN_SESSION,
    ],
    ["Ruh halime bakalım", null, CoachActionType.NAVIGATE],
  ] as const)(
    "selects one backend action for %s",
    (message, pendingAiCoachPlanTaskId, expected) => {
      const result = planner.plan({
        message,
        profile,
        moodLevel: null,
        availableEvidence: [],
        pendingAiCoachPlanTaskId,
      });

      expect(result.allowedAction).toBe(expected);
    },
  );

  it("does not offer a start action without an owned pending task candidate", () => {
    const result = planner.plan({
      message: "Önerdiğin göreve başlayalım",
      profile,
      moodLevel: null,
      availableEvidence: [],
      pendingAiCoachPlanTaskId: null,
    });

    expect(result.allowedAction).toBeNull();
  });
});
