import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import type { CommentView } from "@mentor/types";
import type { AttachmentInput } from "@mentor/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunityTextLink } from "../../components/community/community-surface.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { PostRowSkeleton } from "../../components/community/post-row.js";
import { ReplyBar } from "../../components/community/reply-bar.js";
import { ReplyRow } from "../../components/community/reply-row.js";
import { useShowNewest } from "../../components/community/use-show-newest.js";
import { AppText, StateView } from "../../components/ui/index.js";
import { getCommentDetail, isForumDisabled, postCommentReply } from "../../lib/forum-api.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/**
 * The web's `/topluluk/yorum/[postId]`: one comment, its direct replies (oldest first) and a reply
 * bar. A reply's own "Yanıtla" opens this screen for that reply, like the web's nesting.
 */
export default function CommunityCommentScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id, highlight } = useLocalSearchParams<{ id?: string; highlight?: string }>();
  const { availability } = useAppAvailability();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const newest = useShowNewest();
  const postId = typeof id === "string" ? id.trim() : "";
  const detail = useQuery({
    queryKey: ["forum", "comment", postId],
    queryFn: () => getCommentDetail(postId),
    enabled: Boolean(postId) && Boolean(availability?.forum),
  });
  const comment = detail.data?.comment;

  const openMember = (username: string) => router.push({ pathname: "/(app)/community-member", params: { username } });
  const openComment = (target: string) => router.push({ pathname: "/(app)/community-comment", params: { id: target } });
  const row = (item: CommentView, highlighted = false) => (
    <ReplyRow key={item.id} reply={{ kind: "comment", item }} threadId={item.threadId}
      onOpenMember={openMember} highlighted={highlighted}
      onOpenReplies={item.id === postId ? undefined : () => openComment(item.id)} />
  );

  async function reply(body: string, attachments: AttachmentInput[]) {
    await postCommentReply({ postId, body, attachments });
    newest.sent();
    await queryClient.invalidateQueries({ queryKey: ["forum"] });
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={t("comment_detail_title")} />
      {!availability?.forum || isForumDisabled(detail.error) ? (
        <View style={{ padding: space.lg }}><StateView title={t("soon_title")} body={t("soon_desc")} /></View>
      ) : !postId ? (
        <View style={{ padding: space.lg }}><StateView title={t("error_title")} body={t("profile_not_found")} /></View>
      ) : detail.isPending ? (
        <View style={styles.screen}><PostRowSkeleton /></View>
      ) : detail.isError || !comment ? (
        <View style={{ padding: space.lg }}>
          <StateView tone="error" title={t("error_title")}
            body={detail.error instanceof ApiClientError ? detail.error.message : common("error_body")}
            actionLabel={t("retry")} onAction={() => void detail.refetch()} />
        </View>
      ) : (
        <>
          <ScrollView ref={newest.ref} style={styles.screen} contentContainerStyle={{ paddingBottom: space.xl }}
            keyboardShouldPersistTaps="handled" onContentSizeChange={newest.onContentSizeChange}>
            <View style={styles.parent}>
              {comment.parentPostId ? (
                <CommunityTextLink label={t("comment_detail_parent")} onPress={() => openComment(comment.parentPostId!)} />
              ) : (
                <CommunityTextLink label={copy("comment_open_post")}
                  onPress={() => router.push({ pathname: "/(app)/community-thread", params: { id: comment.threadId, kind: "thread" } })} />
              )}
            </View>
            {row(comment)}
            <AppText accessibilityRole="header" style={styles.heading}>
              {detail.data.replies.length > 0 ? copy("replies_count", { count: detail.data.replies.length }) : t("replies_title")}
            </AppText>
            {detail.data.replies.map((item) => row(item, item.id === highlight))}
          </ScrollView>
          <ReplyBar key={postId} placeholder={t("reply_placeholder")} submitLabel={t("reply_submit")} onSubmit={reply} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  parent: { paddingHorizontal: 16 },
  heading: { fontSize: 15.5, lineHeight: 21, fontWeight: "800", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
});
