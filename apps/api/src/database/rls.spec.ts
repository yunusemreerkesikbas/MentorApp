import { describe, expect, it, vi } from "vitest";
import { afterCommit, withServiceContext, withUserContext } from "./rls";

/** Runs the callback like Drizzle does, then lets the test decide how the commit ends. */
const database = (order: string[], commit: () => void = () => {}) => ({
  transaction: async (run: (tx: unknown) => Promise<unknown>) => {
    const result = await run({ execute: vi.fn() });
    commit();
    order.push("commit");
    return result;
  },
}) as never;

describe("afterCommit", () => {
  it.each([
    ["service", withServiceContext],
    ["user", (db: never, fn: never) => withUserContext(db, { userId: "u1" }, fn)],
  ])("runs the callback after the %s transaction has committed", async (_label, open) => {
    const order: string[] = [];
    const result = await open(database(order), (async (tx: never) => {
      afterCommit(tx, () => order.push("callback"));
      order.push("work");
      return "done";
    }) as never);
    expect(result).toBe("done");
    expect(order).toEqual(["work", "commit", "callback"]);
  });

  it("refuses a transaction it cannot follow, instead of never running the callback", () => {
    expect(() => afterCommit({} as never, vi.fn())).toThrow("withUserContext or withServiceContext");
  });

  it("drops the callback when the commit fails", async () => {
    const callback = vi.fn();
    const db = database([], () => { throw new Error("commit failed"); });
    await expect(withServiceContext(db, async (tx) => afterCommit(tx, callback))).rejects.toThrow("commit failed");
    expect(callback).not.toHaveBeenCalled();
  });
});
