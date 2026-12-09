import { afterEach, describe, expect, it, vi } from "vitest";
import { UnauthorizedError } from "../../../common/errors/domain-error";
import { NotificationStreamService } from "./notification-stream.service";

const limits = { get: () => 6 };

afterEach(() => vi.useRealTimers());

describe("NotificationStreamService session revocation", () => {
  it("binds a one-time ticket to the exact issuing user and session", () => {
    const service = new NotificationStreamService({} as never, limits as never);
    const token = service.createStreamToken("user1", "session1");
    expect(service.validateAndConsumeStreamToken(token)).toEqual({ userId: "user1", sessionId: "session1" });
    expect(() => service.validateAndConsumeStreamToken(token)).toThrow(UnauthorizedError);
  });

  it("rejects an expired ticket", () => {
    vi.useFakeTimers();
    const service = new NotificationStreamService({} as never, limits as never);
    const token = service.createStreamToken("user1", "session1");
    vi.advanceTimersByTime(60_000);
    expect(() => service.validateAndConsumeStreamToken(token)).toThrow(UnauthorizedError);
  });

  it("rejects a valid ticket if its login session was revoked before connection", async () => {
    const validateSession = vi.fn().mockRejectedValue(new UnauthorizedError());
    const service = new NotificationStreamService({ validateSession } as never, limits as never);
    const token = service.createStreamToken("user1", "session1");
    const principal = service.validateAndConsumeStreamToken(token);
    await expect(service.createStream(principal.userId, principal.sessionId)).rejects.toThrow(UnauthorizedError);
    expect(validateSession).toHaveBeenCalledWith("session1", "user1");
  });

  it("closes a revoked stream at the next heartbeat while another session stays active", async () => {
    vi.useFakeTimers();
    const revoked = new Set<string>();
    const validateSession = vi.fn(async (sessionId: string) => {
      if (revoked.has(sessionId)) throw new UnauthorizedError();
      return { id: "user1", sessionId };
    });
    const service = new NotificationStreamService({ validateSession } as never, limits as never);
    const closed = vi.fn();
    const events1: unknown[] = [];
    const events2: unknown[] = [];
    const sub1 = (await service.createStream("user1", "session1"))
      .subscribe({ next: (event) => events1.push(event.data), complete: closed });
    const sub2 = (await service.createStream("user1", "session2"))
      .subscribe((event) => events2.push(event.data));
    revoked.add("session1");
    await vi.advanceTimersByTimeAsync(25_000);
    service.pushRealtimeEvent("user1", "new_notification");
    expect(closed).toHaveBeenCalledOnce();
    expect(sub1.closed).toBe(true);
    expect(events1).toEqual([]);
    expect(events2).toEqual(["", { event: "new_notification" }]);
    sub2.unsubscribe();
    await vi.advanceTimersByTimeAsync(25_000);
    expect(validateSession).toHaveBeenCalledTimes(4);
  });
});

describe("SSE admission and shared heartbeats", () => {
  const caps: Record<string, number> = {
    "notifications.stream.max_per_session": 2,
    "notifications.stream.max_per_user": 3,
    "notifications.stream.max_per_instance": 4,
  };
  const config = { get: (key: string) => caps[key] };

  it("counts concurrent reservations, rejects overflow before checking the DB, and releases slots", async () => {
    const validateSession = vi.fn().mockResolvedValue({});
    const svc = new NotificationStreamService({ validateSession } as never, config as never);
    const slots = await Promise.allSettled(Array.from({ length: 3 }, () => svc.createStream("user1", "s1")));
    const subscriptions = slots.flatMap((slot) => slot.status === "fulfilled" ? [slot.value.subscribe()] : []);
    expect(subscriptions).toHaveLength(2);
    expect(validateSession).toHaveBeenCalledTimes(2);
    subscriptions.push((await svc.createStream("user1", "s2")).subscribe());
    await expect(svc.createStream("user1", "s3")).rejects.toMatchObject({ httpStatus: 429 });
    subscriptions.push((await svc.createStream("user2", "s4")).subscribe());
    await expect(svc.createStream("user3", "s5")).rejects.toMatchObject({ httpStatus: 429 });
    expect(validateSession).toHaveBeenCalledTimes(4);
    subscriptions.forEach((subscription) => subscription.unsubscribe());
    (await svc.createStream("user1", "s1")).subscribe().unsubscribe();
  });

  it("uses one heartbeat for both connections and closes both on revocation", async () => {
    vi.useFakeTimers();
    const validateSession = vi.fn().mockResolvedValue({});
    const svc = new NotificationStreamService({ validateSession } as never, config as never);
    const first = (await svc.createStream("user1", "s1")).subscribe();
    const second = (await svc.createStream("user1", "s1")).subscribe();
    await vi.advanceTimersByTimeAsync(25_000);
    expect(validateSession).toHaveBeenCalledTimes(3);
    validateSession.mockRejectedValueOnce(new UnauthorizedError());
    await vi.advanceTimersByTimeAsync(25_000);
    expect(first.closed && second.closed).toBe(true);
    expect(validateSession).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(25_000);
    expect(validateSession).toHaveBeenCalledTimes(4);
  });
});
