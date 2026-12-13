import { useEffect, useRef, useState, type ReactNode } from "react";
import { ApiClientError } from "@mentor/api-client";
import { FORUM_LIKE_EMOJI, ModerationTargetType, type ForumPollView } from "@mentor/types";
import { useQueryClient } from "@tanstack/react-query";
import { communityContentActions } from "../../lib/community-edit.js";
import { reactionTotal, type CommunityPostModel } from "../../lib/community-view.js";
import { bookmarkThread, deleteForumThread, setForumThreadPinned, setHelpfulVote, toggleThreadReaction } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { ActionSheet, type SheetAction } from "../panel/primitives.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEditSheet } from "./community-edit-sheet.js";
import {
  BlockUserDialog,
  DeleteForumConfirmDialog,
  ReportReasonSheet,
  useBlocksCopy,
  type BlockTarget,
  type ReportTarget,
} from "./moderation-sheets.js";

/**
 * Everything a student can do to a post, shared by the list row and the detail: optimistic
 * reactions, helpful, bookmark and poll state, plus the ⋯ menu with its sheets (`sheets`).
 * A failed write puts the old value back and says so.
 */
export function usePostActions(post: CommunityPostModel, { menuOpen, setMenuOpen, onDeleted }: {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const tBlocks = useBlocksCopy();
  const toast = useToast();

  const [poll, setPoll] = useState<ForumPollView | null>(post.poll);
  const [counts, setCounts] = useState<Record<string, number>>(post.reactionCounts);
  const [myReactions, setMyReactions] = useState<string[]>(post.myReactions);
  const [helpfulCount, setHelpfulCount] = useState(post.helpfulVoteCount);
  const [myHelpful, setMyHelpful] = useState(post.myHelpfulVote);
  const [bookmarked, setBookmarked] = useState(post.myBookmarked);
  const [editOpen, setEditOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pinning = useRef(false);

  useEffect(() => {
    setPoll(post.poll);
    setCounts(post.reactionCounts);
    setMyReactions(post.myReactions);
    setHelpfulCount(post.helpfulVoteCount);
    setMyHelpful(post.myHelpfulVote);
    setBookmarked(post.myBookmarked);
  }, [post]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["forum"] });
  const fail = (err: unknown) => toast.show(err instanceof ApiClientError ? err.message : t("error_title"));

  async function react(emoji: string) {
    haptics.selection();
    const active = myReactions.includes(emoji);
    const prevCounts = counts;
    const prevMine = myReactions;
    setMyReactions(active ? prevMine.filter((e) => e !== emoji) : [...prevMine, emoji]);
    setCounts({ ...prevCounts, [emoji]: Math.max(0, (prevCounts[emoji] ?? 0) + (active ? -1 : 1)) });
    try {
      await toggleThreadReaction({ threadId: post.id, emoji, active });
      refresh();
    } catch (err) {
      setCounts(prevCounts);
      setMyReactions(prevMine);
      fail(err);
    }
  }

  async function toggleHelpful() {
    if (!post.canHelpfulVote) return;
    haptics.selection();
    const next = !myHelpful;
    setMyHelpful(next);
    setHelpfulCount((v) => Math.max(0, v + (next ? 1 : -1)));
    try {
      await setHelpfulVote(ModerationTargetType.THREAD, post.id, next);
      refresh();
    } catch (err) {
      setMyHelpful(!next);
      setHelpfulCount((v) => Math.max(0, v + (next ? -1 : 1)));
      fail(err);
    }
  }

  async function toggleBookmark() {
    haptics.selection();
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await bookmarkThread(post.id, next);
      refresh();
    } catch (err) {
      setBookmarked(!next);
      fail(err);
    }
  }

  async function togglePin() {
    if (pinning.current) return;
    pinning.current = true;
    try {
      await setForumThreadPinned(post.id, !post.isPinned);
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("action_failed"));
    } finally {
      pinning.current = false;
    }
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteForumThread(post.id);
      setDeleteOpen(false);
      refresh();
      onDeleted?.();
    } catch (err) {
      fail(err);
    } finally {
      setDeleting(false);
    }
  }

  const isOwn = Boolean(user && post.author.id === user.id);
  const { canEdit, canPin } = communityContentActions(post.capabilities, "thread");
  const menuActions: SheetAction[] = [
    { label: bookmarked ? t("bookmark_remove") : t("bookmark_add"), onPress: () => void toggleBookmark() },
    ...(canEdit ? [{ label: copy("edit"), onPress: () => setEditOpen(true) }] : []),
    ...(canPin ? [{ label: copy(post.isPinned ? "unpin" : "pin"), onPress: () => void togglePin() }] : []),
    ...(!isOwn
      ? [{ label: t("report"), onPress: () => setReportTarget({ targetType: ModerationTargetType.THREAD, targetId: post.id }) }]
      : []),
    ...(!isOwn && post.author.id
      ? [{ label: tBlocks("block_action"), onPress: () => setBlockTarget({ userId: post.author.id, name: post.author.displayName }) }]
      : []),
    ...(post.canDelete || isOwn ? [{ label: t("delete"), tone: "danger" as const, onPress: () => setDeleteOpen(true) }] : []),
  ];

  const sheets: ReactNode = (
    <>
      <ActionSheet title={menuOpen ? t("actions_label") : null} actions={menuActions} onClose={() => setMenuOpen(false)} />
      {editOpen ? <CommunityEditSheet target={{ kind: "thread", id: post.id, title: post.title, body: post.body }}
        onClose={() => setEditOpen(false)} /> : null}
      <ReportReasonSheet target={reportTarget} onClose={() => setReportTarget(null)} />
      <BlockUserDialog target={blockTarget} onClose={() => setBlockTarget(null)} />
      <DeleteForumConfirmDialog visible={deleteOpen} onCancel={() => setDeleteOpen(false)} onConfirm={() => void confirmDelete()} />
    </>
  );

  return {
    poll, setPoll, counts, myReactions, react,
    liked: myReactions.includes(FORUM_LIKE_EMOJI),
    total: reactionTotal(counts),
    helpfulCount, myHelpful, toggleHelpful,
    bookmarked, toggleBookmark,
    sheets,
  };
}
