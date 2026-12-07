import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crashReportingOptions, crashReportingUser } from "./crash-reporting-options.ts";

const DSN = "https://key@o1.ingest.sentry.io/2";

describe("crashReportingOptions", () => {
  it("stays off without a DSN and in development bundles", () => {
    assert.equal(crashReportingOptions(undefined, "production", false), null);
    assert.equal(crashReportingOptions("  ", "production", false), null);
    assert.equal(crashReportingOptions(DSN, "production", true), null);
  });

  it("reports errors only, tagged with the app env, without default PII", () => {
    const options = crashReportingOptions(DSN, "staging", false);
    assert.deepEqual(options, { dsn: DSN, environment: "staging", sendDefaultPii: false });
    assert.equal("tracesSampleRate" in (options ?? {}), false);
  });
});

describe("crashReportingUser", () => {
  it("sends the account id and nothing else", () => {
    const user = { id: "u-1", email: "a@b.c", displayName: "Ada", role: "STUDENT" };
    assert.deepEqual(crashReportingUser(user), { id: "u-1" });
    assert.equal(crashReportingUser(null), null);
  });
});
