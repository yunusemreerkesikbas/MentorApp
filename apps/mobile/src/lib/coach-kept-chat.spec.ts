import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { openCoachChat } from "./coach-chat-state.ts";
import { dropKeptCoachChat, keepCoachChat, startCoachChat } from "./coach-kept-chat.ts";
import { clearSessionCache } from "./session-cache.ts";

const refused = { draft: "Bu hafta neye odaklanayım?", conversationId: "thread", context: {} };

it("opens the chat with the message a quest took the student away from", () => {
  const client = new QueryClient();
  keepCoachChat(client, refused);
  assert.deepEqual(startCoachChat(client, {}), refused);
  dropKeptCoachChat(client);
  assert.deepEqual(startCoachChat(client, {}), openCoachChat());
});

it("keeps the message however long the quest takes", () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 5 * 60_000 } } });
  keepCoachChat(client, refused);
  assert.equal(client.getQueryCache().getAll()[0]?.gcTime, Infinity);
});

it("lets a new question from another screen win over the kept message", () => {
  const client = new QueryClient();
  keepCoachChat(client, refused);
  assert.deepEqual(startCoachChat(client, { seed: "Denememi değerlendir" }), openCoachChat({ seed: "Denememi değerlendir" }));
});

it("never shows one account's message to the next", () => {
  const client = new QueryClient();
  keepCoachChat(client, refused);
  clearSessionCache(client);
  assert.deepEqual(startCoachChat(client, {}), openCoachChat());
});
