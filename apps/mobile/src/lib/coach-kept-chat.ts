import type { QueryClient } from "@tanstack/react-query";
import { openCoachChat, type CoachChatRoute } from "./coach-chat-state.ts";

export type CoachChatState = ReturnType<typeof openCoachChat>;

const KEY = ["coach", "kept-chat"];

/**
 * The tab shell draws only the open tab, so the chat and its typed message end when a quest leads to
 * another one. Kept in the query cache, because signing out clears that.
 */
export function keepCoachChat(client: QueryClient, chat: CoachChatState): void {
  client.setQueryDefaults(KEY, { gcTime: Infinity });
  client.setQueryData(KEY, chat);
}

/** The kept chat, unless the student comes with a new question. */
export function startCoachChat(client: QueryClient, entry: CoachChatRoute): CoachChatState {
  const fresh = openCoachChat(entry);
  return fresh.conversationId === null ? fresh : client.getQueryData<CoachChatState>(KEY) ?? fresh;
}

export function dropKeptCoachChat(client: QueryClient): void {
  client.removeQueries({ queryKey: KEY, exact: true });
}
