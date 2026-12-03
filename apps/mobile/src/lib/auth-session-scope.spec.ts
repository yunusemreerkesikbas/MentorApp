import assert from "node:assert/strict";
import { it } from "node:test";
import type { AuthSession } from "@mentor/types";
import { createAuthSessionScope } from "./auth-session-scope.ts";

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
