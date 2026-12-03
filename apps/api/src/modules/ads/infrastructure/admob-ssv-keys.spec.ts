import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdmobSsvKeys } from "./admob-ssv-keys";

const okResponse = (keys: Array<{ keyId: number; pem: string }>) =>
  ({ ok: true, status: 200, json: async () => ({ keys }) }) as unknown as Response;

describe("AdmobSsvKeys", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("caches keys and refetches an unknown key at most once a minute", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse([{ keyId: 1, pem: "PEM-1" }]));
    vi.stubGlobal("fetch", fetchMock);
    const keys = new AdmobSsvKeys();

    expect(await keys.publicKeyPem("1")).toBe("PEM-1");
    expect(await keys.publicKeyPem("1")).toBe("PEM-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(61_000);
    expect(await keys.publicKeyPem("2")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(30_000);
    expect(await keys.publicKeyPem("2")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(31_000);
    fetchMock.mockResolvedValue(okResponse([{ keyId: 1, pem: "PEM-1" }, { keyId: 2, pem: "PEM-2" }]));
    expect(await keys.publicKeyPem("2")).toBe("PEM-2");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("drops keys Google removed and never serves a key set older than 24 hours", async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse([{ keyId: 1, pem: "PEM-1" }]));
    vi.stubGlobal("fetch", fetchMock);
    const keys = new AdmobSsvKeys();
    expect(await keys.publicKeyPem("1")).toBe("PEM-1");

    vi.advanceTimersByTime(61_000);
    fetchMock.mockResolvedValue(okResponse([{ keyId: 2, pem: "PEM-2" }]));
    expect(await keys.publicKeyPem("2")).toBe("PEM-2");
    expect(await keys.publicKeyPem("1")).toBeNull();

    vi.advanceTimersByTime(24 * 60 * 60_000);
    fetchMock.mockRejectedValue(new Error("down"));
    expect(await keys.publicKeyPem("2")).toBeNull();
  });

  it("shares one fetch between parallel cold-start lookups", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => {
      await Promise.resolve();
      return okResponse([{ keyId: 1, pem: "PEM-1" }]);
    });
    vi.stubGlobal("fetch", fetchMock);
    const keys = new AdmobSsvKeys();
    const [a, b] = await Promise.all([keys.publicKeyPem("1"), keys.publicKeyPem("1")]);
    expect([a, b]).toEqual(["PEM-1", "PEM-1"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a failed fetch after about five seconds", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const keys = new AdmobSsvKeys();
    expect(await keys.publicKeyPem("1")).toBeNull();
    const ok = vi.fn().mockResolvedValue(okResponse([{ keyId: 1, pem: "PEM-1" }]));
    vi.stubGlobal("fetch", ok);
    vi.advanceTimersByTime(6_000);
    expect(await keys.publicKeyPem("1")).toBe("PEM-1");
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it("returns null when the fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const keys = new AdmobSsvKeys();
    expect(await keys.publicKeyPem("1")).toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));
    vi.advanceTimersByTime(61_000);
    expect(await keys.publicKeyPem("1")).toBeNull();
  });
});
