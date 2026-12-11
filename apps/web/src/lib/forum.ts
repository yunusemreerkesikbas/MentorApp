import type {
  AnswerView,
  BlockedUser,
  CommentDetail,
  CommentView,
  ForumActivityFeed,
  ForumFeed,
  ForumCoachBridgeView,
  ForumFeedScope,
  ForumFeedSort,
  ForumHubView,
  ForumSearchView,
  ForumTagView,
  ForumTagSuggestionView,
  ForumTrendsView,
  ForumTrendScope,
  ForumZoneFeedView,
  ForumReactionEmoji,
  ForumPollView,
  MentionSuggestion,
  ModerationTargetType,
  Paginated,
  QuestionDetail,
  ReportReason,
  ReportView,
  ReactionUsersPage,
  SavedFeed,
  ThreadDetail,
  ThreadFeed,
  ThreadView,
  ZoneMemberStatus,
  ZoneMemberView,
  ZoneView,
} from "@mentor/types";
import type { AttachmentInput, ForumPollInput } from "@mentor/validation";
import { ApiClientError, http } from "@mentor/api-client";

/**
 * Typed wrappers over the forum endpoints (mirrors lib/economy.ts / lib/coach.ts). Shapes are
 * asserted here in one place; regen api-client when OpenAPI updates. The whole surface is gated by
 * `forum.enabled` — a disabled feature answers 404 FORUM_DISABLED (see `isForumDisabled`).
 */

export async function listZones(): Promise<Paginated<ZoneView>> {
  return (await http<Paginated<ZoneView>>("/v1/forum/zones?pageSize=100")) as Paginated<ZoneView>;
}

export async function getZone(slug: string): Promise<ZoneView> {
  return (await http<ZoneView>(`/v1/forum/zones/${slug}`)) as ZoneView;
}

/** Self-scoped: leave the zone (ACTIVE) or withdraw a pending join request. Idempotent. */
export async function leaveZone(zoneId: string): Promise<void> {
  await http(`/v1/forum/zones/${zoneId}/leave`, { method: "POST" });
}

export async function joinZone(zoneId: string): Promise<{ status: ZoneMemberStatus }> {
  return (await http<{ status: ZoneMemberStatus }>(`/v1/forum/zones/${zoneId}/join`, {
    method: "POST",
  })) as { status: ZoneMemberStatus };
}

export type ThreadSort = "recent" | "popular";

export async function listThreads(
  zoneId: string,
  before?: string,
  sort: ThreadSort = "recent",
): Promise<ThreadFeed> {
  const qs = new URLSearchParams({ limit: "30" });
  if (before) qs.set("before", before);
  if (sort !== "recent") qs.set("sort", sort);
  return (await http<ThreadFeed>(`/v1/forum/zones/${zoneId}/threads?${qs.toString()}`)) as ThreadFeed;
}

export async function postThread(
  zoneId: string,
  body: string,
  title?: string,
  attachments?: AttachmentInput[],
  tagIds?: string[],
  poll?: ForumPollInput,
): Promise<ThreadView> {
  return (await http<ThreadView>(`/v1/forum/zones/${zoneId}/threads`, {
    method: "POST",
    body: JSON.stringify({
      body,
      ...(title ? { title } : {}),
      ...(attachments?.length ? { attachments } : {}),
      ...(tagIds?.length ? { tagIds } : {}),
      ...(poll ? { poll } : {}),
    }),
  })) as ThreadView;
}

export async function votePoll(pollId: string, optionId: string): Promise<ForumPollView> {
  return (await http<ForumPollView>(`/v1/forum/polls/${pollId}/votes`, {
    method: "POST",
    body: JSON.stringify({ optionId }),
  })) as ForumPollView;
}

export async function getForumHub(): Promise<ForumHubView> {
  return (await http<ForumHubView>("/v1/forum/hub")) as ForumHubView;
}

export async function blockForumUser(userId: string): Promise<void> {
  await http(`/v1/forum/blocks/${encodeURIComponent(userId)}`, { method: "PUT" });
}

export async function unblockForumUser(userId: string): Promise<void> {
  await http(`/v1/forum/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export async function listBlockedForumUsers(): Promise<BlockedUser[]> {
  return (await http<BlockedUser[]>("/v1/forum/blocks")) as BlockedUser[];
}

export async function getForumTrends(
  scope: ForumTrendScope = "relevant",
  limit = 20,
): Promise<ForumTrendsView> {
  const qs = new URLSearchParams({ scope, limit: String(limit) });
  return (await http<ForumTrendsView>(`/v1/forum/trends?${qs.toString()}`)) as ForumTrendsView;
}

export async function getForumFeed(input: {
  scope: ForumFeedScope;
  sort: ForumFeedSort;
  tag?: string;
  zoneType?: string;
  contentType?: "posts" | "questions";
  /** Only other people's QA questions with no answer yet ("Cevap bekleyenler"). */
  unanswered?: boolean;
  cursor?: string;
  limit?: number;
}): Promise<ForumFeed> {
  const qs = new URLSearchParams({
    scope: input.scope,
    sort: input.sort,
    limit: String(input.limit ?? 20),
  });
  if (input.tag) qs.set("tag", input.tag);
  if (input.zoneType) qs.set("zoneType", input.zoneType);
  if (input.contentType) qs.set("contentType", input.contentType);
  if (input.unanswered) qs.set("unanswered", "true");
  if (input.cursor) qs.set("cursor", input.cursor);
  return (await http<ForumFeed>(`/v1/forum/feed?${qs.toString()}`)) as ForumFeed;
}

export async function searchForum(q: string): Promise<ForumSearchView> {
  const qs = new URLSearchParams({ q });
  return (await http<ForumSearchView>(`/v1/forum/search?${qs.toString()}`)) as ForumSearchView;
}

export async function listForumTags(): Promise<ForumTagView[]> {
  return (await http<ForumTagView[]>("/v1/forum/tags")) as ForumTagView[];
}

export async function getZoneFeed(
  slug: string,
  sort: ThreadSort = "recent",
  before?: string,
): Promise<ForumZoneFeedView> {
  const qs = new URLSearchParams({ sort, limit: "30" });
  if (before) qs.set("before", before);
  return (await http<ForumZoneFeedView>(
    `/v1/forum/zones/${encodeURIComponent(slug)}/feed?${qs.toString()}`,
  )) as ForumZoneFeedView;
}

export async function setHelpfulVote(
  targetType: ModerationTargetType,
  targetId: string,
  selected: boolean,
): Promise<void> {
  const segment = targetType === "THREAD" ? "threads" : "posts";
  await http(`/v1/forum/${segment}/${targetId}/helpful-vote`, {
    method: selected ? "PUT" : "DELETE",
  });
}

export async function updateForumThread(
  threadId: string,
  patch: { body?: string; title?: string | null; tagIds?: string[] },
): Promise<void> {
  await http(`/v1/forum/threads/${threadId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function updateForumPost(postId: string, body: string): Promise<void> {
  await http(`/v1/forum/posts/${postId}`, {
    method: "PATCH",
    body: JSON.stringify({ body }),
  });
}

export async function reactThread(threadId: string, emoji: string): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/reactions`, {
    method: "PUT",
    body: JSON.stringify({ emoji }),
  });
}

export async function unreactThread(threadId: string, emoji: string): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/reactions`, {
    method: "DELETE",
    body: JSON.stringify({ emoji }),
  });
}

export async function getQuestion(threadId: string): Promise<QuestionDetail> {
  return (await http<QuestionDetail>(`/v1/forum/threads/${threadId}`)) as QuestionDetail;
}

/** CHAT/ANNOUNCEMENT thread + its comments (oldest-first). */
export async function getThreadDetail(threadId: string): Promise<ThreadDetail> {
  return (await http<ThreadDetail>(`/v1/forum/threads/${threadId}/detail`)) as ThreadDetail;
}

export async function getForumCoachBridge(threadId: string): Promise<ForumCoachBridgeView> {
  return (await http<ForumCoachBridgeView>(
    `/v1/forum/threads/${threadId}/coach-bridge`,
  )) as ForumCoachBridgeView;
}

/** Post a top-level comment on a CHAT/ANNOUNCEMENT thread. */
export async function postComment(
  threadId: string,
  body: string,
  attachments?: AttachmentInput[],
): Promise<CommentView> {
  return (await http<CommentView>(`/v1/forum/threads/${threadId}/comments`, {
    method: "POST",
    body: JSON.stringify({ body, ...(attachments?.length ? { attachments } : {}) }),
  })) as CommentView;
}

/** A focused comment + its direct replies (recursive navigation). */
export async function getCommentDetail(postId: string): Promise<CommentDetail> {
  return (await http<CommentDetail>(`/v1/forum/posts/${postId}`)) as CommentDetail;
}

/** Reply to a comment (nested). */
export async function postReply(
  postId: string,
  body: string,
  attachments?: AttachmentInput[],
): Promise<CommentView> {
  return (await http<CommentView>(`/v1/forum/posts/${postId}/replies`, {
    method: "POST",
    body: JSON.stringify({ body, ...(attachments?.length ? { attachments } : {}) }),
  })) as CommentView;
}

export async function reactPost(postId: string, emoji: string): Promise<void> {
  await http(`/v1/forum/posts/${postId}/reactions`, {
    method: "PUT",
    body: JSON.stringify({ emoji }),
  });
}

export async function unreactPost(postId: string, emoji: string): Promise<void> {
  await http(`/v1/forum/posts/${postId}/reactions`, {
    method: "DELETE",
    body: JSON.stringify({ emoji }),
  });
}

export async function listReactionUsers(
  targetType: "THREAD" | "POST",
  targetId: string,
  input: { page?: number; pageSize?: number; emoji?: ForumReactionEmoji } = {},
): Promise<ReactionUsersPage> {
  const segment = targetType === "THREAD" ? "threads" : "posts";
  const query = new URLSearchParams({
    page: String(input.page ?? 1),
    pageSize: String(input.pageSize ?? 20),
  });
  if (input.emoji) query.set("emoji", input.emoji);
  return (await http<ReactionUsersPage>(
    `/v1/forum/${segment}/${targetId}/reactions?${query.toString()}`,
  )) as ReactionUsersPage;
}

export async function postAnswer(
  threadId: string,
  body: string,
  attachments?: AttachmentInput[],
): Promise<AnswerView> {
  return (await http<AnswerView>(`/v1/forum/threads/${threadId}/answers`, {
    method: "POST",
    body: JSON.stringify({ body, ...(attachments?.length ? { attachments } : {}) }),
  })) as AnswerView;
}

export async function acceptAnswer(threadId: string, postId: string): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/accept/${postId}`, { method: "POST" });
}

/** Toggle a bookmark on a thread (chat post / QA question) or post (comment / QA answer). */
export async function bookmarkThread(threadId: string, adding: boolean): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/bookmark`, { method: adding ? "PUT" : "DELETE" });
}

export async function bookmarkPost(postId: string, adding: boolean): Promise<void> {
  await http(`/v1/forum/posts/${postId}/bookmark`, { method: adding ? "PUT" : "DELETE" });
}

/** The viewer's saved feed (threads + posts interleaved, newest-saved first). */
export async function getBookmarks(before?: string): Promise<SavedFeed> {
  const qs = before ? `?before=${encodeURIComponent(before)}` : "";
  return (await http<SavedFeed>(`/v1/forum/bookmarks${qs}`)) as SavedFeed;
}

/** The viewer's cross-zone "Akış" feed — threads by the people they follow, newest first. */
export async function getFollowingFeed(before?: string): Promise<ThreadFeed> {
  const qs = before ? `?before=${encodeURIComponent(before)}` : "";
  return (await http<ThreadFeed>(`/v1/forum/feed/following${qs}`)) as ThreadFeed;
}

/** A user's activity feed (their threads + posts interleaved, newest first). */
export async function getUserActivity(
  username: string,
  before?: string,
): Promise<ForumActivityFeed> {
  const qs = before ? `?before=${encodeURIComponent(before)}` : "";
  return (await http<ForumActivityFeed>(
    `/v1/forum/users/${encodeURIComponent(username)}/activity${qs}`,
  )) as ForumActivityFeed;
}

export async function createReport(
  targetType: ModerationTargetType,
  targetId: string,
  reason: ReportReason,
  note?: string,
): Promise<void> {
  await http(`/v1/forum/reports`, {
    method: "POST",
    body: JSON.stringify({ targetType, targetId, reason, ...(note ? { note } : {}) }),
  });
}

/** @mention autocomplete — ACTIVE members of the zone matching a username prefix (APP-021). */
export async function searchZoneMembers(zoneId: string, q: string): Promise<MentionSuggestion[]> {
  const qs = new URLSearchParams({ q });
  return (await http<MentionSuggestion[]>(
    `/v1/forum/zones/${zoneId}/members/search?${qs.toString()}`,
  )) as MentionSuggestion[];
}

export async function searchQuestions(q: string): Promise<Paginated<ThreadView>> {
  const qs = new URLSearchParams({ q, pageSize: "30" });
  return (await http<Paginated<ThreadView>>(`/v1/forum/search?${qs.toString()}`)) as Paginated<ThreadView>;
}

export async function suggestForumTag(name: string): Promise<ForumTagSuggestionView> {
  return (await http<ForumTagSuggestionView>("/v1/forum/tag-suggestions", {
    method: "POST",
    body: JSON.stringify({ name }),
  })) as ForumTagSuggestionView;
}

// --- Moderation surfaces (owner/mod or platform staff; backend authz-gated) ---

export async function listZoneMembers(
  zoneId: string,
  status?: ZoneMemberStatus,
): Promise<ZoneMemberView[]> {
  const qs = status ? `?status=${status}` : "";
  return (await http<ZoneMemberView[]>(`/v1/forum/zones/${zoneId}/members${qs}`)) as ZoneMemberView[];
}

export async function approveMember(
  zoneId: string,
  userId: string,
  approve: boolean,
): Promise<void> {
  await http(`/v1/forum/zones/${zoneId}/members/${userId}/approve`, {
    method: "POST",
    body: JSON.stringify({ approve }),
  });
}

export async function removeMember(zoneId: string, userId: string): Promise<void> {
  await http(`/v1/forum/zones/${zoneId}/members/${userId}`, { method: "DELETE" });
}

export async function listZoneReports(
  zoneId: string,
  status?: string,
): Promise<Paginated<ReportView>> {
  const qs = new URLSearchParams({ pageSize: "50" });
  if (status) qs.set("status", status);
  return (await http<Paginated<ReportView>>(
    `/v1/forum/zones/${zoneId}/reports?${qs.toString()}`,
  )) as Paginated<ReportView>;
}

export async function resolveReport(reportId: string, action: "HIDE" | "DISMISS"): Promise<void> {
  await http(`/v1/forum/reports/${reportId}/resolve`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export async function restoreThread(threadId: string): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/restore`, { method: "POST" });
}

export async function restoreAnswer(postId: string): Promise<void> {
  await http(`/v1/forum/answers/${postId}/restore`, { method: "POST" });
}

export async function pinThread(threadId: string, pinned: boolean): Promise<void> {
  await http(`/v1/forum/threads/${threadId}/pin`, {
    method: "POST",
    body: JSON.stringify({ pinned }),
  });
}

export async function deleteThread(threadId: string): Promise<void> {
  await http(`/v1/forum/threads/${threadId}`, { method: "DELETE" });
}

export async function deleteAnswer(postId: string): Promise<void> {
  await http(`/v1/forum/answers/${postId}`, { method: "DELETE" });
}

/** True when the forum feature flag is off — entry card / screens render their disabled state. */
export function isForumDisabled(err: unknown): boolean {
  return err instanceof ApiClientError && err.body.code === "FORUM_DISABLED";
}
