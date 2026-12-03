import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  REFRESH_TOKEN_STORAGE_KEY,
  createSecureTokenStore,
  getCachedRefreshToken,
} from "./secure-token.ts";

describe("secure token store adapter", () => {
  it("persists, caches in memory for sync header reads, and clears refresh token", async () => {
    const map = new Map<string, string>();
    const store = createSecureTokenStore({
      getItemAsync: async (k) => map.get(k) ?? null,
      setItemAsync: async (k, v) => {
        map.set(k, v);
      },
      deleteItemAsync: async (k) => {
        map.delete(k);
      },
    });

    assert.equal(await store.getRefreshToken(), null);
    await store.setRefreshToken("rt-123");
    assert.equal(map.get(REFRESH_TOKEN_STORAGE_KEY), "rt-123");
    assert.equal(getCachedRefreshToken(), "rt-123");

    await store.clearRefreshToken();
    assert.equal(getCachedRefreshToken(), null);
    assert.equal(await store.getRefreshToken(), null);
  });

  it("keeps the persisted token consistent when logout or a new login overlaps an older write", async () => {
    let finishOldWrite!: () => void;
    const oldWrite = new Promise<void>((resolve) => { finishOldWrite = resolve; });
    let saved: string | null = null;
    const store = createSecureTokenStore({
      getItemAsync: async () => saved,
      setItemAsync: async (_key, token) => {
        if (token === "rotated-old") await oldWrite;
        saved = token;
      },
      deleteItemAsync: async () => { saved = null; },
    });

    const rotation = store.setRefreshToken("rotated-old");
    const logout = store.clearRefreshToken();
    assert.equal(getCachedRefreshToken(), null);
    assert.equal(await store.getRefreshToken(), null);
    const login = store.setRefreshToken("new-account");
    finishOldWrite();

    await Promise.all([rotation, logout, login]);
    assert.equal(saved, "new-account");
    assert.equal(getCachedRefreshToken(), "new-account");
  });

  it("ignores an old disk read that finishes after logout cleared the token", async () => {
    let finishRead!: (token: string | null) => void;
    const pendingRead = new Promise<string | null>((resolve) => { finishRead = resolve; });
    const store = createSecureTokenStore({
      getItemAsync: () => pendingRead,
      setItemAsync: async () => {},
      deleteItemAsync: async () => {},
    });

    const read = store.getRefreshToken();
    await store.clearRefreshToken();
    finishRead("old-account");
    assert.equal(await read, null);
    assert.equal(getCachedRefreshToken(), null);
  });
});
