import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bannerParams, resolveAdUnitId } from "./ad-units.ts";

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

describe("bannerParams", () => {
  it("needs the article slug", () => {
    assert.equal(bannerParams({ placement: "knowledge.article.end" }), null);
    assert.deepEqual(bannerParams({ placement: "knowledge.article.end", contentSlug: "a" }), { contentSlug: "a" });
  });
  it("needs question id and revision together", () => {
    assert.equal(bannerParams({ placement: "community.question.end", questionId: "q" }), null);
    assert.deepEqual(bannerParams({ placement: "community.question.end", questionId: "q", contentRevision: "r" }), {
      questionId: "q",
      contentRevision: "r",
    });
  });
  it("needs thread id and revision for announcements", () => {
    assert.equal(bannerParams({ placement: "community.announcement.end", threadId: "t" }), null);
    assert.deepEqual(bannerParams({ placement: "community.announcement.end", threadId: "t", contentRevision: "r" }), {
      threadId: "t",
      contentRevision: "r",
    });
  });
  it("needs the hub revision for the overview", () => {
    assert.equal(bannerParams({ placement: "community.overview" }), null);
    assert.deepEqual(bannerParams({ placement: "community.overview", contentRevision: "r" }), { contentRevision: "r" });
  });
  it("sends the blog list context and is never null", () => {
    assert.deepEqual(bannerParams({ placement: "knowledge.index", family: "YKS", page: 2, category: "TIPS" }), {
      family: "YKS",
      page: "2",
      category: "TIPS",
    });
    assert.deepEqual(bannerParams({ placement: "knowledge.index" }), {});
  });
});
