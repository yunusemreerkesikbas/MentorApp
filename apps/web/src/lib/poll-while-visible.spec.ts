import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pollWhileVisible } from "./poll-while-visible";

class FakeDocument extends EventTarget {
  hidden = false;
  show(visible: boolean) {
    this.hidden = !visible;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

let page: FakeDocument;
beforeEach(() => {
  vi.useFakeTimers();
  page = new FakeDocument();
  vi.stubGlobal("document", page);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("pollWhileVisible", () => {
  it("runs on every tick while the tab is visible", () => {
    const run = vi.fn();
    const stop = pollWhileVisible(run, 30_000);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(90_000);
    expect(run).toHaveBeenCalledTimes(3);
    stop();
  });

  it("skips hidden ticks and catches up once on return", () => {
    const run = vi.fn();
    const stop = pollWhileVisible(run, 30_000);
    page.show(false);
    vi.advanceTimersByTime(60 * 60_000);
    expect(run).not.toHaveBeenCalled();
    page.show(true);
    expect(run).toHaveBeenCalledOnce();
    page.show(true);
    expect(run).toHaveBeenCalledOnce();
    stop();
  });

  it("does not refetch after a glance away that skipped nothing", () => {
    const run = vi.fn();
    const stop = pollWhileVisible(run, 30_000);
    page.show(false);
    vi.advanceTimersByTime(5_000);
    page.show(true);
    expect(run).not.toHaveBeenCalled();
    stop();
  });

  it("stops on cleanup", () => {
    const run = vi.fn();
    const stop = pollWhileVisible(run, 30_000);
    page.show(false);
    vi.advanceTimersByTime(30_000);
    stop();
    page.show(true);
    vi.advanceTimersByTime(90_000);
    expect(run).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
