import { Injectable } from "@nestjs/common";
import { afterCommit } from "../../../database/rls";
import type { EnqueueOptions, JobQueuePort } from "../../../shared/ports/job-queue.port";
import { JOB_QUEUE_PORT } from "../../../shared/ports/job-queue.port";
import { JobRunnerService } from "../application/job-runner.service";
import { JobRepository } from "./job.repository";

/** Postgres `jobs` table adapter for {@link JobQueuePort}. */
@Injectable()
export class PostgresJobQueueAdapter implements JobQueuePort {
  constructor(
    private readonly jobs: JobRepository,
    private readonly runner: JobRunnerService,
  ) {}

  async enqueue<T>(
    name: string,
    payload: T,
    options?: EnqueueOptions,
  ): Promise<{ jobId: string }> {
    // Before the commit the runner cannot see the job, and it could be asleep again by then.
    // Registered before the insert, so a transaction it refuses adds no job.
    if (options?.transaction) afterCommit(options.transaction, () => this.runner.wake());
    const row = await this.jobs.insert({
      name,
      payload: payload as Record<string, unknown>,
      runAt: options?.runAt,
      maxAttempts: options?.maxAttempts,
    }, options?.transaction);
    if (!options?.transaction) this.runner.wake();
    return { jobId: row.id };
  }
}

/** Re-export token for module wiring. */
export { JOB_QUEUE_PORT };
