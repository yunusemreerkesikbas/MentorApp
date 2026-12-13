import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ZoneView } from "@mentor/types";
import {
  checkForumPhoto,
  deriveQuestionStatus,
  dropCurrentYear,
  formatBytes,
  hasDraft,
  formatLeagueResetParts,
  forumReportRestorePath,
  groupZonesByMembership,
  nextLeagueReset,
  postTalk,
  reactionTotal,
  roomAccess,
  zoneOfThread,
} from "./community-view.ts";

function makeZone(id: string, myStatus: ZoneView["myStatus"]): ZoneView {
  return {
    id,
    type: "CHAT",
    title: `Oda ${id}`,
    slug: `oda-${id}`,
    description: null,
    visibility: "PUBLIC",
    joinPolicy: "OPEN",
    examType: "KPSS",
    isArchived: false,
    memberCount: 3,
    threadCount: 2,
    myStatus,
    myRole: myStatus === "ACTIVE" ? "MEMBER" : null,
    canModerate: false,
    createdAt: "2026-11-01T10:00:00.000Z",
  };
}

describe("community-view helpers", () => {
  it("finds a saved post's room, and reads a question by its title when the room is not listed", () => {
    const zones = [makeZone("1", "ACTIVE"), { ...makeZone("2", null), type: "QA" as const }];
    const known = zoneOfThread({ zoneId: "2", title: null }, zones);
    assert.deepEqual([known.title, known.type], ["Oda 2", "QA"]);
    assert.deepEqual(zoneOfThread({ zoneId: "9", title: "Türev nasıl çalışılır?" }, zones), { id: "9", title: "", slug: "", type: "QA" });
    assert.equal(zoneOfThread({ zoneId: "9", title: null }, zones).type, "CHAT");
  });

  it("restores threads and replies through their matching endpoints", () => {
    assert.equal(forumReportRestorePath({ targetType: "THREAD", targetId: "room/one" }), "/v1/forum/threads/room%2Fone/restore");
    assert.equal(forumReportRestorePath({ targetType: "POST", targetId: "reply" }), "/v1/forum/answers/reply/restore");
  });

  it("computes Istanbul league reset boundaries across windows", () => {
    // 2026-11-21 19:00 UTC == 2026-11-21 22:00 Istanbul (Saturday)
    const now = new Date("2026-11-21T19:00:00.000Z");

    assert.equal(nextLeagueReset("all_time", now), null);
    assert.equal(formatLeagueResetParts("all_time", now), null);

    // Next Istanbul midnight: 2026-11-22 00:00+03:00 == 2026-11-21T21:00:00.000Z (2 hours away)
    assert.equal(nextLeagueReset("today", now)?.toISOString(), "2026-11-21T21:00:00.000Z");
    assert.deepEqual(formatLeagueResetParts("today", now), { days: 0, hours: 2, minutes: 0 });

    // Next Monday Istanbul 00:00: 2026-11-23 00:00+03:00 == 2026-11-22T21:00:00.000Z (1d 2h away)
    assert.equal(nextLeagueReset("weekly", now)?.toISOString(), "2026-11-22T21:00:00.000Z");
    assert.deepEqual(formatLeagueResetParts("weekly", now), { days: 1, hours: 2, minutes: 0 });
  });

  it("derives QA question status prioritizing accepted answers", () => {
    assert.deepEqual(deriveQuestionStatus({ commentCount: 0, acceptedPostId: null }), {
      kind: "waiting",
    });
    assert.deepEqual(deriveQuestionStatus({ commentCount: 3, acceptedPostId: null }), {
      kind: "answers",
      answers: 3,
    });
    assert.deepEqual(deriveQuestionStatus({ commentCount: 2, acceptedPostId: "post-1" }), {
      kind: "solved",
      answers: 2,
    });
  });

  it("groups zones into active memberships and other discoverable zones", () => {
    const grouped = groupZonesByMembership([
      makeZone("1", "ACTIVE"),
      makeZone("2", null),
      makeZone("3", "PENDING"),
      makeZone("4", "ACTIVE"),
    ]);
    assert.deepEqual(
      grouped.mine.map((z) => z.id),
      ["1", "4"],
    );
    assert.deepEqual(
      grouped.others.map((z) => z.id),
      ["2", "3"],
    );
  });

  it("checks a picked forum photo against count, type and size", () => {
    assert.equal(checkForumPhoto("image/jpeg", 1000, 0), null);
    assert.equal(checkForumPhoto("image/jpeg", 1000, 4), "too_many");
    assert.equal(checkForumPhoto("image/heic", 1000, 0), "unsupported");
    assert.equal(checkForumPhoto("image/png", 5 * 1024 * 1024 + 1, 0), "too_large");
    assert.equal(formatBytes(2_500_000), "2.4 MB");
    assert.equal(formatBytes(2048), "2 KB");
  });

  it("decides what a visitor can do in a room", () => {
    const z = { myStatus: null, joinPolicy: "OPEN", type: "CHAT", myRole: null } as const;
    assert.deepEqual(roomAccess(z), { bar: "join", canPost: false, canLeave: false });
    assert.deepEqual(roomAccess({ ...z, joinPolicy: "REQUEST" }), { bar: "request", canPost: false, canLeave: false });
    assert.deepEqual(roomAccess({ ...z, joinPolicy: "REQUEST", myStatus: "PENDING" }), { bar: "pending", canPost: false, canLeave: false });
    assert.deepEqual(roomAccess({ ...z, myStatus: "ACTIVE", myRole: "MEMBER" }), { bar: "none", canPost: true, canLeave: true });
    assert.deepEqual(roomAccess({ ...z, myStatus: "ACTIVE", myRole: "OWNER" }), { bar: "none", canPost: true, canLeave: false });
    assert.deepEqual(roomAccess({ ...z, type: "ANNOUNCEMENT", myStatus: "ACTIVE", myRole: "MEMBER" }), { bar: "none", canPost: false, canLeave: true });
  });

  it("asks before throwing away anything the student made", () => {
    const empty = { title: "", body: "", photoCount: 0, pollOptions: ["", ""] };
    assert.equal(hasDraft(empty), false);
    assert.equal(hasDraft({ ...empty, title: "  ", body: "\n ", pollOptions: [" ", ""] }), false);
    assert.equal(hasDraft({ ...empty, title: "a" }), true);
    assert.equal(hasDraft({ ...empty, body: "a" }), true);
    assert.equal(hasDraft({ ...empty, photoCount: 1 }), true);
    assert.equal(hasDraft({ ...empty, pollOptions: ["", "Sabah"] }), true);
  });

  it("leaves the year out of a date from this year", () => {
    const now = new Date("2026-12-12T10:00:00.000Z");
    assert.equal(dropCurrentYear("1 Aralık 2026", now), "1 Aralık");
    assert.equal(dropCurrentYear("December 1, 2026", now), "December 1");
    assert.equal(dropCurrentYear("1 Aralık 2025", now), "1 Aralık 2025");
    assert.equal(dropCurrentYear("Dün", now), "Dün");
  });

  it("adds up every reaction for the one number in a row", () => {
    assert.equal(reactionTotal({ "❤️": 3, "💪": 2 }), 5);
    assert.equal(reactionTotal({}), 0);
  });

  it("names the talk action by what the post still needs", () => {
    const qa = { id: "z", title: "Soru", slug: "soru", type: "QA" as const };
    assert.deepEqual(postTalk({ zone: qa, commentCount: 0, acceptedPostId: null }), { kind: "help" });
    assert.deepEqual(postTalk({ zone: qa, commentCount: 2, acceptedPostId: null }), { kind: "answers", count: 2 });
    assert.deepEqual(postTalk({ zone: qa, commentCount: 4, acceptedPostId: "p" }), { kind: "solved", count: 4 });
    assert.deepEqual(postTalk({ zone: { ...qa, type: "CHAT" }, commentCount: 0, acceptedPostId: null }), { kind: "comments", count: 0 });
  });
});
