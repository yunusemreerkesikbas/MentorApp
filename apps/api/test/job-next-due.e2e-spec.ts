import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, createPool } from "../src/database/drizzle";
import { withServiceContext } from "../src/database/rls";
import { jobs } from "../src/database/schema";
import { JobRepository, type NewJob } from "../src/modules/notifications/infrastructure/job.repository";

const HOUR = 3_600_000;

describe("next due job (PostgreSQL)", () => {
  const pool = createPool(process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test");
  const db = createDatabase(pool);
  const repository = new JobRepository(db);
  const nextDue = () => withServiceContext(db, (tx) => repository.nextDueInMs(tx));
  const add = (values: Partial<NewJob>) => withServiceContext(db, (tx) =>
    tx.insert(jobs).values({ name: "next-due.fixture", payload: {}, status: "PENDING", ...values }));
  const clear = () => withServiceContext(db, (tx) => tx.delete(jobs));

  // The answer covers the whole queue; earlier sequential e2e suites leave pending jobs.
  beforeAll(clear);
  beforeEach(clear);
  afterAll(async () => { await clear(); await pool.end(); });

  it("answers null when no job is waiting", async () => {
    await expect(nextDue()).resolves.toBeNull();
    await add({ status: "COMPLETED", runAt: new Date(Date.now() + HOUR) });
    await expect(nextDue()).resolves.toBeNull();
  });

  it("counts down to the earliest scheduled job", async () => {
    await add({ runAt: new Date(Date.now() + 5 * HOUR) });
    await add({ runAt: new Date(Date.now() + 2 * HOUR) });
    const dueInMs = await nextDue();
    expect(typeof dueInMs).toBe("number");
    expect(Math.abs(dueInMs! - 2 * HOUR)).toBeLessThan(60_000);
  });

  it("is negative for an overdue job", async () => {
    await add({ runAt: new Date(Date.now() - HOUR) });
    expect(await nextDue()).toBeLessThan(0);
  });

  it("sleeps until the time a failed job asked for, and gives up after its last attempt", async () => {
    await add({ maxAttempts: 2 });
    const retryAt = new Date(Date.now() + 9 * HOUR);
    const fail = async () => {
      const [job] = await withServiceContext(db, (tx) => repository.claimBatch(tx, 1));
      await withServiceContext(db, (tx) => repository.markFailed(tx, job!, "quota used up", retryAt));
      return (await repository.findById(job!.id))!;
    };
    expect(await fail()).toMatchObject({ status: "PENDING", attempts: 1, runAt: retryAt, lastError: "quota used up" });
    expect(Math.abs((await nextDue())! - 9 * HOUR)).toBeLessThan(60_000);

    await withServiceContext(db, (tx) => tx.update(jobs).set({ runAt: new Date() }));
    expect(await fail()).toMatchObject({ status: "DEAD", attempts: 2 });
  });

  it("ignores a job that has no attempts left, because it can never be claimed", async () => {
    await add({ runAt: new Date(Date.now() - HOUR), attempts: 5, maxAttempts: 5 });
    await expect(nextDue()).resolves.toBeNull();
    await expect(withServiceContext(db, (tx) => repository.claimBatch(tx, 1))).resolves.toEqual([]);
  });
});
