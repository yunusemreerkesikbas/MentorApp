import type { CoachConversationMessagesDto, CoachMessageDto } from "@mentor/types";

export function nextCoachMessagePage({ page, pageSize, total }: CoachConversationMessagesDto) {
  return page * pageSize < total ? page + 1 : undefined;
}

/** A new message on another device can shift a row onto the next offset-based page. */
export function mergeCoachMessagePages(pages: CoachConversationMessagesDto[]): CoachMessageDto[] {
  const messages = new Map<string, CoachMessageDto>();
  for (const { items } of pages) {
    for (const item of items) {
      if (!messages.has(item.id)) messages.set(item.id, item);
    }
  }
  return [...messages.values()];
}

export type CoachChatRoute = {
  seed?: string;
  contextMockExamId?: string;
  contextArticleSlug?: string;
  /** Route contract for the community thread screen: `/(app)/(tabs)/coach?contextCommunityThreadId=`. */
  contextCommunityThreadId?: string;
};

export function openCoachChat(
  { seed, contextMockExamId, contextArticleSlug, contextCommunityThreadId }: CoachChatRoute = {},
  conversationId?: string | null,
) {
  const draft = typeof seed === "string" ? seed : "";
  const context = {
    ...(typeof contextMockExamId === "string" && contextMockExamId && { contextMockExamId }),
    ...(typeof contextArticleSlug === "string" && contextArticleSlug && { contextArticleSlug }),
    ...(typeof contextCommunityThreadId === "string" && contextCommunityThreadId && { contextCommunityThreadId }),
  };
  const hasEntry = Boolean(draft || context.contextMockExamId || context.contextArticleSlug || context.contextCommunityThreadId);
  return {
    draft,
    // Undefined follows history on tab entry; null explicitly starts a fresh thread.
    conversationId: conversationId === undefined && hasEntry ? null : conversationId,
    context,
  };
}

/** Web `use-ghost-narration`: one request per new attempt, only when entitled and nothing is cached. */
export function ghostNarrationRequest(input: {
  allowed: boolean; examId: string | null; latestId: string | null; cached: string | null; requestedId: string | null;
}): boolean {
  return input.allowed && Boolean(input.examId) && Boolean(input.latestId) && !input.cached && input.requestedId !== input.latestId;
}

/** Deleting the thread on screen opens a fresh one; any other thread just leaves the list. */
export function afterConversationDelete(deletedId: string, openId: string | null): "reset" | "keep" {
  return deletedId === openId ? "reset" : "keep";
}

/** Web `coach-memory-dialog` choices; keys not listed here take free text. */
export const MEMORY_OPTIONS: Partial<Record<string, readonly string[]>> = {
  STUDY_TIME: ["MORNING", "AFTERNOON", "EVENING", "LATE_NIGHT"],
  RESPONSE_PREFERENCE: ["SHORT", "BALANCED", "DETAILED"],
  CHALLENGE_CATEGORY: ["FOCUS", "PROCRASTINATION", "ANXIETY", "CONSISTENCY", "PLANNING"],
};

/** `coachMemoryFactPatchSchema`: one of the key's options, or 1–80 trimmed characters. */
export function memoryEditValid(key: string, value: string): boolean {
  const options = MEMORY_OPTIONS[key];
  if (options) return options.includes(value);
  const length = value.trim().length;
  return length >= 1 && length <= 80;
}

/**
 * A thread born from a community question adds its suggested tasks through its own endpoint — only
 * while its chat or QA source is still readable (web `coach-transcript`); otherwise the server would
 * refuse every attempt, so the task goes to the plain plan endpoint.
 */
export function communityPlanTarget(
  messages: Pick<CoachConversationMessagesDto, "origin" | "communitySource"> | undefined,
  conversationId: string | null,
): string | null {
  const zone = messages?.communitySource?.zone.type;
  return conversationId && messages?.origin?.type === "COMMUNITY_THREAD" && (zone === "CHAT" || zone === "QA") ? conversationId : null;
}

/**
 * Once the stream has ended the reply is saved: a refresh that fails afterwards (flaky network)
 * must not read as a failed send, or a resend would post the message twice.
 */
export async function settleAfterReply(...steps: Array<() => Promise<unknown>>): Promise<void> {
  for (const step of steps) await step().catch(() => undefined);
}

/** Web: the composer clears on send; a failed send puts the text back unless something new was typed. */
export function restoreDraft(current: string, sent: string): string {
  return current.trim() ? current : sent;
}
