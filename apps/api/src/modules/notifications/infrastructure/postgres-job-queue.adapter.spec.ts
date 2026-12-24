import { describe, expect, it, vi } from "vitest";
import { withServiceContext } from "../../../database/rls";
import { PostgresJobQueueAdapter } from "./postgres-job-queue.adapter";

describe("PostgresJobQueueAdapter", () => {
  const setup = () => {
    const order: string[] = [];
    const jobs = { insert: vi.fn(async () => { order.push("insert"); return { id: "job-1" }; }) };
    const runner = { wake: vi.fn(() => { order.push("wake"); }) };
    return { order, queue: new PostgresJobQueueAdapter(jobs as never, runner as never) };
  };

  it("wakes the runner after adding a job on its own", async () => {
    const { order, queue } = setup();
    await expect(queue.enqueue("mail", { to: "a" })).resolves.toEqual({ jobId: "job-1" });
    expect(order).toEqual(["insert", "wake"]);
  });

  it("wakes the runner only once the caller's transaction has committed", async () => {
    const { order, queue } = setup();
    const db = {
      transaction: async (run: (tx: unknown) => Promise<unknown>) => {
        const result = await run({ execute: vi.fn() });
        order.push("commit");
        return result;
      },
    };
    await withServiceContext(db as never, async (transaction) => {
      await queue.enqueue("mail", { to: "a" }, { transaction });
      order.push("slow work");
    });
    expect(order).toEqual(["insert", "slow work", "commit", "wake"]);
  });

  it("adds nothing when it cannot follow the caller's transaction", async () => {
    const { order, queue } = setup();
    await expect(queue.enqueue("mail", {}, { transaction: {} as never })).rejects.toThrow("afterCommit");
    expect(order).toEqual([]);
  });

  it("does not wake the runner when the job could not be added", async () => {
    const runner = { wake: vi.fn() };
    const queue = new PostgresJobQueueAdapter({ insert: vi.fn().mockRejectedValue(new Error("db")) } as never, runner as never);
    await expect(queue.enqueue("mail", {})).rejects.toThrow("db");
    expect(runner.wake).not.toHaveBeenCalled();
  });
});
