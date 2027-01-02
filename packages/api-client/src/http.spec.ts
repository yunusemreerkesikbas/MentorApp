import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiClientError, configureApiClient, http } from "../dist/http.js";

let token: string | null;
let sent: (string | null)[];
let replies: Response[];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const expired = () => json(401, { code: "AUTH_TOKEN_EXPIRED", message: "expired" });

beforeEach(() => {
  token = "old";
  sent = [];
  replies = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push(new Headers(init.headers).get("authorization"));
    return replies.shift()!;
  }) as typeof fetch;
});

function configure(refreshAccessToken?: () => Promise<boolean>) {
  configureApiClient({ baseUrl: "", getAccessToken: () => token, refreshAccessToken });
}

describe("http on an expired access token", () => {
  it("refreshes once and retries with the new token", async () => {
    let refreshes = 0;
    configureApiClient({
      baseUrl: "",
      getAccessToken: () => token,
      getSessionVersion: () => 0,
      refreshAccessToken: async () => {
        refreshes += 1;
        token = "new";
        return true;
      },
    });
    replies = [expired(), json(200, { ok: true })];
    assert.deepEqual(await http("/v1/x"), { ok: true });
    assert.equal(refreshes, 1);
    assert.deepEqual(sent, ["Bearer old", "Bearer new"]);
  });

  it("retries without a refresh when the token already changed meanwhile", async () => {
    let refreshes = 0;
    configure(async () => {
      refreshes += 1;
      return true;
    });
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      sent.push(new Headers(init.headers).get("authorization"));
      if (sent.length === 1) {
        token = "new"; // another request's refresh landed while this one was in flight
        return expired();
      }
      return json(200, { ok: true });
    }) as typeof fetch;
    assert.deepEqual(await http("/v1/x"), { ok: true });
    assert.equal(refreshes, 0);
    assert.deepEqual(sent, ["Bearer old", "Bearer new"]);
  });

  it("gives the 401 back when the refresh fails", async () => {
    configure(async () => false);
    replies = [expired()];
    await assert.rejects(http("/v1/x"), (e: unknown) => e instanceof ApiClientError && e.status === 401);
    assert.equal(sent.length, 1);
  });

  it("never retries an expired request with credentials from a different account", async () => {
    let version = 0;
    configureApiClient({
      baseUrl: "",
      getAccessToken: () => token,
      getSessionVersion: () => version,
      refreshAccessToken: async () => assert.fail("must not refresh the new account"),
    });
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      sent.push(new Headers(init.headers).get("authorization"));
      token = "other-account";
      version += 1;
      return expired();
    }) as typeof fetch;

    await assert.rejects(http("/v1/example", { method: "POST" }), ApiClientError);
    assert.deepEqual(sent, ["Bearer old"]);
  });

  it("never retries if the account changes while waiting on refresh", async () => {
    let version = 0;
    configureApiClient({
      baseUrl: "",
      getAccessToken: () => token,
      getSessionVersion: () => version,
      refreshAccessToken: async () => {
        version += 1;
        token = "other-account";
        return true;
      },
    });
    replies = [expired()];

    await assert.rejects(http("/v1/example", { method: "POST" }), ApiClientError);
    assert.deepEqual(sent, ["Bearer old"]);
  });

  it("leaves other 401s and clients without a refresh hook alone", async () => {
    let refreshes = 0;
    configure(async () => {
      refreshes += 1;
      return true;
    });
    replies = [json(401, { code: "UNAUTHORIZED", message: "no" })];
    await assert.rejects(http("/v1/x"));
    configure();
    replies = [expired()];
    await assert.rejects(http("/v1/x"));
    assert.equal(refreshes, 0);
    assert.equal(sent.length, 2);
  });

  it("checks a revoked mobile session without replaying the failed operation", async () => {
    let refreshes = 0;
    configureApiClient({
      baseUrl: "", clientPlatform: "mobile", getAccessToken: () => token,
      refreshAccessToken: async () => { refreshes += 1; token = null; return false; },
    });
    replies = [json(401, { code: "UNAUTHORIZED", message: "no" })];
    await assert.rejects(http("/v1/notifications/read-all", { method: "PATCH" }));
    assert.equal(refreshes, 1);
    assert.deepEqual(sent, ["Bearer old"]);
  });

  it("does not attempt another refresh when mobile auth itself rejects a session", async () => {
    let refreshes = 0;
    configureApiClient({
      baseUrl: "", clientPlatform: "mobile", getAccessToken: () => token,
      refreshAccessToken: async () => { refreshes += 1; return false; },
    });
    replies = [json(401, { code: "UNAUTHORIZED", message: "no" })];
    await assert.rejects(http("/v1/auth/refresh", { method: "POST" }));
    assert.equal(refreshes, 0);
  });
});

describe("mobile App Check", () => {
  it("requests a fresh proof for each protected POST, including a retry", async () => {
    let count = 0;
    const proofs: (string | null)[] = [];
    globalThis.fetch = async (_url, init) => {
      proofs.push(new Headers(init?.headers).get("x-firebase-appcheck"));
      return proofs.length === 1 ? expired() : json(200, {});
    };
    configureApiClient({
      baseUrl: "", clientPlatform: "mobile", getAccessToken: () => token,
      refreshAccessToken: async () => true, getAppCheckToken: async () => String(++count),
    });
    await http("/v1/users/me/phone/verifications", { method: "POST" });
    for (const route of ["login", "signup", "forgot-password", "waitlist"]) {
      await http("/v1/auth/" + route, { method: "POST" });
    }
    await http("/v1/auth/login");
    await http("/v1/auth/refresh", { method: "POST" });
    assert.deepEqual(proofs, ["1", "2", "3", "4", "5", "6", null, null]);
  });

  it("still sends the request when the phone has no proof, so the API decides", async () => {
    let proof: string | null | undefined;
    globalThis.fetch = async (_url, init) => {
      proof = new Headers(init?.headers).get("x-firebase-appcheck");
      return json(200, {});
    };
    configureApiClient({ baseUrl: "", clientPlatform: "mobile", getAppCheckToken: async () => null });
    await http("/v1/auth/login", { method: "POST" });
    assert.equal(proof, null);
  });
});
