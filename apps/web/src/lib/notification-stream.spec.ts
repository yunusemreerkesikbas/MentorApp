import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getNotificationStreamToken } from "./notification-api";
import { openNotificationStream } from "./notification-stream";

vi.mock("./notification-api", () => ({ getNotificationStreamToken: vi.fn() }));

class FakeEventSource {
  static all: FakeEventSource[] = [];
  static get open() { return FakeEventSource.all.filter((source) => !source.closed); }
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onopen: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) { FakeEventSource.all.push(this); }
  close() { this.closed = true; }
}

/** `EventTarget` gives the real listener behaviour; only the visibility is ours. */
class FakeDocument extends EventTarget {
  hidden = false;
  show(visible: boolean) {
    this.hidden = !visible;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

const token = vi.mocked(getNotificationStreamToken);
const flush = () => vi.advanceTimersByTimeAsync(0);
let page: FakeDocument;
let close: () => void;
const onEvent = vi.fn();
const onReturn = vi.fn();
const start = async () => {
  close = openNotificationStream({ onEvent, onReturn });
  await flush();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  FakeEventSource.all = [];
  page = new FakeDocument();
  vi.stubGlobal("document", page);
  vi.stubGlobal("EventSource", FakeEventSource);
  token.mockReset().mockResolvedValue("ticket");
});
afterEach(() => {
  close();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("openNotificationStream", () => {
  it("passes on the event name and ignores heartbeats", async () => {
    await start();
    expect(FakeEventSource.all[0]!.url).toMatch(/\/v1\/notifications\/stream\?token=ticket$/);
    FakeEventSource.all[0]!.onmessage!({ data: "" });
    FakeEventSource.all[0]!.onmessage!({ data: "{}" });
    expect(onEvent).not.toHaveBeenCalled();
    FakeEventSource.all[0]!.onmessage!({ data: JSON.stringify({ event: "new_notification" }) });
    expect(onEvent.mock.calls).toEqual([["new_notification"]]);
  });

  it("closes when the tab is hidden and opens once on return", async () => {
    await start();
    page.show(false);
    expect(FakeEventSource.open).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(token).toHaveBeenCalledOnce();
    expect(onReturn).not.toHaveBeenCalled();

    page.show(true);
    await flush();
    expect(onReturn).toHaveBeenCalledOnce();
    expect(FakeEventSource.open).toHaveLength(1);
    expect(FakeEventSource.all).toHaveLength(2);
  });

  it("reads the list again once the stream is back, so nothing is lost while it was opening", async () => {
    await start();
    FakeEventSource.all[0]!.onopen?.();
    expect(onReturn).not.toHaveBeenCalled(); // The page has just loaded the list itself.

    page.show(false);
    page.show(true);
    await flush();
    expect(onReturn).toHaveBeenCalledTimes(1);
    FakeEventSource.all[1]!.onopen?.();
    expect(onReturn).toHaveBeenCalledTimes(2);

    FakeEventSource.all[1]!.onerror!();
    await vi.advanceTimersByTimeAsync(5_000);
    FakeEventSource.all[2]!.onopen?.();
    expect(onReturn).toHaveBeenCalledTimes(3);
  });

  it("does not open when the tab is hidden while the token is on its way", async () => {
    let answer!: (value: string) => void;
    token.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    await start();
    page.show(false);
    answer("late-ticket");
    await flush();
    expect(FakeEventSource.all).toHaveLength(0);
  });

  it("opens one stream when the tab returns before an older token has arrived", async () => {
    let answer!: (value: string) => void;
    token.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    await start();
    page.show(false);
    page.show(true);
    answer("late-ticket");
    await flush();
    expect(FakeEventSource.all.map((source) => source.url.split("=")[1])).toEqual(["ticket"]);
  });

  it("does not open in a background tab until it is shown", async () => {
    page.hidden = true;
    await start();
    expect(token).not.toHaveBeenCalled();
    page.show(true);
    await flush();
    expect(FakeEventSource.open).toHaveLength(1);
  });

  it.each([
    ["the connection drops", () => FakeEventSource.all[0]!.onerror!()],
    ["the token request fails", undefined],
  ])("reconnects after 5 seconds when %s", async (_label, drop) => {
    if (!drop) token.mockRejectedValueOnce(new Error("offline"));
    await start();
    drop?.();
    expect(FakeEventSource.open).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(token).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeEventSource.open).toHaveLength(1);
  });

  it("does not reconnect while hidden", async () => {
    await start();
    FakeEventSource.all[0]!.onerror!();
    page.show(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(token).toHaveBeenCalledOnce();
  });

  it("stops everything on cleanup", async () => {
    await start();
    FakeEventSource.all[0]!.onerror!();
    close();
    page.show(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(token).toHaveBeenCalledOnce();
    expect(onReturn).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
