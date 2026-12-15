import assert from "node:assert/strict";
import test from "node:test";
import type { ForumSearchView } from "@mentor/types";
import {
  addCommunityRecentSearch,
  communityFeedQuery,
  communitySearchGroups,
  communityTagChoices,
  DEFAULT_FEED_FILTER,
  isDefaultFeed,
  normalizeCommunityRecentSearches,
  communityTabAt,
} from "./community-discovery.ts";

test("matches web feed rankings and preserves the tag and unanswered filters", () => {
  assert.deepEqual(communityFeedQuery("featured", "all", null), { scope: "relevant", sort: "trending" });
  assert.deepEqual(communityFeedQuery("recent", "posts", null), { scope: "relevant", sort: "recent", contentType: "posts" });
  assert.deepEqual(communityFeedQuery("top", "waiting", "planlama"), {
    scope: "relevant", sort: "top", tag: "planlama", contentType: "questions", unanswered: true,
  });
  assert.deepEqual(communityFeedQuery("following", "questions", null), {
    scope: "following", sort: "recent", contentType: "questions",
  });
});

test("composer orders selected and trending active tags, and suggests only unmatched names", () => {
  const tags = [
    { id: "1", name: "Net", slug: "net", isActive: true },
    { id: "2", name: "Planlama", slug: "planlama", isActive: true },
    { id: "3", name: "Deneme", slug: "deneme", isActive: true },
    { id: "4", name: "Gizli", slug: "gizli", isActive: false },
  ];
  assert.deepEqual(communityTagChoices(tags, ["2"], ["3", "4"], "").matches.map(({ id }) => id), ["2", "3", "1"]);
  assert.deepEqual(communityTagChoices(tags, [], [], " ##PLAN "), { matches: [tags[1]], suggestionName: null });
  assert.deepEqual(communityTagChoices(tags, [], [], "#Çalışma Rutini"), { matches: [], suggestionName: "Çalışma Rutini" });
  assert.deepEqual(communityTagChoices(tags, [], [], "#a"), { matches: [tags[1]], suggestionName: null });
});

test("recent searches are trimmed, deduplicated case-insensitively and limited to five", () => {
  const recent = normalizeCommunityRecentSearches([null, "  Plan ", "PLAN", " ", "net", "KPSS", "deneme", "soru", "fazla"]);
  assert.deepEqual(recent, ["Plan", "net", "KPSS", "deneme", "soru"]);
  assert.deepEqual(addCommunityRecentSearch(recent, "kpss"), ["kpss", "Plan", "net", "deneme", "soru"]);
  assert.deepEqual(normalizeCommunityRecentSearches({}), []);
});

test("search groups follow web order, exclude duplicate QA threads and respect the active filter", () => {
  const chat = { id: "chat", zoneType: "CHAT" } as ForumSearchView["threads"][number];
  const question = { id: "question", zoneType: "QA" } as ForumSearchView["questions"][number];
  const results: ForumSearchView = { zones: [], threads: [chat, question], questions: [question], tags: [], people: [] };
  assert.deepEqual(communitySearchGroups(results, "all"), [
    { id: "threads", items: [chat] }, { id: "questions", items: [question] },
  ]);
  assert.deepEqual(communitySearchGroups(results, "questions"), [{ id: "questions", items: [question] }]);
  assert.deepEqual(communitySearchGroups(results, "people"), []);
});

test("any changed feed choice makes the filter active", () => {
  assert.equal(isDefaultFeed(DEFAULT_FEED_FILTER), true);
  assert.equal(isDefaultFeed({ ...DEFAULT_FEED_FILTER, rank: "recent" }), false);
  assert.equal(isDefaultFeed({ ...DEFAULT_FEED_FILTER, content: "waiting" }), false);
  assert.equal(isDefaultFeed({ ...DEFAULT_FEED_FILTER, tag: "planlama" }), false);
});

test("swiping the community pager settles on the nearest tab, including overscroll and rotation", () => {
  assert.equal(communityTabAt(-25, 390), "feed");
  assert.equal(communityTabAt(189, 390), "feed");
  assert.equal(communityTabAt(389.8, 390), "tables");
  assert.equal(communityTabAt(1100, 390), "league");
  assert.equal(communityTabAt(844, 844), "tables");
});
