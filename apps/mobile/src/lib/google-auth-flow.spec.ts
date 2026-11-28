import assert from "node:assert/strict";
import test from "node:test";
import { googleAuthBrowserUrl } from "./google-auth-flow.ts";

test("opens only the current attempt on the configured API", () => {
  const origin = "https://api.example.com";
  const path = "/v1/auth/google/mobile/browser?id=attempt";
  assert.equal(googleAuthBrowserUrl(origin + path, origin, "attempt"), origin + path);
  assert.throws(() => googleAuthBrowserUrl("https://example.com" + path, origin, "attempt"));
  assert.throws(() => googleAuthBrowserUrl(origin + path, origin, "other"));
  assert.throws(() => googleAuthBrowserUrl(origin + "/wrong?id=attempt", origin, "attempt"));
});
