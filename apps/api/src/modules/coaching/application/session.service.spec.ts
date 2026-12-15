import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { studyRoomMembers, studyRooms } from "../../../database/schema";
import { StudyRoomRepository } from "../infrastructure/study-room.repository";
import { todayInIstanbul } from "../domain/date.util";
import { ErrorCode } from "../../../common/errors/error-code";
import {
  ACTIVE_SESSION_GRACE_MINUTES,
  STALE_SESSION_GRACE_MINUTES,
} from "../domain/coaching.constants";
import { CoachingEventTopic } from "../domain/coaching.events";
import { SessionService } from "./session.service";
import type { RecentSummaryRow } from "../infrastructure/study-session.repository";

const USER = "u1";
const TODAY = new Date().toISOString().slice(0, 10);

afterEach(() => vi.useRealTimers());

/** withUserContext runs `db.transaction`, then SET LOCAL via `tx.execute`. */
const fakeDb = {
  transaction: async <T>(cb: (tx: unknown) => Promise<T>): Promise<T> =>
    cb({ execute: async () => undefined }),
} as never;

function makeService(
  sessionsRepo: Record<string, ReturnType<typeof vi.fn> | unknown>,
  opts?: {
    planTasks?: Record<string, ReturnType<typeof vi.fn> | unknown>;
    rooms?: Record<string, ReturnType<typeof vi.fn> | unknown>;
    activity?: Record<string, ReturnType<typeof vi.fn> | unknown>;
    events?: { emit: ReturnType<typeof vi.fn> };
    config?: { get: ReturnType<typeof vi.fn> };
  },
): SessionService {
  return new SessionService(
    fakeDb,
    { closeStaleOpenSessions: vi.fn(), ...sessionsRepo } as never,
    { acquireUserLock: vi.fn(), findById: vi.fn(), ...opts?.planTasks } as never,
    {
      touchForSession: vi.fn(async () => true),
      ...opts?.rooms,
    } as never,
    (opts?.activity ?? {}) as never,
    { emit: opts?.events?.emit ?? vi.fn(), emitAsync: opts?.events?.emit ?? vi.fn() } as never,
    (opts?.config ?? { get: vi.fn(async () => 300) }) as never,
  );
}

describe("SessionService.start", () => {
  it.each([true, false])("checks membership with service-only room RLS (member=%s)", async (member) => {
    const dialect = new PgDialect();
    let role = "";
    const touch = vi.fn();
    const tx = {
      execute: async (statement: SQL) => {
        const { sql, params } = dialect.sqlToQuery(statement);
        if (sql.includes("set_config('app.role'")) {
          role = sql.includes("'SERVICE'") ? "SERVICE" : String(params[0] ?? "");
        }
        return { rows: [{ role }] };
      },
      select: () => ({
        from: (table: unknown) => ({
          where: (predicate: SQL) => ({
            limit: () => {
              if (table === studyRooms) return { for: () => role === "SERVICE" ? [{ id: "room" }] : [] };
              expect(table).toBe(studyRoomMembers);
              expect(dialect.sqlToQuery(predicate).params).toEqual(["room", USER]);
              return role === "SERVICE" && member ? [{ id: "seat" }] : [];
            },
          }),
        }),
      }),
      update: () => ({ set: () => ({ where: () => touch(role) }) }),
    };
    const db = { transaction: (run: (tx: unknown) => unknown) => run(tx) } as never;
    const create = vi.fn(async (_tx, data) => {
      expect(role).toBe("");
      return { ...data, id: "s1", status: "IN_PROGRESS", endedAt: null };
    });
    const service = new SessionService(
      db,
      { closeStaleOpenSessions: vi.fn(), create } as never,
      {} as never,
      new StudyRoomRepository(db),
      {} as never,
      { emit: vi.fn() } as never,
      { get: vi.fn(async () => 300) } as never,
    );
    const start = service.start(USER, { preset: "25_5", roomId: "room" });
    if (member) {
      await expect(start).resolves.toMatchObject({ roomId: "room" });
      expect(touch).toHaveBeenCalledWith("SERVICE");
    } else {
      await expect(start).rejects.toMatchObject({ code: ErrorCode.COACHING_ROOM_NOT_MEMBER });
      expect(touch).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    }
    expect(role).toBe("");
  });

  it("refuses an existing room membership while rooms are closed before transaction writes", async () => {
    const create = vi.fn();
    const closeStaleOpenSessions = vi.fn();
    const touchForSession = vi.fn().mockResolvedValue(true);
    const emit = vi.fn();
    const config = { get: vi.fn(async (key: string) => key === "coaching.study_rooms.enabled" ? false : 300) };
    const service = makeService({ create, closeStaleOpenSessions }, { rooms: { touchForSession }, events: { emit }, config });
    await expect(service.start(USER, { preset: "25_5", roomId: "existing-room" })).rejects.toMatchObject({ code: ErrorCode.COACHING_ROOM_DISABLED });
    for (const spy of [create, closeStaleOpenSessions, touchForSession, emit]) expect(spy).not.toHaveBeenCalled();
  });

  it("persists planTaskId when the task belongs to the user", async () => {
    const planTaskId = "00000000-0000-4000-8000-000000000001";
    const findById = vi.fn(async () => ({ id: planTaskId }));
    const create = vi.fn(async (_tx, data) => ({
      id: "s1",
      preset: data.preset,
      status: "IN_PROGRESS",
      subject: data.subject ?? null,
      planTaskId: data.planTaskId ?? null,
      startedAt: data.startedAt,
      endedAt: null,
      actualFocusSeconds: 0,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));

    const result = await makeService({ create }, { planTasks: { findById } }).start(USER, {
      preset: "25_5",
      subject: "Tarih",
      planTaskId,
    });

    expect(findById).toHaveBeenCalledWith(expect.anything(), USER, planTaskId);
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ planTaskId, subject: "Tarih" }),
    );
    expect(result.planTaskId).toBe(planTaskId);
  });

  it("lazily abandons stale IN_PROGRESS sessions before creating a new one", async () => {
    const calls: string[] = [];
    const closeStaleOpenSessions = vi.fn(async () => {
      calls.push("cleanup");
    });
    const create = vi.fn(async (_tx, data) => {
      calls.push("create");
      return {
        id: "s1",
        preset: data.preset,
        status: "IN_PROGRESS",
        subject: null,
        planTaskId: null,
        startedAt: data.startedAt,
        endedAt: null,
        actualFocusSeconds: 0,
        plannedFocusMinutes: null,
        sessionMood: null,
        struggleNote: null,
        aiReflection: null,
      };
    });

    await makeService({ create, closeStaleOpenSessions }).start(USER, { preset: "25_5" });

    expect(closeStaleOpenSessions).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      STALE_SESSION_GRACE_MINUTES,
    );
    expect(calls).toEqual(["cleanup", "create"]);
  });

  it("rejects start when planTaskId does not belong to the user", async () => {
    const findById = vi.fn(async () => undefined);
    const create = vi.fn();

    await expect(
      makeService({ create }, { planTasks: { findById } }).start(USER, {
        preset: "25_5",
        planTaskId: "00000000-0000-4000-8000-000000000099",
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.COACHING_TASK_NOT_FOUND,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("starts without planTaskId when subject picker is used manually", async () => {
    const findById = vi.fn();
    const create = vi.fn(async (_tx, data) => ({
      id: "s1",
      preset: data.preset,
      status: "IN_PROGRESS",
      subject: data.subject ?? null,
      planTaskId: null,
      startedAt: data.startedAt,
      endedAt: null,
      actualFocusSeconds: 0,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));

    const result = await makeService({ create }, { planTasks: { findById } }).start(USER, {
      preset: "25_5",
      subject: "Matematik",
    });

    expect(findById).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ planTaskId: null }),
    );
    expect(result.planTaskId).toBeNull();
  });

  // A backdated start marks an old day active: streak, quests and that day's Coin (2026-11-02 review).
  it.each([
    ["older than the 24-hour resume window", -25 * 60 * 60_000],
    ["in the future", 10 * 60_000],
  ])("rejects a client start time %s", async (_label, offsetMs) => {
    const create = vi.fn();
    await expect(
      makeService({ create }).start(USER, {
        preset: "stopwatch",
        startedAt: new Date(Date.now() + offsetMs).toISOString(),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });
    expect(create).not.toHaveBeenCalled();
  });

  it("keeps a client start time inside the resume window", async () => {
    const startedAt = new Date(Date.now() - 2 * 60 * 60_000).toISOString();
    const create = vi.fn(async (_tx, data) => ({ id: "s1", preset: data.preset, status: "IN_PROGRESS", subject: null,
      planTaskId: null, startedAt: data.startedAt, endedAt: null, actualFocusSeconds: 0, plannedFocusMinutes: null,
      sessionMood: null, struggleNote: null, aiReflection: null }));
    await makeService({ create }).start(USER, { preset: "stopwatch", startedAt });
    expect(create).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ startedAt: new Date(startedAt) }));
  });
});

describe("SessionService.startFromAiCoach", () => {
  const planTaskId = "00000000-0000-4000-8000-000000000010";

  it("returns the existing open session after taking the user lock", async () => {
    const acquireUserLock = vi.fn(async () => undefined);
    const existing = {
      id: "session-existing",
      preset: "25_5",
      status: "IN_PROGRESS",
      subject: "Matematik",
      planTaskId,
      startedAt: new Date("2026-08-01T10:00:00.000Z"),
      endedAt: null,
      actualFocusSeconds: 0,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    };
    const findOpenByPlanTask = vi.fn(async () => existing);
    const findById = vi.fn();
    const create = vi.fn();

    const result = await makeService(
      { findOpenByPlanTask, create },
      { planTasks: { acquireUserLock, findById } },
    ).startFromAiCoach(USER, planTaskId);

    expect(acquireUserLock).toHaveBeenCalledWith(expect.anything(), USER);
    expect(findOpenByPlanTask).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      planTaskId,
    );
    expect(findById).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(result.id).toBe(existing.id);
  });

  it.each([
    { durationMinutes: 80, startTime: null, endTime: null, planned: 80, preset: "custom" },
    { durationMinutes: null, startTime: "09:00", endTime: "09:41", planned: 41, preset: "custom" },
    { durationMinutes: null, startTime: null, endTime: null, planned: null, preset: "stopwatch" },
  ])("creates the resolved session $preset / $planned", async ({ durationMinutes, startTime, endTime, planned, preset }) => {
    const acquireUserLock = vi.fn(async () => undefined);
    const findOpenByPlanTask = vi.fn(async () => undefined);
    const findById = vi.fn(async () => ({
      id: planTaskId,
      durationMinutes, startTime, endTime,
      subject: "Türkçe",
    }));
    const create = vi.fn(async (_tx, data) => ({
      id: "session-created",
      preset: data.preset,
      status: "IN_PROGRESS",
      subject: data.subject,
      planTaskId: data.planTaskId,
      startedAt: data.startedAt,
      endedAt: null,
      actualFocusSeconds: 0,
      plannedFocusMinutes: data.plannedFocusMinutes,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));

    const result = await makeService(
      { findOpenByPlanTask, create },
      { planTasks: { acquireUserLock, findById } },
    ).startFromAiCoach(USER, planTaskId);

    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        preset,
        plannedFocusMinutes: planned,
        subject: "Türkçe",
        planTaskId,
      }),
    );
    expect(result.id).toBe("session-created");
    expect(result.plannedFocusMinutes).toBe(planned);
  });
});

describe("SessionService.getSessionRepeatStats", () => {
  it.each([
    {
      name: "returns zero when no user studied in the window",
      aggregate: { activeUsers7d: 0, repeatUsers7d: 0 },
      expectedRate: 0,
    },
    {
      name: "keeps a one-day user only in the denominator",
      aggregate: { activeUsers7d: 1, repeatUsers7d: 0 },
      expectedRate: 0,
    },
    {
      name: "counts a user active on two distinct days in numerator and denominator",
      aggregate: { activeUsers7d: 1, repeatUsers7d: 1 },
      expectedRate: 1,
    },
  ])("$name", async ({ aggregate, expectedRate }) => {
    const getSessionRepeatStats = vi.fn(async () => aggregate);
    const service = makeService(
      {},
      { activity: { getSessionRepeatStats } },
    );

    const result = await service.getSessionRepeatStats(
      new Date("2026-07-22T15:00:00.000Z"),
    );

    expect(getSessionRepeatStats).toHaveBeenCalledWith(
      expect.anything(),
      "2026-07-16",
      "2026-07-22",
    );
    expect(result).toEqual({ ...aggregate, repeatRate7d: expectedRate });
  });
});

describe("SessionService.isStudyingNow", () => {
  it("asks the repo with the planned-length grace, not a blanket window", async () => {
    // Regression: a 120-min blanket window showed orphaned IN_PROGRESS rows (tab died)
    // as "studying now" for hours. The grace is applied to the session's OWN planned end.
    const hasActiveSession = vi.fn(async () => true);
    const result = await makeService({ hasActiveSession }).isStudyingNow(USER);
    expect(result).toBe(true);
    expect(hasActiveSession).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      ACTIVE_SESSION_GRACE_MINUTES,
    );
  });

  it("reports false when no session is running", async () => {
    const hasActiveSession = vi.fn(async () => false);
    expect(await makeService({ hasActiveSession }).isStudyingNow(USER)).toBe(false);
  });
});

describe("SessionService.getTodayFocusMinutes", () => {
  it("rounds today's summed focus seconds to minutes", async () => {
    const sumCompletedFocusSecondsOnDate = vi.fn(async () => 2730); // 45.5 dk → 46
    const result = await makeService({ sumCompletedFocusSecondsOnDate }).getTodayFocusMinutes(
      USER,
    );
    expect(result).toBe(46);
    expect(sumCompletedFocusSecondsOnDate).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      TODAY,
    );
  });
});

describe("SessionService.getFocusingNowCount", () => {
  it("clamps below-threshold counts to null and caches for 60s", async () => {
    vi.useFakeTimers();
    try {
      const countFocusingNow = vi.fn(async () => 2);
      const svc = makeService({ countFocusingNow });

      expect(await svc.getFocusingNowCount()).toBeNull(); // 2 < 3 → hidden
      expect(await svc.getFocusingNowCount()).toBeNull();
      expect(countFocusingNow).toHaveBeenCalledTimes(1); // cache hit within TTL

      countFocusingNow.mockResolvedValue(7);
      vi.advanceTimersByTime(61_000);
      expect(await svc.getFocusingNowCount()).toBe(7); // TTL expired → fresh query
      expect(countFocusingNow).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("SessionService.list", () => {
  it("includes planTaskTitle from the list join", async () => {
    const startedAt = new Date("2026-07-10T10:00:00Z");
    const endedAt = new Date("2026-07-10T10:25:00Z");
    const listPaged = vi.fn(async () => ({
      items: [
        {
          id: "s1",
          userId: USER,
          preset: "25_5",
          status: "COMPLETED",
          subject: "Coğrafya",
          planTaskId: "task-1",
          planTaskTitle: "Seans bağlantısı",
          startedAt,
          endedAt,
          actualFocusSeconds: 1500,
          plannedFocusMinutes: null,
          sessionMood: null,
          struggleNote: null,
          aiReflection: null,
          aiModel: null,
          aiReflectedAt: null,
          createdAt: startedAt,
          updatedAt: endedAt,
        },
      ],
      total: 1,
    }));

    const result = await makeService({ listPaged }).list(USER, { page: 1, pageSize: 5 });

    expect(result.items[0]?.planTaskTitle).toBe("Seans bağlantısı");
    expect(result.items[0]?.planTaskId).toBe("task-1");
  });

  it("forwards from/to date bounds and subject to listPaged", async () => {
    const listPaged = vi.fn(async () => ({ items: [], total: 0 }));
    await makeService({ listPaged }).list(USER, {
      page: 2,
      pageSize: 15,
      subject: "Matematik",
      from: "2026-07-01",
      to: "2026-07-12",
    });
    expect(listPaged).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      2,
      15,
      "Matematik",
      "2026-07-01",
      "2026-07-12",
    );
  });
});

describe("SessionService.getRecentSummary", () => {
  let recentSummary: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    recentSummary = vi.fn();
  });

  it("shapes the PII-free summary: distinct subjects (capped), rounded minutes, last note", async () => {
    const raw: RecentSummaryRow = {
      count7d: 5,
      focusSeconds7d: 3630, // → 61 dk (rounded)
      recentRows: [
        { subject: "Matematik", struggleNote: "  paragraf  " },
        { subject: "Matematik", struggleNote: "türev" },
        { subject: "Tarih", struggleNote: null },
        { subject: "Coğrafya", struggleNote: null },
        { subject: "Vatandaşlık", struggleNote: null },
        { subject: "Türkçe", struggleNote: null }, // 5th distinct → dropped (cap 4)
      ],
    };
    recentSummary.mockResolvedValue(raw);

    const summary = await makeService({ recentSummary }).getRecentSummary(USER);

    expect(summary).not.toBeNull();
    expect(summary!.count7d).toBe(5);
    expect(summary!.focusMinutes7d).toBe(61);
    expect(summary!.subjects).toEqual(["Matematik", "Tarih", "Coğrafya", "Vatandaşlık"]);
    expect(summary!.lastStruggleNote).toBe("paragraf"); // most-recent non-empty, trimmed
  });

  it("returns null when there is no recent activity", async () => {
    recentSummary.mockResolvedValue({
      count7d: 0,
      focusSeconds7d: 0,
      recentRows: [],
    } satisfies RecentSummaryRow);

    expect(await makeService({ recentSummary }).getRecentSummary(USER)).toBeNull();
  });

  it("still summarizes older subjects/notes even when the 7-day count is zero", async () => {
    recentSummary.mockResolvedValue({
      count7d: 0,
      focusSeconds7d: 0,
      recentRows: [{ subject: "Fizik", struggleNote: "optik" }],
    } satisfies RecentSummaryRow);

    const summary = await makeService({ recentSummary }).getRecentSummary(USER);
    expect(summary).not.toBeNull();
    expect(summary!.count7d).toBe(0);
    expect(summary!.subjects).toEqual(["Fizik"]);
    expect(summary!.lastStruggleNote).toBe("optik");
  });
});

describe("SessionService.recordFeedback / setAiReflection", () => {
  it("clears the AI reflection cache when mood or note changes", async () => {
    const findById = vi.fn(async () => ({
      id: "s1",
      sessionMood: 1,
      struggleNote: null,
      endedAt: new Date(),
      aiReflection: "eski",
    }));
    const update = vi.fn(async (_tx: unknown, _u: string, _id: string, patch: Record<string, unknown>) => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      startedAt: new Date(),
      endedAt: new Date(),
      actualFocusSeconds: 60,
      plannedFocusMinutes: null,
      sessionMood: patch.sessionMood,
      struggleNote: patch.struggleNote ?? null,
      aiReflection: patch.aiReflection ?? null,
    }));

    await makeService({ findById, update }).recordFeedback(USER, "s1", { mood: 3 });

    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      "s1",
      expect.objectContaining({
        sessionMood: 3,
        aiReflection: null,
        aiModel: null,
        aiReflectedAt: null,
        aiSuggestedTask: null,
      }),
    );
  });

  it("does not clear the cache when feedback is identical", async () => {
    const findById = vi.fn(async () => ({
      id: "s1",
      sessionMood: 2,
      struggleNote: "paragraf",
      endedAt: new Date(),
      aiReflection: "cached",
    }));
    const update = vi.fn(async (_tx: unknown, _u: string, _id: string, patch: Record<string, unknown>) => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      startedAt: new Date(),
      endedAt: new Date(),
      actualFocusSeconds: 60,
      plannedFocusMinutes: null,
      sessionMood: 2,
      struggleNote: "paragraf",
      aiReflection: "cached",
      ...patch,
    }));

    await makeService({ findById, update }).recordFeedback(USER, "s1", {
      mood: 2,
      struggleNote: "paragraf",
    });

    const patch = update.mock.calls[0]![3] as Record<string, unknown>;
    expect(patch.aiReflection).toBeUndefined();
  });
});

describe("SessionService.finalize", () => {
  const startedAt = new Date("2026-07-09T10:00:00Z");

  it("emits SESSION_COMPLETED when status is COMPLETED", async () => {
    const emit = vi.fn();
    const findById = vi.fn(async () => ({
      id: "s1",
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 1500,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const findByDate = vi.fn(async () => null);
    const hasCompletedOnDate = vi.fn(async () => true);
    const upsertHasSession = vi.fn(async () => undefined);

    await makeService(
      { findById, update, hasCompletedOnDate },
      { activity: { findByDate, upsertHasSession }, events: { emit } },
    ).finalize(USER, "s1", { status: "COMPLETED", actualFocusSeconds: 1500 });

    expect(emit).toHaveBeenCalledWith(
      CoachingEventTopic.SESSION_COMPLETED,
      expect.objectContaining({ userId: USER }),
    );
    expect(hasCompletedOnDate).toHaveBeenCalledWith(
      expect.anything(),
      USER,
      "2026-07-09",
      300,
    );
  });

  it("does not emit SESSION_COMPLETED when focus is below min threshold", async () => {
    const emit = vi.fn();
    const findById = vi.fn(async () => ({
      id: "s1",
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 60,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const findByDate = vi.fn(async () => null);
    const hasCompletedOnDate = vi.fn(async () => false);
    const upsertHasSession = vi.fn(async () => undefined);

    const result = await makeService(
      { findById, update, hasCompletedOnDate },
      { activity: { findByDate, upsertHasSession }, events: { emit } },
    ).finalize(USER, "s1", { status: "COMPLETED", actualFocusSeconds: 60 });

    expect(emit).not.toHaveBeenCalledWith(
      CoachingEventTopic.SESSION_COMPLETED,
      expect.anything(),
    );
    expect(result.countsAsFocusSession).toBe(false);
  });

  it("does not emit SESSION_COMPLETED when status is ABANDONED", async () => {
    const emit = vi.fn();
    const findById = vi.fn(async () => ({
      id: "s1",
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "ABANDONED",
      subject: null,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 300,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const findByDate = vi.fn(async () => ({ hasSession: true }));
    const hasCompletedOnDate = vi.fn(async () => false);
    const upsertHasSession = vi.fn(async () => undefined);

    await makeService(
      { findById, update, hasCompletedOnDate },
      { activity: { findByDate, upsertHasSession }, events: { emit } },
    ).finalize(USER, "s1", { status: "ABANDONED", actualFocusSeconds: 300 });

    expect(emit).not.toHaveBeenCalledWith(
      CoachingEventTopic.SESSION_COMPLETED,
      expect.anything(),
    );
  });

  it.each(["2026-11-02T20:59:59.999Z", "2026-11-02T23:18:24.004Z"])(
    "auto-completes the Istanbul plan and emits completion at %s", async (instant) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(instant));
    const planDate = todayInIstanbul();
    const emit = vi.fn();
    const planTaskId = "00000000-0000-4000-8000-000000000001";
    const findById = vi.fn(async () => ({
      id: "s1",
      planTaskId,
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      planTaskId,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 1500,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const acquireUserLock = vi.fn(async () => undefined);
    const findByDate = vi.fn(async () => null);
    const hasCompletedOnDate = vi.fn(async () => true);
    const upsertHasSession = vi.fn(async () => undefined);
    const upsertTasksDone = vi.fn(async () => undefined);
    const taskUpdate = vi.fn(async () => undefined);
    const countDone = vi.fn(async () => 1);
    const countTotal = vi.fn(async () => 1);
    const planFindById = vi.fn(async () => ({
      id: planTaskId,
      status: "PENDING",
      taskDate: planDate,
    }));

    const result = await makeService(
      { findById, update, hasCompletedOnDate },
      {
        planTasks: {
          acquireUserLock,
          findById: planFindById,
          update: taskUpdate,
          countDone,
          countTotal,
        },
        activity: { findByDate, upsertHasSession, upsertTasksDone },
        events: { emit },
      },
    ).finalize(USER, "s1", { status: "COMPLETED", actualFocusSeconds: 1500 });
    expect(acquireUserLock).toHaveBeenCalledWith(expect.anything(), USER);
    expect(acquireUserLock.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0]!,
    );

    expect(taskUpdate).toHaveBeenCalledWith(expect.anything(), USER, planTaskId, {
      status: "DONE",
    });
    expect(upsertTasksDone).toHaveBeenCalledWith(expect.anything(), USER, planDate, 1);
    expect(result.planTaskAutoCompleted).toBe(true);
    expect(emit).toHaveBeenCalledWith(
      CoachingEventTopic.PLAN_COMPLETED,
      expect.objectContaining({ userId: USER }),
    );
  });

  it("does not auto-complete plan task when focus is below min threshold", async () => {
    const planTaskId = "00000000-0000-4000-8000-000000000002";
    const taskUpdate = vi.fn();
    const planFindById = vi.fn(async () => ({
      id: planTaskId,
      status: "PENDING",
      taskDate: TODAY,
    }));
    const findById = vi.fn(async () => ({
      id: "s1",
      planTaskId,
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      planTaskId,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 60,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const findByDate = vi.fn(async () => null);
    const hasCompletedOnDate = vi.fn(async () => false);
    const upsertHasSession = vi.fn(async () => undefined);

    const result = await makeService(
      { findById, update, hasCompletedOnDate },
      {
        planTasks: { findById: planFindById, update: taskUpdate },
        activity: { findByDate, upsertHasSession },
      },
    ).finalize(USER, "s1", { status: "COMPLETED", actualFocusSeconds: 60 });

    expect(planFindById).not.toHaveBeenCalled();
    expect(taskUpdate).not.toHaveBeenCalled();
    expect(result.planTaskAutoCompleted).toBe(false);
  });

  it("does not auto-complete when linked plan task is already DONE", async () => {
    const planTaskId = "00000000-0000-4000-8000-000000000003";
    const taskUpdate = vi.fn();
    const planFindById = vi.fn(async () => ({
      id: planTaskId,
      status: "DONE",
      taskDate: TODAY,
    }));
    const findById = vi.fn(async () => ({
      id: "s1",
      planTaskId,
      startedAt,
      endedAt: null,
    }));
    const update = vi.fn(async () => ({
      id: "s1",
      preset: "25_5",
      status: "COMPLETED",
      subject: null,
      planTaskId,
      startedAt,
      endedAt: new Date(),
      actualFocusSeconds: 1500,
      plannedFocusMinutes: null,
      sessionMood: null,
      struggleNote: null,
      aiReflection: null,
    }));
    const findByDate = vi.fn(async () => null);
    const hasCompletedOnDate = vi.fn(async () => true);
    const upsertHasSession = vi.fn(async () => undefined);

    const result = await makeService(
      { findById, update, hasCompletedOnDate },
      {
        planTasks: { findById: planFindById, update: taskUpdate },
        activity: { findByDate, upsertHasSession },
      },
    ).finalize(USER, "s1", { status: "COMPLETED", actualFocusSeconds: 1500 });

    expect(taskUpdate).not.toHaveBeenCalled();
    expect(result.planTaskAutoCompleted).toBe(false);
  });
});
