import { infiniteQueryOptions } from "@tanstack/react-query";
import { nextCoachPage } from "./coach-chat-state.js";
import { listCoachConversations, listCoachMessages } from "./coach-api.js";

/** The chat screen and the history sheet read the same pages. */
export function coachConversationList() {
  return infiniteQueryOptions({
    queryKey: ["coach", "conversations"],
    queryFn: ({ pageParam }) => listCoachConversations(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextCoachPage,
  });
}

export function coachMessageHistory(conversationId: string | null) {
  return infiniteQueryOptions({
    queryKey: ["coach", "messages", conversationId],
    queryFn: ({ pageParam }) => listCoachMessages(conversationId!, 40, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextCoachPage,
    enabled: Boolean(conversationId),
  });
}
