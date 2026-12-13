import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import {
  FORUM_LIKE_EMOJI,
  ModerationTargetType,
  type AnswerView,
  type CommentView,
} from "@mentor/types";
import { BookmarkIcon as BookmarkSolidIcon } from "@solar-icons/react-native/bold/bookmark";
import { CheckCircleIcon as CheckCircleSolidIcon } from "@solar-icons/react-native/bold/check-circle";
import { HeartIcon as HeartSolidIcon } from "@solar-icons/react-native/bold/heart";
import { LikeIcon as LikeSolidIcon } from "@solar-icons/react-native/bold/like";
import { BookmarkIcon as BookmarkLinearIcon } from "@solar-icons/react-native/linear/bookmark";
import { ChatRoundLineIcon } from "@solar-icons/react-native/linear/chat-round-line";
import { CheckCircleIcon as CheckCircleLinearIcon } from "@solar-icons/react-native/linear/check-circle";
import { HeartIcon as HeartLinearIcon } from "@solar-icons/react-native/linear/heart";
import { LikeIcon as LikeLinearIcon } from "@solar-icons/react-native/linear/like";
import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { useQueryClient } from "@tanstack/react-query";
import { communityContentActions } from "../../lib/community-edit.js";
import { reactionTotal } from "../../lib/community-view.js";
import {
  acceptQuestionAnswer,
  bookmarkPost,
  deleteForumAnswer,
  setHelpfulVote,
  togglePostReaction,
} from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { ActionSheet, type SheetAction } from "../panel/primitives.js";
import { AppText } from "../ui/index.js";
import { AttachmentGallery } from "./attachment-gallery.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { CommunityEditSheet } from "./community-edit-sheet.js";
import {
  DeleteForumConfirmDialog,
  ReportReasonSheet,
  BlockUserDialog,
  useBlocksCopy,
  type BlockTarget,
  type ReportTarget,
} from "./moderation-sheets.js";
import { ReactionPicker } from "./reaction-picker.js";
import { RowAction } from "./row-action.js";
import { useShortTime } from "./use-short-time.js";

export type ReplyItem =
  | { kind: "answer"; item: AnswerView; canAccept: boolean }
  | { kind: "comment"; item: CommentView };

/**
 * One comment or answer: a flat row with its actions. The accepted answer is the only tinted one.
 * Comments take reactions and replies; answers take "Faydalı" and, from the asker, the accept.
 */
export function ReplyRow({
  reply,
  threadId,
  onOpenMember,
  onOpenReplies,
  onOpen,
  place,
  highlighted = false,
}: {
  reply: ReplyItem;
  threadId: string;
  onOpenMember?: (username: string) => void;
  /** Comments only: opens the comment detail (its replies and the reply bar). */
  onOpenReplies?: () => void;
  /** In a list away from its post: tapping opens it, the text is cut short and the bookmark is in sight. */
  onOpen?: () => void;
  /** With `onOpen`: the room it was written in. */
  place?: string;
  highlighted?: boolean;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const shortTime = useShortTime();
  const toast = useToast();

  const item = reply.item;
  const isAccepted = reply.kind === "answer" && reply.item.isAccepted;
  const isComment = reply.kind === "comment";

  const [counts, setCounts] = useState<Record<string, number>>(
    reply.kind === "comment" ? reply.item.reactionCounts : {},
  );
  const [myReactions, setMyReactions] = useState<string[]>(
    reply.kind === "comment" ? reply.item.myReactions : [],
  );
  const [helpfulCount, setHelpfulCount] = useState(item.helpfulVoteCount ?? 0);
  const [myHelpful, setMyHelpful] = useState(Boolean(item.myHelpfulVote));
  const [bookmarked, setBookmarked] = useState(item.myBookmarked);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCounts(reply.kind === "comment" ? reply.item.reactionCounts : {});
    setMyReactions(reply.kind === "comment" ? reply.item.myReactions : []);
    setHelpfulCount(reply.item.helpfulVoteCount ?? 0);
    setMyHelpful(Boolean(reply.item.myHelpfulVote));
    setBookmarked(reply.item.myBookmarked);
  }, [reply]);

  async function handleReaction(emoji: string) {
    haptics.selection();
    const active = myReactions.includes(emoji);
    const prevCounts = counts;
    const prevMine = myReactions;
    setMyReactions(active ? prevMine.filter((e) => e !== emoji) : [...prevMine, emoji]);
    setCounts({ ...prevCounts, [emoji]: Math.max(0, (prevCounts[emoji] ?? 0) + (active ? -1 : 1)) });
    setPickerOpen(false);
    try {
      await togglePostReaction({ postId: item.id, emoji, active });
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      setCounts(prevCounts);
      setMyReactions(prevMine);
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    }
  }

  async function handleHelpful() {
    if (reply.kind !== "answer" || !reply.item.canHelpfulVote) return;
    haptics.selection();
    const next = !myHelpful;
    setMyHelpful(next);
    setHelpfulCount((v) => Math.max(0, v + (next ? 1 : -1)));
    try {
      await setHelpfulVote(ModerationTargetType.POST, item.id, next);
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      setMyHelpful(!next);
      setHelpfulCount((v) => Math.max(0, v + (next ? -1 : 1)));
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    }
  }

  async function handleBookmark() {
    haptics.selection();
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await bookmarkPost(item.id, next);
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      setBookmarked(!next);
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    }
  }

  async function handleAccept() {
    if (busy) return;
    setBusy(true);
    try {
      await acceptQuestionAnswer(threadId, item.id);
      haptics.success();
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteConfirm() {
    setBusy(true);
    try {
      await deleteForumAnswer(item.id);
      setDeleteOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("error_title"));
    } finally {
      setBusy(false);
    }
  }

  const tBlocks = useBlocksCopy();
  const [blockTarget, setBlockTarget] = useState<BlockTarget | null>(null);
  const isOwn = Boolean(user && item.authorId === user.id);
  const allowDelete = Boolean(item.capabilities?.canDelete) || isOwn;
  const { canEdit } = communityContentActions(item.capabilities, "post");
  const menuActions: SheetAction[] = [
    ...(isComment ? [{ label: t("reactions_add"), onPress: () => setPickerOpen(true) }] : []),
    { label: bookmarked ? t("bookmark_remove") : t("bookmark_add"), onPress: () => void handleBookmark() },
    ...(canEdit ? [{ label: copy("edit"), onPress: () => setEditOpen(true) }] : []),
    ...(!isOwn
      ? [{ label: t("report"), onPress: () => setReportTarget({ targetType: ModerationTargetType.POST, targetId: item.id }) }]
      : []),
    ...(!isOwn && item.authorId
      ? [{ label: tBlocks("block_action"), onPress: () => setBlockTarget({ userId: item.authorId, name: item.authorName }) }]
      : []),
    ...(allowDelete
      ? [{ label: t("delete"), tone: "danger" as const, onPress: () => setDeleteOpen(true) }]
      : []),
  ];

  const username = item.authorUsername;
  const liked = myReactions.includes(FORUM_LIKE_EMOJI);
  const total = reactionTotal(counts);
  const replyCount = reply.kind === "comment" ? reply.item.replyCount : 0;
  const helpfulLabel = helpfulCount > 0 ? copy("helpful_short", { count: helpfulCount }) : t("helpful");

  const text = (
    <>
      <View style={styles.nameLine}>
        <AppText numberOfLines={1} style={styles.name}>{item.authorName}</AppText>
        <AppText numberOfLines={1} tone={isAccepted ? "secondary" : "muted"} style={styles.time}>{`· ${shortTime(item.createdAt)}`}</AppText>
      </View>
      {onOpen ? <AppText numberOfLines={1} tone="muted" style={styles.kind}>{[t("saved_comment_label"), place].filter(Boolean).join(" · ")}</AppText> : null}
      {isAccepted ? (
        <View style={styles.badge}>
          <CheckCircleSolidIcon size={16} color={palette.success} />
          <AppText tone="success" style={styles.badgeText}>{copy("solution")}</AppText>
        </View>
      ) : null}
      <AppText numberOfLines={onOpen ? 2 : undefined} style={styles.body}>{item.body}</AppText>
    </>
  );

  return (
    <>
      <Pressable accessible={false} disabled={!onOpen} unstable_pressDelay={80} onPress={onOpen} style={({ pressed }) => [
        styles.row,
        onOpen && styles.listed,
        { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined },
        highlighted && { backgroundColor: palette.playSelected },
        isAccepted && [styles.accepted, { backgroundColor: palette.successBg }],
      ]}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy("open_member", { name: item.authorName })}
          accessibilityElementsHidden={!onOpenMember} importantForAccessibility={onOpenMember ? "auto" : "no-hide-descendants"}
          disabled={!username || !onOpenMember} onPress={() => username && onOpenMember?.(username)} hitSlop={6}>
          <CommunityAvatar name={item.authorName} avatarUrl={item.authorAvatarUrl} size={onOpen ? 40 : 32} />
        </Pressable>

      <View style={styles.main}>
        {onOpen ? <Pressable accessibilityRole="button" onPress={onOpen}>{text}</Pressable> : text}
        {item.attachments?.length ? <View style={styles.media}><AttachmentGallery attachments={item.attachments} compactSingle /></View> : null}

        {pickerOpen ? (
          <ReactionPicker mine={myReactions} onPick={(emoji) => void handleReaction(emoji)} />
        ) : null}

        <View style={styles.actions}>
          {isComment ? (
            <RowAction pop selected={liked} color={liked ? palette.like : undefined}
              icon={liked
                ? <HeartSolidIcon size={18} color={palette.like} />
                : <HeartLinearIcon size={18} color={palette.secondary} strokeWidth={1.75} />}
              label={String(total)} accessibilityLabel={copy("like_label", { count: total })}
              onPress={() => void handleReaction(FORUM_LIKE_EMOJI)} />
          ) : (
            <RowAction pop strong={myHelpful} selected={myHelpful} disabled={!reply.item.canHelpfulVote}
              color={myHelpful ? palette.playSelectedInk : undefined}
              icon={myHelpful
                ? <LikeSolidIcon size={18} color={palette.playSelectedInk} />
                : <LikeLinearIcon size={18} color={palette.secondary} strokeWidth={1.75} />}
              label={helpfulLabel} accessibilityLabel={helpfulLabel}
              onPress={() => void handleHelpful()} />
          )}
          {isComment && onOpenReplies ? (
            <RowAction strong={replyCount === 0} onPress={onOpenReplies}
              icon={replyCount > 0 ? <ChatRoundLineIcon size={18} color={palette.secondary} strokeWidth={1.75} /> : undefined}
              label={replyCount > 0 ? copy("replies_count", { count: replyCount }) : t("reply")}
              accessibilityLabel={replyCount > 0 ? copy("replies_count", { count: replyCount }) : t("reply")} />
          ) : null}
          {reply.kind === "answer" && reply.canAccept && !isAccepted ? (
            <RowAction disabled={busy} label={t("accept")} accessibilityLabel={t("accept")}
              icon={<CheckCircleLinearIcon size={18} color={palette.secondary} strokeWidth={1.75} />}
              onPress={() => void handleAccept()} />
          ) : null}
          {onOpen ? (
            <View style={styles.bookmark}>
              <RowAction pop selected={bookmarked}
                icon={bookmarked
                  ? <BookmarkSolidIcon size={19} color={palette.playSelectedInk} />
                  : <BookmarkLinearIcon size={19} color={palette.secondary} strokeWidth={1.75} />}
                accessibilityLabel={bookmarked ? t("bookmark_remove") : t("bookmark_add")}
                onPress={() => void handleBookmark()} />
            </View>
          ) : null}
        </View>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={copy("menu_label")} onPress={() => setMenuOpen(true)} style={styles.menu}>
        <MenuDotsIcon size={18} color={isAccepted ? palette.secondary : palette.muted} />
      </Pressable>
    </Pressable>

      <ActionSheet title={menuOpen ? copy("menu_label") : null} actions={menuActions} onClose={() => setMenuOpen(false)} />
      {editOpen ? <CommunityEditSheet target={{ kind: "post", id: item.id, body: item.body }}
        onClose={() => setEditOpen(false)} /> : null}
      <ReportReasonSheet target={reportTarget} onClose={() => setReportTarget(null)} />
      <BlockUserDialog target={blockTarget} onClose={() => setBlockTarget(null)} />
      <DeleteForumConfirmDialog visible={deleteOpen} onCancel={() => setDeleteOpen(false)} onConfirm={() => void handleDeleteConfirm()} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10, paddingTop: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  listed: { gap: 12 },
  accepted: { marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 12, borderRadius: 16, borderBottomWidth: 0 },
  main: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 4, paddingRight: 32 },
  name: { fontSize: 14, lineHeight: 18, fontWeight: "800", flexShrink: 1 },
  time: { fontSize: 12.5, lineHeight: 18, fontWeight: "600" },
  kind: { fontSize: 12.5, lineHeight: 17, fontWeight: "600" },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  badgeText: { fontSize: 13, lineHeight: 19, fontWeight: "800" },
  body: { fontSize: 14.5, lineHeight: 21, fontWeight: "500", marginTop: 3 },
  media: { marginTop: 8 },
  actions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 14 },
  bookmark: { marginLeft: "auto", marginRight: -13, alignItems: "center" },
  menu: { position: "absolute", top: 0, right: 3, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
