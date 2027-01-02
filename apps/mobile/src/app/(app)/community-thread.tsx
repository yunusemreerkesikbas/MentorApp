import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import type { ZoneView } from "@mentor/types";
import type { AttachmentInput } from "@mentor/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdBanner } from "../../components/ads/ad-banner.js";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { DetailBar } from "../../components/community/detail-bar.js";
import { PostDetail } from "../../components/community/post-detail.js";
import { PostRowSkeleton } from "../../components/community/post-row.js";
import { PuhuBand } from "../../components/community/puhu-band.js";
import { ReplyBar } from "../../components/community/reply-bar.js";
import { ReplyRow } from "../../components/community/reply-row.js";
import { useCommunityNav } from "../../components/community/use-community-nav.js";
import { useShowNewest } from "../../components/community/use-show-newest.js";
import { AppText, StateView } from "../../components/ui/index.js";
import { art } from "../../lib/art.js";
import { threadViewToPostModel } from "../../lib/community-view.js";
import {
  getQuestion,
  getThreadDetail,
  listForumZones,
  postQuestionAnswer,
  postThreadComment,
} from "../../lib/forum-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/** A post or a question: the text at reading size, its replies below, the reply bar at the bottom. */
export default function CommunityThreadScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const { user } = useAuth();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const nav = useCommunityNav();
  const newest = useShowNewest();
  const [menuOpen, setMenuOpen] = useState(false);

  const threadId = typeof id === "string" ? id.trim() : "";
  // The thread the student started writing on; another thread (same screen, new params) advertises again.
  const [composingId, setComposingId] = useState<string | null>(null);
  const composing = composingId === threadId;
  const zonesQuery = useQuery({
    queryKey: ["forum", "zones"],
    queryFn: listForumZones,
  });

  const threadQuery = useQuery({
    queryKey: ["forum", "detail", threadId, "thread"],
    queryFn: () => getThreadDetail(threadId),
    enabled: Boolean(threadId) && kind !== "question",
  });
  // A saved or profile reply doesn't say what it answers. Only questions have a title.
  const isQuestion = kind === "question" || Boolean(threadQuery.data?.thread.title);

  const questionQuery = useQuery({
    queryKey: ["forum", "detail", threadId, "question"],
    queryFn: () => getQuestion(threadId),
    enabled: Boolean(threadId) && isQuestion,
  });

  const activeQuery = isQuestion ? questionQuery : threadQuery;
  const thread = isQuestion ? questionQuery.data?.question : threadQuery.data?.thread;

  const zoneRef = useMemo(() => {
    if (!thread) return null;
    const matched = (zonesQuery.data as ZoneView[] | undefined)?.find((z) => z.id === thread.zoneId);
    if (matched) {
      return { id: matched.id, title: matched.title, slug: matched.slug, type: matched.type };
    }
    const pageZone = isQuestion ? questionQuery.data?.pageContext?.zone : threadQuery.data?.adContext?.zone;
    return {
      id: thread.zoneId,
      title: pageZone?.title ?? t(isQuestion ? "type_qa" : "type_chat"),
      slug: pageZone?.slug ?? "",
      type: isQuestion ? ("QA" as const) : ("CHAT" as const),
    };
  }, [isQuestion, questionQuery.data, t, thread, threadQuery.data, zonesQuery.data]);

  const postModel = useMemo(
    () => (thread && zoneRef ? threadViewToPostModel(thread, zoneRef) : null),
    [thread, zoneRef],
  );

  async function handleReply(body: string, attachments: AttachmentInput[]) {
    if (isQuestion) await postQuestionAnswer({ threadId, body, attachments });
    else await postThreadComment({ threadId, body, attachments });
    newest.sent();
    await queryClient.invalidateQueries({ queryKey: ["forum"] });
  }

  const canAcceptBase = Boolean(
    isQuestion && thread && user && user.id === thread.authorId && thread.status === "OPEN",
  );
  const bridge = thread?.coachBridge ?? null;
  const answers = questionQuery.data?.answers ?? [];
  const comments = threadQuery.data?.comments ?? [];

  const replyCount = isQuestion ? answers.length : comments.length;

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <DetailBar title={copy(isQuestion ? "question_title" : "post_title")}
        onMenu={postModel ? () => setMenuOpen(true) : undefined} />

      {!threadId ? (
        <View style={{ padding: space.lg }}>
          <StateView title={t("error_title")} body={t("profile_not_found")} />
        </View>
      ) : activeQuery.isLoading ? (
        <View style={styles.screen}><PostRowSkeleton /></View>
      ) : activeQuery.isError || !postModel ? (
        <View style={{ padding: space.lg }}>
          <StateView
            tone="error"
            title={t("error_title")}
            body={activeQuery.error instanceof ApiClientError ? activeQuery.error.message : common("error_body")}
            actionLabel={t("retry")}
            onAction={() => void activeQuery.refetch()}
          />
        </View>
      ) : (
        <>
          <ScrollView ref={newest.ref} style={styles.screen} contentContainerStyle={{ paddingBottom: space.xl }}
            keyboardShouldPersistTaps="handled" onContentSizeChange={newest.onContentSizeChange}>
            <PostDetail post={postModel} menuOpen={menuOpen} setMenuOpen={setMenuOpen}
              onOpenMember={nav.openMember}
              onOpenZone={nav.openRoom}
              onSelectTag={nav.openTag}
              onDeleted={() => router.back()} />

            {bridge ? (
              <PuhuBand image={art.puhuHappy} text={copy(`bridge_${bridge.intent}`)} action={copy(`bridge_${bridge.intent}_cta`)}
                onPress={() => router.push({
                  pathname: "/(app)/(tabs)/coach",
                  params: { seed: bridge.threadTitle ?? thread?.body.slice(0, 140) ?? "" },
                })} />
            ) : null}

            <AppText accessibilityRole="header" style={styles.heading}>
              {replyCount > 0
                ? copy(isQuestion ? "answers_count" : "comments_count", { count: replyCount })
                : t(isQuestion ? "answers_title" : "comments_title")}
            </AppText>
            {replyCount === 0 ? (
              <AppText tone="secondary" style={styles.empty}>{t(isQuestion ? "answers_empty" : "comments_empty")}</AppText>
            ) : null}
            {isQuestion
              ? answers.map((answer) => (
                <ReplyRow key={answer.id} threadId={threadId} onOpenMember={nav.openMember}
                  reply={{ kind: "answer", item: answer, canAccept: canAcceptBase && !answer.isAccepted && answer.authorId !== user?.id }} />
              ))
              : comments.map((comment) => (
                <ReplyRow key={comment.id} threadId={threadId} onOpenMember={nav.openMember} reply={{ kind: "comment", item: comment }}
                  onOpenReplies={() => router.push({ pathname: "/(app)/community-comment", params: { id: comment.id } })} />
              ))}

            {/* One banner at the end; once the student starts writing it stays gone for the visit. */}
            <View style={styles.ad}>
              <AdBanner
                hidden={composing}
                slot={isQuestion ? "question_end" : "announcement_end"}
                context={
                  isQuestion
                    ? {
                        placement: "community.question.end",
                        questionId: threadId,
                        contentRevision: questionQuery.data?.pageContext?.adContentRevision ?? undefined,
                      }
                    : {
                        placement: "community.announcement.end",
                        threadId,
                        contentRevision: threadQuery.data?.adContext?.contentRevision,
                      }
                }
              />
            </View>
          </ScrollView>
          <ReplyBar key={threadId} placeholder={t(isQuestion ? "answer_placeholder" : "comment_placeholder")}
            submitLabel={t("post_comment_cta")} onSubmit={handleReply} onEditingStart={() => setComposingId(threadId)} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: { fontSize: 15.5, lineHeight: 21, fontWeight: "800", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  empty: { paddingHorizontal: 16 },
  ad: { paddingTop: 16 },
});
