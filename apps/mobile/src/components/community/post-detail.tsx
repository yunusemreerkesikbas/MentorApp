import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FORUM_LIKE_EMOJI, FORUM_REACTION_EMOJIS } from "@mentor/types";
import { BookmarkIcon as BookmarkSolidIcon } from "@solar-icons/react-native/bold/bookmark";
import { LikeIcon as LikeSolidIcon } from "@solar-icons/react-native/bold/like";
import { AddIcon } from "@solar-icons/react-native/linear/add";
import { BookmarkIcon as BookmarkLinearIcon } from "@solar-icons/react-native/linear/bookmark";
import { LikeIcon as LikeLinearIcon } from "@solar-icons/react-native/linear/like";
import type { CommunityPostModel } from "../../lib/community-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { AttachmentGallery } from "./attachment-gallery.js";
import { CommunityAvatar } from "./community-avatar.js";
import { useCommunityCopy } from "./community-copy.js";
import { ForumPollCard } from "./forum-poll-card.js";
import { ReactionPicker } from "./reaction-picker.js";
import { RowAction } from "./row-action.js";
import { usePostActions } from "./use-post-actions.js";
import { useShortTime } from "./use-short-time.js";

/** A post or question on its own page, at reading size. Its ⋯ menu lives in the page's bar. */
export function PostDetail({ post, menuOpen, setMenuOpen, onOpenMember, onOpenZone, onSelectTag, onDeleted }: {
  post: CommunityPostModel;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  onOpenMember: (username: string) => void;
  onOpenZone: (slug: string) => void;
  onSelectTag: (slug: string) => void;
  onDeleted: () => void;
}) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  const shortTime = useShortTime();
  const [pickerOpen, setPickerOpen] = useState(false);
  const actions = usePostActions(post, { menuOpen, setMenuOpen, onDeleted });

  const isQuestion = post.zone.type === "QA";
  const username = post.author.username;
  // The heart is always there, so the first reaction takes one tap; the others once given.
  const shown = FORUM_REACTION_EMOJIS.filter(
    (emoji) => emoji === FORUM_LIKE_EMOJI || (actions.counts[emoji] ?? 0) > 0 || actions.myReactions.includes(emoji),
  );

  return (
    <View style={[styles.root, { borderBottomColor: palette.border }]}>
      <View style={styles.author}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy("open_member", { name: post.author.displayName })}
          disabled={!username} onPress={() => username && onOpenMember(username)} hitSlop={4}>
          <CommunityAvatar name={post.author.displayName} avatarUrl={post.author.avatarUrl} size={40} />
        </Pressable>
        <View style={styles.authorText}>
          <AppText numberOfLines={1} style={styles.name} onPress={username ? () => onOpenMember(username) : undefined}>
            {post.author.displayName}
          </AppText>
          <Pressable accessibilityRole="link" accessibilityLabel={copy("open_room", { name: post.zone.title })}
            disabled={!post.zone.slug} onPress={() => onOpenZone(post.zone.slug)} hitSlop={{ top: 2, bottom: 22, right: 24 }}>
            <AppText numberOfLines={1} tone="muted" style={styles.sub}>{`${post.zone.title} · ${shortTime(post.createdAt)}`}</AppText>
          </Pressable>
        </View>
      </View>

      {post.title ? <AppText accessibilityRole="header" style={styles.title}>{post.title}</AppText> : null}
      <AppText style={post.title ? styles.bodyWithTitle : styles.body}>{post.body}</AppText>

      {post.tags.length > 0 ? (
        <View style={styles.tags}>
          {post.tags.map((tag) => (
            <Pressable key={tag.id} accessibilityRole="link" onPress={() => onSelectTag(tag.slug)} style={styles.tag}>
              <AppText style={[styles.tagText, { color: palette.playSelectedInk }]}>{`#${tag.name}`}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      <AttachmentGallery attachments={post.attachments} />
      {actions.poll ? <ForumPollCard poll={actions.poll} onUpdated={actions.setPoll} /> : null}

      <View style={styles.reactions}>
        <View style={styles.chips}>
          {isQuestion ? (
            <RowAction pop strong={actions.myHelpful} selected={actions.myHelpful} disabled={!post.canHelpfulVote}
              color={actions.myHelpful ? palette.playSelectedInk : undefined}
              icon={actions.myHelpful
                ? <LikeSolidIcon size={19} color={palette.playSelectedInk} />
                : <LikeLinearIcon size={19} color={palette.secondary} strokeWidth={1.75} />}
              label={actions.helpfulCount > 0 ? copy("helpful_short", { count: actions.helpfulCount }) : t("helpful")}
              accessibilityLabel={actions.helpfulCount > 0 ? copy("helpful_short", { count: actions.helpfulCount }) : t("helpful")}
              onPress={() => void actions.toggleHelpful()} />
          ) : null}
          {shown.map((emoji) => {
            const mine = actions.myReactions.includes(emoji);
            const count = actions.counts[emoji] ?? 0;
            return (
              <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`${emoji} ${count}`}
                accessibilityState={{ selected: mine }} onPress={() => void actions.react(emoji)} style={styles.chipTarget}>
                <View style={[styles.chip, {
                  borderColor: mine ? palette.playSelectedInk : palette.border,
                  backgroundColor: mine ? palette.playSelected : palette.bg,
                }]}>
                  <AppText style={styles.emoji}>{emoji}</AppText>
                  {count > 0 ? (
                    <AppText tabularNums style={[styles.count, { color: mine ? palette.playSelectedInk : palette.main }]}>{count}</AppText>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          <Pressable accessibilityRole="button" accessibilityLabel={t("reactions_add")} accessibilityState={{ expanded: pickerOpen }}
            onPress={() => setPickerOpen((open) => !open)} style={styles.icon}>
            <AddIcon size={20} color={palette.secondary} strokeWidth={1.75} />
          </Pressable>
        </View>
        <View style={styles.bookmark}>
          <RowAction pop selected={actions.bookmarked}
            icon={actions.bookmarked
              ? <BookmarkSolidIcon size={20} color={palette.playSelectedInk} />
              : <BookmarkLinearIcon size={20} color={palette.secondary} strokeWidth={1.75} />}
            accessibilityLabel={actions.bookmarked ? t("bookmark_remove") : t("bookmark_add")}
            onPress={() => void actions.toggleBookmark()} />
        </View>
      </View>
      {pickerOpen ? (
        <ReactionPicker mine={actions.myReactions} onPick={(emoji) => {
          setPickerOpen(false);
          void actions.react(emoji);
        }} />
      ) : null}
      {actions.sheets}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  author: { flexDirection: "row", alignItems: "center", gap: 12 },
  authorText: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  sub: { fontSize: 12.5, lineHeight: 17, fontWeight: "600" },
  title: { fontSize: 20, lineHeight: 26, fontWeight: "800" },
  body: { fontSize: 17, lineHeight: 25, fontWeight: "500" },
  bodyWithTitle: { fontSize: 15.5, lineHeight: 23, fontWeight: "500" },
  tags: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, marginVertical: -10 },
  tag: { minHeight: 44, justifyContent: "center" },
  tagText: { fontSize: 13.5, lineHeight: 18, fontWeight: "800" },
  reactions: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  chips: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  chipTarget: { minWidth: 44, minHeight: 44, justifyContent: "center" },
  chip: { minHeight: 34, borderRadius: 17, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  emoji: { fontSize: 14, lineHeight: 20 },
  count: { fontSize: 13.5, lineHeight: 18, fontWeight: "800" },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  bookmark: { marginRight: -12, alignItems: "center" },
});
