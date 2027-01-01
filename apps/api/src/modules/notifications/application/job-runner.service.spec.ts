import { afterEach, describe, expect, it, vi } from "vitest";
import { JobStatus, JobName } from "../../../shared/notifications/constants";
import { RetryLaterError } from "../domain/job-handler";
import { JobRunnerService } from "./job-runner.service";
import type { JobRow } from "../infrastructure/job.repository";

function makeJob(overrides: Partial<JobRow> = {}): JobRow {
  const now = new Date();
  return {
    id: "job-1",
    name: JobName.SEND_EMAIL,
    payload: { to: "a@test.local" },
    status: JobStatus.RUNNING,
    attempts: 1,
    maxAttempts: 3,
    lastError: null,
    runAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const config = { get: vi.fn(async () => 900) };

// When the runner wakes and sleeps is covered in job-runner-wake.spec.ts.
describe("JobRunnerService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("registers and runs a handler to completion", async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    const jobs = {
      quarantineInterrupted: vi.fn().mockResolvedValue([]),
      heartbeat: vi.fn().mockResolvedValue(true),
      claimBatch: vi.fn().mockResolvedValueOnce([makeJob()]).mockResolvedValue([]),
      markCompleted: vi.fn().mockResolvedValue(true),
      markFailed: vi.fn().mockResolvedValue(true),
    };
    const db = {
      transaction: async <T>(cb: (tx: unknown) => Promise<T>) =>
        cb({ execute: async () => undefined }),
    } as never;

    const runner = new JobRunnerService(db, jobs as never, config as never);
    runner.registerHandler(JobName.SEND_EMAIL, handler);

    const result = await runner.processBatch(10);

    expect(result.processed).toBe(1);
    expect(result.completed).toBe(1);
    expect(handler).toHaveBeenCalledOnce();
  });

  it.each([
    ["the time a handler asked for", new RetryLaterError("quota used up", new Date("2026-12-30T06:00:00Z")), new Date("2026-12-30T06:00:00Z")],
    ["the normal backoff after any other error", new Error("provider down"), undefined],
  ])("retries at %s", async (_case, error, retryAt) => {
    const job = makeJob();
    const jobs = {
      quarantineInterrupted: vi.fn().mockResolvedValue([]),
      claimBatch: vi.fn().mockResolvedValueOnce([job]).mockResolvedValue([]),
      markFailed: vi.fn().mockResolvedValue(true),
    };
    const db = {
      transaction: async <T>(cb: (tx: unknown) => Promise<T>) =>
        cb({ execute: async () => undefined }),
    } as never;
    const runner = new JobRunnerService(db, jobs as never, config as never);
    runner.registerHandler(JobName.SEND_EMAIL, vi.fn().mockRejectedValue(error));

    expect((await runner.processBatch(10)).failed).toBe(1);
    expect(jobs.markFailed).toHaveBeenCalledWith(expect.anything(), job, error.message, retryAt);
  });

  it("marks unknown job names as dead", async () => {
    const jobs = {
      claimBatch: vi.fn().mockResolvedValue([makeJob({ name: "unknown.job" })]),
      quarantineInterrupted: vi.fn().mockResolvedValue([]),
      heartbeat: vi.fn().mockResolvedValue(true),
      markCompleted: vi.fn().mockResolvedValue(true),
      markFailed: vi.fn().mockResolvedValue(true),
      markDead: vi.fn().mockResolvedValue(true),
    };
    const db = {
      transaction: async <T>(cb: (tx: unknown) => Promise<T>) =>
        cb({ execute: async () => undefined }),
    } as never;

    const runner = new JobRunnerService(db, jobs as never, config as never);
    const result = await runner.processBatch(1);

    expect(result.dead).toBe(1);
    // Missing handler is permanent: marked DEAD directly, never rescheduled via markFailed.
    expect(jobs.markDead).toHaveBeenCalledOnce();
    expect(jobs.markFailed).not.toHaveBeenCalled();
  });
});
