import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JobRow } from "../infrastructure/job.repository";
import { JobRunnerService } from "./job-runner.service";

const SECOND = 1000;
const HOUR = 3600 * SECOND;
const NAME = "wake.fixture";

interface FakeRow { id: string; runAt: number; visibleAt: number; attempts: number; maxAttempts: number; status: string }

/** An in-memory `jobs` table. `visibleAt` stands for the commit of the transaction that added the row. */
function fixture(intervalSeconds = 21_600) {
  const rows: FakeRow[] = [];
  const passes: number[] = [];
  const handled: { id: string; at: number }[] = [];
  const claimable = () => rows
    .filter((row) => row.status === "PENDING" && row.attempts < row.maxAttempts && row.visibleAt <= Date.now())
    .sort((a, b) => a.runAt - b.runAt);
  const repository = {
    quarantineInterrupted: vi.fn(async () => []),
    heartbeat: vi.fn(async () => true),
    claimBatch: vi.fn(async (): Promise<JobRow[]> => {
      passes.push(Date.now());
      const row = claimable().find((item) => item.runAt <= Date.now());
      if (!row) return [];
      row.status = "RUNNING";
      row.attempts += 1;
      return [{ ...row, name: NAME, payload: { id: row.id } } as unknown as JobRow];
    }),
    nextDueInMs: vi.fn(async (): Promise<number | null> => {
      const next = claimable()[0];
      return next ? next.runAt - Date.now() : null;
    }),
    markCompleted: vi.fn(async (_tx: unknown, id: string) => {
      rows.find((row) => row.id === id)!.status = "COMPLETED";
      return true;
    }),
    markFailed: vi.fn(async (_tx: unknown, job: JobRow) => {
      const row = rows.find((item) => item.id === job.id)!;
      row.status = "PENDING";
      row.runAt = Date.now() + 60 * SECOND;
      return true;
    }),
  };
  const db = { transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ execute: async () => undefined }) };
  const config = { get: async (key: string) => (key.endsWith("running_timeout_seconds") ? 900 : intervalSeconds) };
  const runner = new JobRunnerService(db as never, repository as never, config as never);
  const handler = vi.fn(async (payload: unknown) => {
    handled.push({ id: (payload as { id: string }).id, at: Date.now() });
  });
  runner.registerHandler(NAME, handler);
  const add = (id: string, options: { delayMs?: number; commitMs?: number; attempts?: number } = {}) => {
    rows.push({
      id, runAt: Date.now() + (options.delayMs ?? 0), visibleAt: Date.now() + (options.commitMs ?? 0),
      attempts: options.attempts ?? 0, maxAttempts: 3, status: "PENDING",
    });
    runner.wake();
  };
  /** Let the startup window pass, so a test starts from a sleeping runner. */
  const settle = async () => {
    await runner.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(5 * 60 * SECOND);
    passes.length = 0;
    vi.clearAllMocks();
  };
  return { runner, repository, handler, handled, passes, add, settle };
}

describe("JobRunnerService sleeping and waking", () => {
  let active: JobRunnerService | undefined;
  const start = async (intervalSeconds?: number) => {
    const f = fixture(intervalSeconds);
    active = f.runner;
    await f.settle();
    return f;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    active?.onModuleDestroy();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("runs an added job within two seconds", async () => {
    const f = await start();
    const addedAt = Date.now();
    f.add("mail");
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    expect(f.handled).toEqual([{ id: "mail", at: addedAt + 2 * SECOND }]);
  });

  it("keeps checking for 30 seconds, so a job committed late in its transaction still runs", async () => {
    const f = await start();
    f.add("slow-commit", { commitMs: 25 * SECOND });
    await vi.advanceTimersByTimeAsync(28 * SECOND);
    expect(f.handled.map((item) => item.id)).toEqual(["slow-commit"]);
  });

  it("stays silent until the safety check when nothing is due", async () => {
    const f = await start();
    f.add("mail");
    await vi.advanceTimersByTimeAsync(60 * SECOND);
    f.passes.length = 0;
    f.repository.nextDueInMs.mockClear();
    f.repository.quarantineInterrupted.mockClear();

    await vi.advanceTimersByTimeAsync(5.9 * HOUR);
    expect(f.passes).toEqual([]);
    expect(f.repository.nextDueInMs).not.toHaveBeenCalled();
    expect(f.repository.quarantineInterrupted).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(0.2 * HOUR);
    expect(f.passes).toHaveLength(1);
  });

  it("wakes itself for a scheduled job", async () => {
    const f = await start();
    const addedAt = Date.now();
    f.add("reminder", { delayMs: 3 * HOUR });
    await vi.advanceTimersByTimeAsync(3 * HOUR - SECOND);
    expect(f.handled).toEqual([]);
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    expect(f.handled).toEqual([{ id: "reminder", at: addedAt + 3 * HOUR }]);
  });

  it("wakes itself for a retry", async () => {
    const f = await start();
    f.handler.mockRejectedValueOnce(new Error("provider down"));
    f.add("mail");
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    expect(f.repository.markFailed).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60 * SECOND);
    expect(f.handled.map((item) => item.id)).toEqual(["mail"]);
  });

  it("does not spin when an overdue job cannot be claimed", async () => {
    const f = await start();
    // Another worker holds the row: it is due, but SKIP LOCKED passes over it.
    f.repository.claimBatch.mockImplementation(async () => { f.passes.push(Date.now()); return []; });
    f.repository.nextDueInMs.mockResolvedValue(-5 * SECOND);
    f.runner.wake();
    await vi.advanceTimersByTimeAsync(60 * SECOND);
    expect(f.passes.length).toBeLessThanOrEqual(30);
  });

  it("does not lose a wake that arrives while the next due time is being read", async () => {
    const f = await start();
    f.runner.wake();
    f.repository.nextDueInMs.mockImplementationOnce(async () => {
      // The table looked empty to this read; the job lands before the timer is set.
      f.add("raced");
      return null;
    });
    await vi.advanceTimersByTimeAsync(40 * SECOND);
    expect(f.handled.map((item) => item.id)).toEqual(["raced"]);
  });

  it("is not pushed back by a steady stream of jobs", async () => {
    const f = await start();
    for (let index = 0; index < 6; index++) {
      f.add(`mail-${index}`);
      await vi.advanceTimersByTimeAsync(SECOND);
    }
    expect(f.handled.length).toBeGreaterThanOrEqual(4);
  });

  it("tries again 60 seconds after a failed pass", async () => {
    const f = await start();
    await vi.advanceTimersByTimeAsync(5 * HOUR);
    f.repository.claimBatch.mockRejectedValueOnce(new Error("db unavailable"));
    await vi.advanceTimersByTimeAsync(HOUR);
    const failedAt = f.repository.claimBatch.mock.calls.length;
    expect(failedAt).toBeGreaterThanOrEqual(1);
    await vi.advanceTimersByTimeAsync(61 * SECOND);
    expect(f.passes).toHaveLength(1);
  });

  it("picks up leftovers after startup, also when the previous instance adds them late", async () => {
    const f = fixture();
    active = f.runner;
    await f.runner.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(150 * SECOND);
    // Written by the instance being replaced: this process gets no wake for it.
    vi.spyOn(f.runner, "wake").mockImplementation(() => undefined);
    f.add("leftover");
    await vi.advanceTimersByTimeAsync(4 * SECOND);
    expect(f.handled.map((item) => item.id)).toEqual(["leftover"]);
  });

  it("waits for every module to register its handlers, because an unknown job is dropped for good", async () => {
    const f = fixture();
    active = f.runner;
    f.add("early");
    await vi.advanceTimersByTimeAsync(60 * SECOND);
    expect(f.passes).toEqual([]);
    f.runner.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    expect(f.handled.map((item) => item.id)).toEqual(["early"]);
  });

  it("does not overlap passes while a handler is still running", async () => {
    const f = await start();
    let release!: () => void;
    f.handler.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
    f.add("slow");
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    f.runner.wake();
    await vi.advanceTimersByTimeAsync(10 * SECOND);
    expect(f.passes).toHaveLength(1);
    release();
    await vi.advanceTimersByTimeAsync(SECOND);
    expect(f.repository.markCompleted).toHaveBeenCalledOnce();
  });

  it("does nothing after shutdown", async () => {
    const f = await start();
    f.runner.onModuleDestroy();
    f.add("late");
    await vi.advanceTimersByTimeAsync(7 * HOUR);
    expect(f.passes).toEqual([]);
  });

  it("does not start again when shutdown lands during a pass", async () => {
    const f = await start();
    let release!: () => void;
    f.handler.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
    f.add("slow");
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    f.runner.onModuleDestroy();
    release();
    await vi.advanceTimersByTimeAsync(7 * HOUR);
    expect(f.passes).toHaveLength(2); // The interrupted pass finishes its own batch and stops.
  });

  it("follows the configured interval, which is the rollback", async () => {
    const f = await start(10);
    await vi.advanceTimersByTimeAsync(60 * SECOND);
    expect(f.passes).toHaveLength(6);
  });
});
