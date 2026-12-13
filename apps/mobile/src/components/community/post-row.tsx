import { memo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FORUM_LIKE_EMOJI } from "@mentor/types";
import { BookmarkIcon as BookmarkSolidIcon } from "@solar-icons/react-native/bold/bookmark";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { HeartIcon as HeartSolidIcon } from "@solar-icons/react-native/bold/heart";
import { PinIcon } from "@solar-icons/react-native/bold/pin";
import { BookmarkIcon as BookmarkLinearIcon } from "@solar-icons/react-native/linear/bookmark";
import { ChatRoundLineIcon } from "@solar-icons/react-native/linear/chat-round-line";
import { HeartIcon as HeartLinearIcon } from "@solar-icons/react-native/linear/heart";
import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { postTalk, type CommunityPostModel } from "../../lib/community-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Skeleton } from "../ui/index.js";
import { AttachmentGallery } from "./attachment-gallery.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { ForumPollCard } from "./forum-poll-card.js";
import { RowAction } from "./row-action.js";
import { usePostActions } from "./use-post-actions.js";
import { useShortTime } from "./use-short-time.js";

/**
 * A post in any list: flat, edge to edge, a hairline below. Tapping anywhere that is not an action
 * opens it. A question shows its title only, and asks for help until someone answers.
 */
export const PostRow = memo(function PostRow({ post, showZone = true, onOpenThread, onOpenMember }: {
  post: CommunityPostModel;
  showZone?: boolean;
  onOpenThread: (post: CommunityPostModel) => void;
  onOpenMember?: (username: string) => void;
}) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const shortTime = useShortTime();
  const [menuOpen, setMenuOpen] = useState(false);
  const actions = usePostActions(post, { menuOpen, setMenuOpen });

  const isQuestion = post.zone.type === "QA";
  const talk = postTalk(post);
  const username = post.author.username;
  const open = () => onOpenThread(post);
  const meta = [showZone ? post.zone.title : null, post.tags[0] ? `#${post.tags[0].name}` : null].filter(Boolean).join(" · ");
  const talkLabel = talk.kind === "help" ? copy("row_help")
    : talk.kind === "solved" ? copy("row_solved", { count: talk.count })
      : talk.kind === "answers" ? copy("answers_count", { count: talk.count })
        : String(talk.count);
  const talkColor = talk.kind === "help" ? palette.playSelectedInk : talk.kind === "solved" ? palette.success : palette.secondary;

  return (
    <>
      <Pressable accessible={false} unstable_pressDelay={80} onPress={open}
        style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy("open_member", { name: post.author.displayName })}
          accessibilityElementsHidden={!onOpenMember} importantForAccessibility={onOpenMember ? "auto" : "no-hide-descendants"}
          disabled={!username || !onOpenMember} onPress={() => username && onOpenMember?.(username)} hitSlop={6}>
          <CommunityAvatar name={post.author.displayName} avatarUrl={post.author.avatarUrl} size={40} />
        </Pressable>

        <View style={styles.main}>
          <Pressable accessibilityRole="button" onPress={open} style={styles.content}>
            <View style={styles.nameLine}>
              <AppText numberOfLines={1} style={styles.name}>{post.author.displayName}</AppText>
              <AppText numberOfLines={1} tone="muted" style={styles.time}>{`· ${shortTime(post.createdAt)}`}</AppText>
              {post.isPinned ? <PinIcon size={14} color={palette.muted} accessibilityLabel={copy("pinned")} /> : null}
            </View>
            {meta ? <AppText numberOfLines={1} tone="muted" style={styles.meta}>{meta}</AppText> : null}
            {post.title ? <AppText numberOfLines={2} style={styles.title}>{post.title}</AppText> : null}
            {!post.title || !isQuestion ? <AppText numberOfLines={2} style={styles.body}>{post.body}</AppText> : null}
          </Pressable>

          {post.attachments.length > 0 || actions.poll ? (
            <View style={styles.media}>
              <AttachmentGallery attachments={post.attachments} compactSingle />
              {actions.poll ? <ForumPollCard poll={actions.poll} onUpdated={actions.setPoll} /> : null}
            </View>
          ) : null}

          <View style={styles.actions}>
            <RowAction pop selected={actions.liked} color={actions.liked ? palette.like : undefined}
              icon={actions.liked
                ? <HeartSolidIcon size={19} color={palette.like} />
                : <HeartLinearIcon size={19} color={palette.secondary} strokeWidth={1.75} />}
              label={String(actions.total)}
              accessibilityLabel={copy("like_label", { count: actions.total })}
              onPress={() => void actions.react(FORUM_LIKE_EMOJI)} />
            <RowAction strong={talk.kind === "help" || talk.kind === "solved"} color={talkColor}
              icon={talk.kind === "solved"
                ? <CheckCircleIcon size={19} color={talkColor} />
                : <ChatRoundLineIcon size={19} color={talkColor} strokeWidth={1.75} />}
              label={talkLabel}
              accessibilityLabel={talk.kind === "comments" ? copy("comments_count", { count: talk.count }) : talkLabel}
              onPress={open} />
            <View style={styles.spacer} />
            <View style={styles.bookmark}>
              <RowAction pop selected={actions.bookmarked}
                icon={actions.bookmarked
                  ? <BookmarkSolidIcon size={19} color={palette.playSelectedInk} />
                  : <BookmarkLinearIcon size={19} color={palette.secondary} strokeWidth={1.75} />}
                accessibilityLabel={actions.bookmarked ? t("bookmark_remove") : t("bookmark_add")}
                onPress={() => void actions.toggleBookmark()} />
            </View>
          </View>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel={t("actions_label")} onPress={() => setMenuOpen(true)} style={styles.menu}>
          <MenuDotsIcon size={19} color={palette.muted} />
        </Pressable>
      </Pressable>
      {actions.sheets}
    </>
  );
});

/** Loading rows in the shape of `PostRow`, so nothing jumps when the posts arrive. */
export function PostRowSkeleton({ rows = 4 }: { rows?: number }) {
  const { palette } = useThemeTokens();
  return (
    <View accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.row, { borderBottomColor: palette.border }]}>
          <Skeleton width={40} height={40} borderRadius={20} />
          <View style={[styles.main, styles.skeleton]}>
            <Skeleton width="48%" height={14} />
            <Skeleton width="32%" height={11} />
            <Skeleton width="92%" height={14} />
            <Skeleton width="70%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingTop: 12, paddingLeft: 16, paddingRight: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  main: { flex: 1, minWidth: 0 },
  content: { gap: 1 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 4, paddingRight: 32 },
  name: { fontSize: 14.5, lineHeight: 19, fontWeight: "800", flexShrink: 1 },
  time: { fontSize: 12.5, lineHeight: 19, fontWeight: "600" },
  meta: { fontSize: 12.5, lineHeight: 17, fontWeight: "600", paddingRight: 32 },
  title: { fontSize: 15.5, lineHeight: 21, fontWeight: "800", marginTop: 4 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "500", marginTop: 4 },
  media: { gap: 8, marginTop: 8 },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  spacer: { flex: 1 },
  bookmark: { marginRight: -13, alignItems: "center" },
  menu: { position: "absolute", top: 0, right: 3, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  skeleton: { gap: 8, paddingBottom: 24 },
});
