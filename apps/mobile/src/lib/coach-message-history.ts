import { infiniteQueryOptions } from "@tanstack/react-query";
import { nextCoachMessagePage } from "./coach-chat-state.js";
import { listCoachMessages } from "./coach-api.js";

export function coachMessageHistory(conversationId: string | null) {
  return infiniteQueryOptions({
    queryKey: ["coach", "messages", conversationId],
    queryFn: ({ pageParam }) => listCoachMessages(conversationId!, 40, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextCoachMessagePage,
    enabled: Boolean(conversationId),
  });
}
