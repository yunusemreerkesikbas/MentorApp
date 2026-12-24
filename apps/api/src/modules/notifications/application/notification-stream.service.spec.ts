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

  it("drops the event and closes a revoked stream while another session stays active", async () => {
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
    service.pushRealtimeEvent("user1", "new_notification");
    await vi.waitFor(() => expect(events2).toEqual([{ event: "new_notification" }]));
    expect(closed).toHaveBeenCalledOnce();
    expect(sub1.closed).toBe(true);
    expect(events1).toEqual([]);

    service.pushRealtimeEvent("user1", "achievement_awarded");
    await vi.waitFor(() => expect(events2).toHaveLength(2));
    expect(events1).toEqual([]);
    sub2.unsubscribe();
  });

  it("delivers events in order while the session check is running", async () => {
    const answers: (() => void)[] = [];
    const validateSession = vi.fn().mockResolvedValueOnce({})
      .mockImplementation(() => new Promise<void>((resolve) => { answers.push(resolve); }));
    const service = new NotificationStreamService({ validateSession } as never, limits as never);
    const events: unknown[] = [];
    const sub = (await service.createStream("user1", "session1")).subscribe((event) => events.push(event.data));
    service.pushRealtimeEvent("user1", "first");
    service.pushRealtimeEvent("user1", "second");
    expect(events).toEqual([]);
    answers[0]!();
    await vi.waitFor(() => expect(events).toEqual([{ event: "first" }]));
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]!();
    await vi.waitFor(() => expect(events).toEqual([{ event: "first" }, { event: "second" }]));
    sub.unsubscribe();
  });

  it("closes the stream when the API shuts down", async () => {
    const service = new NotificationStreamService({ validateSession: vi.fn().mockResolvedValue({}) } as never, limits as never);
    const closed = vi.fn();
    (await service.createStream("user1", "session1")).subscribe({ complete: closed });
    service.onModuleDestroy();
    expect(closed).toHaveBeenCalledOnce();
  });

  it("closes at once on shutdown while a session check is still running", async () => {
    const validateSession = vi.fn().mockResolvedValueOnce({}).mockReturnValue(new Promise(() => {}));
    const service = new NotificationStreamService({ validateSession } as never, limits as never);
    const closed = vi.fn();
    (await service.createStream("user1", "session1")).subscribe({ complete: closed });
    service.pushRealtimeEvent("user1", "new_notification");
    service.onModuleDestroy();
    expect(closed).toHaveBeenCalledOnce();
  });
});

describe("SSE admission and heartbeats", () => {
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

  it("sends heartbeats without a session query, so an open tab lets the database sleep", async () => {
    vi.useFakeTimers();
    const validateSession = vi.fn().mockResolvedValue({});
    const svc = new NotificationStreamService({ validateSession } as never, config as never);
    const frames: unknown[] = [];
    const sub = (await svc.createStream("user1", "s1")).subscribe((event) => frames.push(event.data));
    expect(validateSession).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(75_000);
    expect(frames).toEqual(["", "", ""]);
    expect(validateSession).toHaveBeenCalledOnce();
    sub.unsubscribe();
    await vi.advanceTimersByTimeAsync(25_000);
    expect(frames).toHaveLength(3);
    expect(vi.getTimerCount()).toBe(0);
  });
});
