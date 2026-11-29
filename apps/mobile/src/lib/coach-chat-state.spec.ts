import assert from "node:assert/strict";
import { it } from "node:test";
import { afterConversationDelete, communityPlanTarget, ghostNarrationRequest, memoryEditValid, openCoachChat } from "./coach-chat-state.ts";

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
  assert.equal(communityPlanTarget({ origin }, "c1"), "c1");
  assert.equal(communityPlanTarget({ origin: null }, "c1"), null);
  assert.equal(communityPlanTarget(undefined, "c1"), null);
  assert.equal(communityPlanTarget({ origin }, null), null);
});
