import { FORUM_IMAGE_MAX_BYTES, FORUM_IMAGE_MIMES, FORUM_MAX_ATTACHMENTS } from "@mentor/types";
import type {
  Attachment,
  ForumCapabilities,
  ForumFeedItem,
  ForumPollView,
  ForumTagView,
  LeaderboardWindow,
  ReportView,
  ThreadStatus,
  ThreadView,
  ZoneType,
  ZoneView,
} from "@mentor/types";

export function forumReportRestorePath({ targetType, targetId }: Pick<ReportView, "targetType" | "targetId">): string {
  const segment = targetType === "THREAD" ? "threads" : "answers";
  return `/v1/forum/${segment}/${encodeURIComponent(targetId)}/restore`;
}

const IST_OFFSET_MS = 3 * 60 * 60 * 1000;

export type CommunityQuestionStatus =
  | { kind: "solved"; answers: number }
  | { kind: "waiting" }
  | { kind: "answers"; answers: number };

export function nextLeagueReset(window: LeaderboardWindow, now: Date): Date | null {
  if (window === "all_time") return null;
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  let dayMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  if (window === "today") {
    dayMs += 86_400_000;
  } else {
    dayMs -= ((new Date(dayMs).getUTCDay() + 6) % 7) * 86_400_000;
    dayMs += 7 * 86_400_000;
  }
  return new Date(dayMs - IST_OFFSET_MS);
}

export function formatLeagueResetParts(
  window: LeaderboardWindow,
  now: Date = new Date(),
): { days: number; hours: number; minutes: number } | null {
  const next = nextLeagueReset(window, now);
  if (!next) return null;
  const ms = Math.max(0, next.getTime() - now.getTime());
  const totalMinutes = Math.floor(ms / 60_000);
  return {
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor((totalMinutes % (60 * 24)) / 60),
    minutes: totalMinutes % 60,
  };
}

export function deriveQuestionStatus(question: {
  commentCount: number;
  acceptedPostId: string | null;
}): CommunityQuestionStatus {
  if (question.acceptedPostId) {
    return { kind: "solved", answers: question.commentCount };
  }
  return question.commentCount > 0
    ? { kind: "answers", answers: question.commentCount }
    : { kind: "waiting" };
}

/** "1 Aralık 2026" → "1 Aralık" while it is still 2026: a row's date sits beside a name. */
export function dropCurrentYear(label: string, now: Date = new Date()): string {
  return label.replace(new RegExp(`,? ${now.getFullYear()}$`), "");
}

/** The one number beside a row's heart: every emoji together. */
export function reactionTotal(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}

export type PostTalk = { kind: "comments" | "answers" | "solved"; count: number } | { kind: "help" };

/** What a row's talk action says: an unanswered question asks for help, the rest show their count. */
export function postTalk(post: Pick<CommunityPostModel, "zone" | "commentCount" | "acceptedPostId">): PostTalk {
  if (post.zone.type !== "QA") return { kind: "comments", count: post.commentCount };
  const status = deriveQuestionStatus(post);
  return status.kind === "waiting" ? { kind: "help" } : { kind: status.kind, count: status.answers };
}

export function groupZonesByMembership(zones: readonly ZoneView[]): {
  mine: ZoneView[];
  others: ZoneView[];
} {
  return {
    mine: zones.filter((zone) => zone.myStatus === "ACTIVE"),
    others: zones.filter((zone) => zone.myStatus !== "ACTIVE"),
  };
}

/** What the bar under a room says, and what its menu and write button offer. */
export function roomAccess(zone: Pick<ZoneView, "myStatus" | "joinPolicy" | "type" | "myRole">): {
  bar: "none" | "join" | "request" | "pending";
  canPost: boolean;
  canLeave: boolean;
} {
  if (zone.myStatus === "ACTIVE") {
    return { bar: "none", canPost: zone.type !== "ANNOUNCEMENT", canLeave: zone.myRole !== "OWNER" };
  }
  const bar = zone.myStatus === "PENDING" ? "pending" : zone.joinPolicy === "REQUEST" ? "request" : "join";
  return { bar, canPost: false, canLeave: false };
}

/** Closing the writing screen asks first when this is true. */
export function hasDraft(draft: { title: string; body: string; photoCount: number; pollOptions: readonly string[] }): boolean {
  return draft.photoCount > 0 || [draft.title, draft.body, ...draft.pollOptions].some((text) => text.trim() !== "");
}

export interface CommunityPostModel {
  id: string;
  zone: { id: string; title: string; slug: string; type: ZoneType };
  author: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
  title: string | null;
  body: string;
  attachments: Attachment[];
  poll: ForumPollView | null;
  status: ThreadStatus;
  acceptedPostId: string | null;
  isPinned: boolean;
  tags: ForumTagView[];
  reactionCounts: Record<string, number>;
  myReactions: string[];
  helpfulVoteCount: number;
  myHelpfulVote: boolean;
  canHelpfulVote: boolean;
  commentCount: number;
  myBookmarked: boolean;
  canDelete: boolean;
  capabilities?: ForumCapabilities;
  createdAt: string;
}

/** A saved post carries only its room's id. Without the room in the list, a title still means a question. */
export function zoneOfThread(thread: Pick<ThreadView, "zoneId" | "title">, zones: readonly ZoneView[]): CommunityPostModel["zone"] {
  return zones.find((zone) => zone.id === thread.zoneId)
    ?? { id: thread.zoneId, title: "", slug: "", type: thread.title ? "QA" : "CHAT" };
}

export function feedItemToPostModel(item: ForumFeedItem): CommunityPostModel {
  return {
    id: item.id,
    zone: item.zone,
    author: item.author,
    title: item.title,
    body: item.body,
    attachments: item.attachments ?? [],
    poll: item.poll,
    status: item.status,
    acceptedPostId: item.acceptedPostId,
    isPinned: item.isPinned,
    tags: item.tags,
    reactionCounts: item.reactionCounts,
    myReactions: item.myReactions,
    helpfulVoteCount: item.helpfulVoteCount,
    myHelpfulVote: item.myHelpfulVote,
    canHelpfulVote: Boolean(item.canHelpfulVote),
    commentCount: item.commentCount,
    myBookmarked: item.myBookmarked,
    canDelete: item.capabilities.canDelete,
    capabilities: item.capabilities,
    createdAt: item.createdAt,
  };
}

export function threadViewToPostModel(
  thread: ThreadView,
  zone: { id: string; title: string; slug: string; type: ZoneType },
): CommunityPostModel {
  return {
    id: thread.id,
    zone,
    author: {
      id: thread.authorId,
      displayName: thread.authorName,
      username: thread.authorUsername,
      avatarUrl: thread.authorAvatarUrl,
    },
    title: thread.title,
    body: thread.body,
    attachments: thread.attachments ?? [],
    poll: thread.poll,
    status: thread.status,
    acceptedPostId: thread.acceptedPostId,
    isPinned: thread.isPinned,
    tags: thread.tags ?? [],
    reactionCounts: thread.reactionCounts,
    myReactions: thread.myReactions,
    helpfulVoteCount: thread.helpfulVoteCount ?? 0,
    myHelpfulVote: Boolean(thread.myHelpfulVote),
    canHelpfulVote: Boolean(thread.canHelpfulVote),
    commentCount: thread.commentCount,
    myBookmarked: thread.myBookmarked,
    canDelete: Boolean(thread.capabilities?.canDelete),
    capabilities: thread.capabilities,
    createdAt: thread.createdAt,
  };
}

export type AttachError = "too_many" | "unsupported" | "too_large";

/** Why a picked photo cannot join `count` already picked ones, or null. Images only on mobile (owner, 2026-11-26). */
export function checkForumPhoto(mimeType: string, sizeBytes: number, count: number): AttachError | null {
  if (count >= FORUM_MAX_ATTACHMENTS) return "too_many";
  if (!(FORUM_IMAGE_MIMES as readonly string[]).includes(mimeType)) return "unsupported";
  if (sizeBytes > FORUM_IMAGE_MAX_BYTES) return "too_large";
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
