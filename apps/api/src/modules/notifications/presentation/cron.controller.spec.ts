import { describe, expect, it, vi } from "vitest";
import { CronController } from "./cron.controller";

describe("CronController.processJobs", () => {
  it("returns the batch result and wakes the runner, so retries of this batch get a timer", async () => {
    const batch = { processed: 1, completed: 0, failed: 1, dead: 0 };
    const order: string[] = [];
    const runner = {
      processBatch: vi.fn(async () => { order.push("batch"); return batch; }),
      wake: vi.fn(() => { order.push("wake"); }),
    };
    const unused = {} as never;
    const controller = new CronController(
      runner as never, unused, unused, unused, unused, unused, unused, unused, unused, unused,
    );
    await expect(controller.processJobs()).resolves.toEqual(batch);
    expect(order).toEqual(["batch", "wake"]);
  });

  it("wakes the runner and keeps the error when the batch fails half way", async () => {
    const runner = { processBatch: vi.fn().mockRejectedValue(new Error("db down")), wake: vi.fn() };
    const unused = {} as never;
    const controller = new CronController(
      runner as never, unused, unused, unused, unused, unused, unused, unused, unused, unused,
    );
    await expect(controller.processJobs()).rejects.toThrow("db down");
    expect(runner.wake).toHaveBeenCalledOnce();
  });
});

describe("CronController.dispatchDailyReminders", () => {
  it("runs the waitlist KVKK purge with the daily trigger", async () => {
    const purge = () => ({ purgeExpired: vi.fn(async () => undefined) });
    const waitlist = purge();
    const mobileGoogle = purge();
    const controller = new CronController(
      {} as never,
      { dispatchForToday: vi.fn(async () => ({ sent: 0 })) } as never,
      {} as never,
      {} as never,
      {} as never,
      purge() as never,
      purge() as never,
      purge() as never,
      waitlist as never,
      mobileGoogle as never,
    );
    await expect(controller.dispatchDailyReminders()).resolves.toEqual({ sent: 0 });
    expect(waitlist.purgeExpired).toHaveBeenCalledTimes(1);
    expect(mobileGoogle.purgeExpired).toHaveBeenCalledTimes(1);
  });
});
