import { describe, expect, it, vi } from "vitest";
import { latestRead } from "./latest-read";

function setup() {
  const answers: { resolve: (value: string) => void; reject: (error: Error) => void }[] = [];
  const apply = vi.fn();
  const read = latestRead(() => new Promise<string>((resolve, reject) => { answers.push({ resolve, reject }); }), apply);
  return { answers, apply, read };
}

describe("latestRead", () => {
  it("ignores an older answer that arrives after a newer one", async () => {
    const { answers, apply, read } = setup();
    const older = read();
    const newer = read();
    answers[1]!.resolve("new");
    await newer;
    answers[0]!.resolve("old");
    await older;
    expect(apply.mock.calls).toEqual([["new"]]);
  });

  it("applies answers that arrive in order", async () => {
    const { answers, apply, read } = setup();
    const reads = [read(), read()];
    answers[0]!.resolve("old");
    answers[1]!.resolve("new");
    await Promise.all(reads);
    expect(apply.mock.calls).toEqual([["old"], ["new"]]);
  });

  it("still applies the older answer when the newer read fails", async () => {
    const { answers, apply, read } = setup();
    const older = read();
    const newer = read();
    answers[1]!.reject(new Error("offline"));
    await expect(newer).rejects.toThrow("offline");
    answers[0]!.resolve("old");
    await older;
    expect(apply.mock.calls).toEqual([["old"]]);
  });
});
