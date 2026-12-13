import assert from "node:assert/strict";
import { it } from "node:test";
import type { AuthSession } from "@mentor/types";
import { createAuthSessionScope, createTokenRotation } from "./auth-session-scope.ts";
import { createSecureTokenStore } from "./secure-token.ts";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

it("discards an old successful refresh and keeps deduplicating the new session's refresh", async () => {
  const scope = createAuthSessionScope();
  const old = deferred<AuthSession | null>();
  let oldVersion: number | undefined;
  const stale = scope.refresh((version) => {
    oldVersion = version;
    return old.promise;
  });
  assert.equal(oldVersion, scope.getVersion());
  scope.invalidate();

  const next = deferred<AuthSession | null>();
  const current = scope.refresh(() => next.promise);
  const result = { accessToken: "old" } as AuthSession;
  old.resolve(result);

  assert.equal(await stale, null);
  assert.notEqual(oldVersion, scope.getVersion());
  assert.equal(scope.refresh(() => assert.fail("duplicate refresh")), current);
  const nextResult = { accessToken: "next" } as AuthSession;
  next.resolve(nextResult);
  assert.equal(await current, nextResult);
});

it("discards a rejected refresh once the account has signed out", async () => {
  const scope = createAuthSessionScope();
  const response = deferred<AuthSession | null>();
  const refresh = scope.refresh(() => response.promise);
  scope.invalidate();
  response.reject(new Error("Session was rejected"));
  assert.equal(await refresh, null);
});

function storeHolding(token: string | null) {
  let saved = token;
  return createSecureTokenStore({
    getItemAsync: async () => saved,
    setItemAsync: async (_key, value) => void (saved = value),
    deleteItemAsync: async () => void (saved = null),
  });
}

/** The API's rule: a token works once, and bringing it back ends the session. */
function rotatingServer(store: ReturnType<typeof storeHolding>) {
  const spent: (string | null)[] = [];
  const replies: ReturnType<typeof deferred<void>>[] = [];
  const request = async () => {
    const token = await store.getRefreshToken();
    const reused = spent.includes(token);
    spent.push(token);
    const reply = deferred<void>();
    replies.push(reply);
    await reply.promise;
    if (reused) throw new Error("UNAUTHORIZED");
    return { accessToken: `access-${token}`, refreshToken: `${token}+` } as AuthSession;
  };
  return { request, spent, replies };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

it("spends the stored token once when a rebuilt activity mounts a second provider mid-refresh", async () => {
  const store = storeHolding("t1");
  const server = rotatingServer(store);
  const rotate = createTokenRotation(store, server.request);
  const first = createAuthSessionScope();
  const second = createAuthSessionScope();

  const abandoned = first.refresh(rotate);
  await settle();
  first.invalidate(); // the first provider unmounts
  const restored = second.refresh(rotate);
  await settle();
  server.replies.forEach((reply) => reply.resolve());

  assert.equal(await abandoned, null);
  assert.equal((await restored)?.accessToken, "access-t1");
  assert.deepEqual(server.spent, ["t1"]);
  assert.equal(await store.getRefreshToken(), "t1+");
});

it("keeps the rotated token even when the provider that asked for it is gone", async () => {
  const store = storeHolding("t1");
  const server = rotatingServer(store);
  const rotate = createTokenRotation(store, server.request);
  const scope = createAuthSessionScope();

  const abandoned = scope.refresh(rotate);
  await settle();
  scope.invalidate();
  server.replies[0]!.resolve();
  assert.equal(await abandoned, null);

  const next = createAuthSessionScope().refresh(rotate);
  await settle();
  server.replies[1]!.resolve();
  assert.equal((await next)?.accessToken, "access-t1+");
});

it("does not bring a token back after sign-out, nor join the previous account's refresh", async () => {
  const store = storeHolding("old");
  const server = rotatingServer(store);
  const rotate = createTokenRotation(store, server.request);

  const stale = rotate();
  await settle();
  await store.clearRefreshToken();
  assert.equal(await rotate(), null);
  await store.setRefreshToken("new");
  const current = rotate();
  await settle();
  server.replies.forEach((reply) => reply.resolve());
  await stale;

  assert.equal((await current)?.accessToken, "access-new");
  assert.equal(await store.getRefreshToken(), "new+");
});

it("asks again after a refresh that failed", async () => {
  const store = storeHolding("t1");
  let calls = 0;
  const rotate = createTokenRotation(store, async () => {
    if (++calls === 1) throw new Error("offline");
    return { accessToken: "a", refreshToken: "t2" } as AuthSession;
  });
  await assert.rejects(rotate(), /offline/);
  assert.equal((await rotate())?.accessToken, "a");
});
