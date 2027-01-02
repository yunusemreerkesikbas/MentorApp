import { Inject, Injectable } from "@nestjs/common";
import { and, eq, inArray, lte, lt, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database, DatabaseTx } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import { jobs } from "../../../database/schema";
import { JobStatus } from "../domain/notifications.constants";

export type JobRow = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
export const INTERRUPTED_JOB_REASON = "Execution interrupted; outcome unknown; manual review required.";

/** Data access for the MVP `jobs` queue table (SERVICE context — no RLS on jobs). */
@Injectable()
export class JobRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(
    data: Pick<NewJob, "name" | "payload" | "runAt" | "maxAttempts">,
    transaction?: DatabaseTx,
  ): Promise<JobRow> {
    const insert = async (tx: DatabaseTx) => {
      const rows = await tx
        .insert(jobs)
        .values({
          name: data.name,
          payload: data.payload,
          runAt: data.runAt ?? new Date(),
          maxAttempts: data.maxAttempts ?? 5,
          status: JobStatus.PENDING,
        })
        .returning();
      return rows[0]!;
    };
    return transaction ? insert(transaction) : withServiceContext(this.db, insert);
  }

  /** Claim a batch of runnable jobs (SKIP LOCKED — safe for concurrent cron workers). */
  async claimBatch(tx: DatabaseTx, limit: number): Promise<JobRow[]> {
    const picked = await tx.execute<{ id: string }>(sql`
      SELECT id FROM jobs
      WHERE status = ${JobStatus.PENDING}
        AND run_at <= now()
        AND attempts < max_attempts
      ORDER BY run_at ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    `);
    const ids = picked.rows.map((r) => r.id);
    if (ids.length === 0) return [];

    return tx
      .update(jobs)
      .set({
        status: JobStatus.RUNNING,
        attempts: sql<number>`${jobs.attempts} + 1`,
        updatedAt: sql`now()`,
      })
      .where(inArray(jobs.id, ids))
      .returning();
  }

  /**
   * Milliseconds until the earliest job {@link claimBatch} could take; negative when overdue, `null`
   * when there is none. Same filter as `claimBatch`: a row it skips would make the runner spin.
   */
  async nextDueInMs(tx: DatabaseTx): Promise<number | null> {
    const result = await tx.execute<{ due_in_ms: number | null }>(sql`
      SELECT ceil(extract(epoch FROM min(run_at) - now()) * 1000)::float8 AS due_in_ms FROM jobs
      WHERE status = ${JobStatus.PENDING}
        AND attempts < max_attempts
    `);
    return result.rows[0]?.due_in_ms ?? null;
  }

  /** Lock only stale RUNNING rows; their provider outcome is unknown, so never replay them. */
  async quarantineInterrupted(tx: DatabaseTx, limit: number, timeoutSeconds: number): Promise<JobRow[]> {
    const picked = await tx.execute<{ id: string }>(sql`
      SELECT id FROM jobs
      WHERE status = ${JobStatus.RUNNING}
        AND updated_at < now() - (${timeoutSeconds} * interval '1 second')
      ORDER BY updated_at, id
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    `);
    const ids = picked.rows.map((row) => row.id);
    if (!ids.length) return [];
    return tx.update(jobs).set({
      status: JobStatus.DEAD, lastError: INTERRUPTED_JOB_REASON, updatedAt: sql`now()`,
    }).where(inArray(jobs.id, ids)).returning();
  }

  async heartbeat(tx: DatabaseTx, job: JobRow): Promise<boolean> {
    const updated = await tx.update(jobs).set({ updatedAt: sql`now()` })
      .where(and(eq(jobs.id, job.id), eq(jobs.status, JobStatus.RUNNING), eq(jobs.attempts, job.attempts)))
      .returning({ id: jobs.id });
    return updated.length === 1;
  }

  /** Force a job straight to DEAD (no retry) — for permanent failures like a missing handler. */
  async markDead(tx: DatabaseTx, id: string, error: string, attempts: number): Promise<boolean> {
    const updated = await tx
      .update(jobs)
      .set({ status: JobStatus.DEAD, lastError: error.slice(0, 2000), updatedAt: sql`now()` })
      .where(and(eq(jobs.id, id), eq(jobs.status, JobStatus.RUNNING), eq(jobs.attempts, attempts)))
      .returning({ id: jobs.id });
    return updated.length === 1;
  }

  async markCompleted(tx: DatabaseTx, id: string, attempts: number): Promise<boolean> {
    const updated = await tx
      .update(jobs)
      .set({ status: JobStatus.COMPLETED, lastError: null, updatedAt: sql`now()` })
      .where(and(eq(jobs.id, id), eq(jobs.status, JobStatus.RUNNING), eq(jobs.attempts, attempts)))
      .returning({ id: jobs.id });
    return updated.length === 1;
  }

  /** Try again at `retryAt`, or after a growing delay when it is not given; DEAD after the last attempt. */
  async markFailed(
    tx: DatabaseTx,
    row: JobRow,
    error: string,
    retryAt?: Date,
  ): Promise<boolean> {
    const exhausted = row.attempts >= row.maxAttempts;
    if (!exhausted) {
      const delaySec = Math.min(3600, 60 * 2 ** (row.attempts - 1));
      const updated = await tx
        .update(jobs)
        .set({
          status: JobStatus.PENDING,
          lastError: error.slice(0, 2000),
          runAt: retryAt ?? sql`now() + (${delaySec} * interval '1 second')`,
          updatedAt: sql`now()`,
        })
        .where(and(eq(jobs.id, row.id), eq(jobs.status, JobStatus.RUNNING), eq(jobs.attempts, row.attempts)))
        .returning({ id: jobs.id });
      return updated.length === 1;
    }
    const updated = await tx
      .update(jobs)
      .set({
        status: JobStatus.DEAD,
        lastError: error.slice(0, 2000),
        updatedAt: sql`now()`,
      })
      .where(and(eq(jobs.id, row.id), eq(jobs.status, JobStatus.RUNNING), eq(jobs.attempts, row.attempts)))
      .returning({ id: jobs.id });
    return updated.length === 1;
  }

  async findById(id: string): Promise<JobRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.select().from(jobs).where(eq(jobs.id, id)).limit(1);
      return rows[0];
    });
  }

  /** Test/diagnostic helper — count pending runnable jobs. */
  async countRunnable(): Promise<number> {
    return withServiceContext(this.db, async (tx) => {
      const result = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(jobs)
        .where(
          and(
            eq(jobs.status, JobStatus.PENDING),
            lte(jobs.runAt, new Date()),
            lt(jobs.attempts, jobs.maxAttempts),
          ),
        );
      return result[0]?.count ?? 0;
    });
  }
}
