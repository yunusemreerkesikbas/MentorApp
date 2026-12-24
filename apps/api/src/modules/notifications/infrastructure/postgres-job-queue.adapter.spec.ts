import { describe, expect, it, vi } from "vitest";
import { PostgresJobQueueAdapter } from "./postgres-job-queue.adapter";

describe("PostgresJobQueueAdapter", () => {
  it.each([["on its own", undefined], ["inside a caller's transaction", {}]])(
    "wakes the runner after adding a job %s",
    async (_label, transaction) => {
      const order: string[] = [];
      const jobs = { insert: vi.fn(async () => { order.push("insert"); return { id: "job-1" }; }) };
      const runner = { wake: vi.fn(() => { order.push("wake"); }) };
      const queue = new PostgresJobQueueAdapter(jobs as never, runner as never);

      await expect(queue.enqueue("mail", { to: "a" }, { transaction: transaction as never })).resolves.toEqual({ jobId: "job-1" });
      expect(order).toEqual(["insert", "wake"]);
    },
  );

  it("does not wake the runner when the job could not be added", async () => {
    const runner = { wake: vi.fn() };
    const queue = new PostgresJobQueueAdapter({ insert: vi.fn().mockRejectedValue(new Error("db")) } as never, runner as never);
    await expect(queue.enqueue("mail", {})).rejects.toThrow("db");
    expect(runner.wake).not.toHaveBeenCalled();
  });
});
