import assert from "node:assert/strict";
import { it } from "node:test";
import type { CoachConversationMessagesDto } from "@mentor/types";
import { afterConversationDelete, communityPlanTarget, ghostNarrationRequest, memoryEditValid, mergeCoachPages, nextCoachPage, openCoachChat, restoreDraft, settleAfterReply } from "./coach-chat-state.ts";

function messagePage(page: number, total: number, ids: string[]): CoachConversationMessagesDto {
  return {
    page, pageSize: 2, total, origin: null, communitySource: null,
    items: ids.map((id) => ({ id, role: "USER", content: id, sources: [], feedback: null, createdAt: "" })),
  };
}

it("stops fetching history after the final page, including an exact page boundary", () => {
  assert.equal(nextCoachPage(messagePage(1, 3, ["m3", "m2"])), 2);
  assert.equal(nextCoachPage(messagePage(2, 3, ["m1"])), undefined);
  assert.equal(nextCoachPage(messagePage(1, 2, ["m2", "m1"])), undefined);
});

it("keeps the first copy of overlapping messages in newest-first order", () => {
  const recent = messagePage(1, 4, ["m3", "m2"]);
  const older = messagePage(2, 4, ["m2", "m1"]);
  older.items[0]!.content = "stale";
  assert.deepEqual(
    mergeCoachPages([recent, older]).map(({ id, content }) => [id, content]),
    [["m3", "m3"], ["m2", "m2"], ["m1", "m1"]],
  );
});

it("lists a chat that slid onto the next page once", () => {
  const pages = [["c3", "c2"], ["c2", "c1"]].map((ids) => ({ items: ids.map((id) => ({ id })) }));
  assert.deepEqual(mergeCoachPages(pages).map(({ id }) => id), ["c3", "c2", "c1"]);
  assert.equal(nextCoachPage({ page: 1, pageSize: 20, total: 21 }), 2);
  assert.equal(nextCoachPage({ page: 1, pageSize: 20, total: 20 }), undefined);
});

it("opens each linked deneme as its own draft with that deneme's context", () => {
  assert.deepEqual(openCoachChat({ seed: "Birinci deneme", contextMockExamId: "first" }), {
    draft: "Birinci deneme", conversationId: null, context: { contextMockExamId: "first" },
  });
  assert.deepEqual(openCoachChat({ seed: "İkinci deneme", contextMockExamId: "second" }), {
    draft: "İkinci deneme", conversationId: null, context: { contextMockExamId: "second" },
  });
});

it("clears the draft and context for new chats, selected threads, and successful replies", () => {
  assert.equal(openCoachChat().conversationId, undefined);
  assert.deepEqual(openCoachChat({}, null), { draft: "", conversationId: null, context: {} });
  assert.deepEqual(openCoachChat({}, "thread"), { draft: "", conversationId: "thread", context: {} });
});

it("keeps only supported context fields from the route", () => {
  const route = { contextArticleSlug: "exam-guide", conversationId: "untrusted", message: "untrusted" };
  assert.deepEqual(openCoachChat(route), {
    draft: "", conversationId: null, context: { contextArticleSlug: "exam-guide" },
  });
});

it("asks Puhu for the ghost narration once per new attempt, only when entitled", () => {
  const base = { allowed: true, examId: "e1", latestId: "m2", cached: null, requestedId: null };
  assert.equal(ghostNarrationRequest(base), true);
  assert.equal(ghostNarrationRequest({ ...base, allowed: false }), false);
  assert.equal(ghostNarrationRequest({ ...base, examId: null }), false);
  assert.equal(ghostNarrationRequest({ ...base, latestId: null }), false);
  assert.equal(ghostNarrationRequest({ ...base, cached: "Hazır" }), false);
  assert.equal(ghostNarrationRequest({ ...base, requestedId: "m2" }), false);
  assert.equal(ghostNarrationRequest({ ...base, requestedId: "m1" }), true);
});

it("starts a fresh thread only when the deleted conversation is the one on screen", () => {
  assert.equal(afterConversationDelete("c1", "c1"), "reset");
  assert.equal(afterConversationDelete("c1", "c2"), "keep");
  assert.equal(afterConversationDelete("c1", null), "keep");
});

it("accepts a memory edit only within the web's options and the 1-80 character rule", () => {
  assert.equal(memoryEditValid("STUDY_TIME", "EVENING"), true);
  assert.equal(memoryEditValid("STUDY_TIME", "NOON"), false);
  assert.equal(memoryEditValid("PRIORITY_SUBJECT", "Matematik"), true);
  assert.equal(memoryEditValid("PRIORITY_SUBJECT", " "), false);
  assert.equal(memoryEditValid("PRIORITY_SUBJECT", "a".repeat(81)), false);
});

it("opens a community question as a fresh thread carrying its context", () => {
  const chat = openCoachChat({ contextCommunityThreadId: "t1" });
  assert.equal(chat.conversationId, null);
  assert.equal(chat.context.contextCommunityThreadId, "t1");
});

it("sends a community conversation's plan task to the conversation endpoint", () => {
  const origin = { type: "COMMUNITY_THREAD" as const, refId: "t1", meta: { intent: "ASK" as never, tagSlug: "matematik" } };
  const source = (type: string) => ({ zone: { type } }) as never;
  assert.equal(communityPlanTarget({ origin, communitySource: source("CHAT") }, "c1"), "c1");
  assert.equal(communityPlanTarget({ origin, communitySource: source("QA") }, "c1"), "c1");
  assert.equal(communityPlanTarget({ origin: null, communitySource: null }, "c1"), null);
  assert.equal(communityPlanTarget(undefined, "c1"), null);
  assert.equal(communityPlanTarget({ origin, communitySource: source("CHAT") }, null), null);
});

it("adds a plain plan task once the community source is gone or is not a chat or QA zone (web)", () => {
  const origin = { type: "COMMUNITY_THREAD" as const, refId: "t1", meta: { intent: "ASK" as never, tagSlug: "matematik" } };
  assert.equal(communityPlanTarget({ origin, communitySource: null }, "c1"), null);
  assert.equal(communityPlanTarget({ origin, communitySource: { zone: { type: "STUDY_GROUP" } } as never }, "c1"), null);
});

it("treats a failed refresh after a delivered reply as settled, and still runs the later steps", async () => {
  const ran: string[] = [];
  await settleAfterReply(
    () => { ran.push("fetch"); return Promise.reject(new Error("offline")); },
    async () => { ran.push("refresh"); },
  );
  assert.deepEqual(ran, ["fetch", "refresh"]);
});

it("puts a failed message back in the composer, unless the student has typed something new (web)", () => {
  assert.equal(restoreDraft("", "Bu hafta neye odaklanayım?"), "Bu hafta neye odaklanayım?");
  assert.equal(restoreDraft("  ", "Bu hafta neye odaklanayım?"), "Bu hafta neye odaklanayım?");
  assert.equal(restoreDraft("Yeni soru", "Bu hafta neye odaklanayım?"), "Yeni soru");
});
