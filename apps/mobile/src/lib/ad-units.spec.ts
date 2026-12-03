import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveAdUnitId } from "./ad-units.ts";

const testIds = { banner: "test-banner", rewarded: "test-rewarded" };
const units = { rewarded_android: "ca-app-pub-1/2", article_end_ios: "ca-app-pub-1/3" };

describe("resolveAdUnitId", () => {
  it("uses the configured unit in production", () => {
    assert.equal(resolveAdUnitId("rewarded", "android", "production", units, testIds), "ca-app-pub-1/2");
    assert.equal(resolveAdUnitId("article_end", "ios", "production", units, testIds), "ca-app-pub-1/3");
  });
  it("returns null in production when the unit is missing", () => {
    assert.equal(resolveAdUnitId("rewarded", "ios", "production", units, testIds), null);
    assert.equal(resolveAdUnitId("question_end", "android", "production", {}, testIds), null);
  });
  it("uses test ids by kind outside production", () => {
    assert.equal(resolveAdUnitId("rewarded", "android", "development", units, testIds), "test-rewarded");
    assert.equal(resolveAdUnitId("article_end", "ios", "staging", units, testIds), "test-banner");
    assert.equal(resolveAdUnitId("community_overview", "ios", "development", {}, testIds), "test-banner");
  });
});
