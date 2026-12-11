import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View, type TextInput } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import { colors, colorsDark } from "@mentor/ui/tokens";
import { CoachCommunitySource } from "../../../components/coach/coach-community-source.js";
import { CoachTranscript, type LiveCoachReply } from "../../../components/coach/coach-transcript.js";
import { CoachComposer, CoachHistoryButton, CoachHistorySheet, CoachWelcome } from "../../../components/coach/coach-chat-chrome.js";
import { useKeyboardOpen } from "../../../components/navigation/role-tab-bar.js";
import {
  Chip,
  ScreenLoadingSkeleton,
  StateView,
} from "../../../components/ui/index.js";
import {
  fetchCoachAccess,
  fetchCoachProfile,
  listCoachConversations,
} from "../../../lib/coach-api.js";
import { afterConversationDelete, communityPlanTarget, mergeCoachMessagePages, openCoachChat, restoreDraft, settleAfterReply, type CoachChatRoute } from "../../../lib/coach-chat-state.js";
import { coachComposerAccess } from "../../../lib/coach-composer-access.js";
import { coachMessageHistory } from "../../../lib/coach-message-history.js";
import { getForumCoachBridge } from "../../../lib/forum-api.js";
import { haptics } from "../../../lib/haptics.js";
import { cardShadow, tabBarClearance } from "../../../lib/layout.js";
import { CoachStreamError, streamCoachMessage, streamRegenerate } from "../../../lib/coach-stream.js";
import { useAuth } from "../../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { usePaywall } from "../../../components/premium/use-paywall.js";
import { premiumEn } from "../../../i18n/premium-en.js";
import { premiumTr } from "../../../i18n/premium-tr.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export default function CoachScreen() {
  const entry = useLocalSearchParams<CoachChatRoute>();
  const { status } = useAuth();
  if (status !== "authenticated") return <ScreenLoadingSkeleton />;

  return (
    <CoachChat
      key={JSON.stringify([entry.seed, entry.contextMockExamId, entry.contextArticleSlug, entry.contextCommunityThreadId])}
      entry={entry}
    />
  );
}

function CoachChat({ entry }: { entry: CoachChatRoute }) {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { mode, palette, space } = useThemeTokens();
  const t = useTranslations("coach");
  const tCommon = useTranslations("common");
  const tPuhu = useTranslations("puhu");

  const [chat, setChat] = useState(() => openCoachChat(entry));
  const [sending, setSending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ephemeralFollowUps, setEphemeralFollowUps] = useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  // The reply being written: `user` is the sent text (null on regenerate), `replacing` the reply it rewrites.
  const [live, setLive] = useState<LiveCoachReply | null>(null);
  const keyboardOpen = useKeyboardOpen();
  const composerInput = useRef<ComponentRef<typeof TextInput>>(null);

  const accessQuery = useQuery({
    queryKey: ["coach", "access"],
    queryFn: fetchCoachAccess,
  });

  const conversationsQuery = useQuery({
    queryKey: ["coach", "conversations"],
    queryFn: () => listCoachConversations(10),
  });

  const profileQuery = useQuery({ queryKey: ["coach", "profile"], queryFn: fetchCoachProfile });

  const resolvedConversationId = chat.conversationId === undefined
    ? conversationsQuery.data?.[0]?.id ?? null
    : chat.conversationId;

  const messagesQuery = useInfiniteQuery(coachMessageHistory(resolvedConversationId));
  const pages = messagesQuery.data?.pages;
  const messages = useMemo(() => mergeCoachMessagePages(pages ?? []), [pages]);
  const latestPage = pages?.[0];
  const transcriptError = messagesQuery.isLoadingError || (chat.conversationId === undefined && conversationsQuery.isLoadingError);

  const { canChat, remaining, notice } = coachComposerAccess(accessQuery.data);
  const paywall = usePaywall();
  const { locale } = useLocale();
  const upgrade = !canChat && accessQuery.data?.reason === "PAYMENT_PREMIUM_REQUIRED" && paywall.canSell
    ? { label: (locale === "en" ? premiumEn : premiumTr).coachUpgrade, onPress: () => paywall.open("coach.chat") }
    : undefined;
  // A new chat from a community question reads the bridge; an existing thread carries its source.
  const pendingThreadId = chat.context.contextCommunityThreadId;
  const bridgeQuery = useQuery({
    queryKey: ["forum", "coach-bridge", pendingThreadId],
    queryFn: () => getForumCoachBridge(pendingThreadId!),
    enabled: Boolean(pendingThreadId),
    retry: false,
  });
  const bridgeFailed = bridgeQuery.isError;
  useEffect(() => {
    // Web: a bridge the student can no longer read drops the context instead of sending it.
    if (bridgeFailed) setChat(({ context: { contextCommunityThreadId: _dropped, ...context }, ...current }) => ({ ...current, context }));
  }, [bridgeFailed]);
  const communityCard = pendingThreadId
    ? bridgeQuery.data ? { source: bridgeQuery.data } : null
    : latestPage?.origin ? { source: latestPage.communitySource } : null;
  const communityConversationId = communityPlanTarget(latestPage, resolvedConversationId);

  const lastCoachId = messages.find((message) => message.role !== "USER")?.id ?? null;
  const isInitialLoading = !live && (
    profileQuery.isPending ||
    (chat.conversationId === undefined && conversationsQuery.isPending) ||
    (Boolean(resolvedConversationId) && messagesQuery.isPending));

  const refreshCoach = useCallback(async (targetId?: string | null) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["coach", "access"] }),
      queryClient.invalidateQueries({ queryKey: ["coach", "conversations"] }),
      ...(targetId
        ? [
            queryClient.invalidateQueries({
              queryKey: ["coach", "messages", targetId],
            }),
          ]
        : []),
      queryClient.invalidateQueries({ queryKey: ["coaching", "today"] }),
      queryClient.invalidateQueries({ queryKey: ["economy", "balance"] }),
      queryClient.invalidateQueries({ queryKey: ["plan-tasks"] }),
    ]);
  }, [queryClient]);
  const refreshActions = useCallback(() => { void refreshCoach(resolvedConversationId); }, [refreshCoach, resolvedConversationId]);
  const saveFeedbackInHistory = useCallback((id: string, feedback: number | null) => {
    queryClient.setQueryData(coachMessageHistory(resolvedConversationId).queryKey, (history) => history && ({
      ...history,
      pages: history.pages.map((page) => ({
        ...page,
        items: page.items.map((message) => message.id === id ? { ...message, feedback } : message),
      })),
    }));
  }, [queryClient, resolvedConversationId]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? chat.draft).trim();
    if (!text || sending || !canChat) return;
    setSending(true);
    setErrorMessage(null);
    haptics.selection();
    setLive({ user: text, coach: "" });
    setEphemeralFollowUps([]);
    // The text now lives in the sent bubble only (web), and comes back if the send fails.
    setChat((current) => ({ ...current, draft: "" }));
    try {
      const reply = await streamCoachMessage({
        message: text,
        conversationId: resolvedConversationId ?? undefined,
        ...chat.context,
      }, (delta) => setLive((current) => current && { ...current, coach: current.coach + delta }));
      await settleReply(reply.conversationId);
      setChat(openCoachChat({}, reply.conversationId));
      setEphemeralFollowUps(reply.followUps ?? []);
      haptics.success();
    } catch (err) {
      setChat((current) => ({ ...current, draft: restoreDraft(current.draft, text) }));
      setErrorMessage(streamFailure(err));
      void refreshAfterFailure();
    } finally {
      setLive(null);
      setSending(false);
    }
  };

  const handleRegenerate = async () => {
    if (sending || !resolvedConversationId || !lastCoachId) return;
    setSending(true);
    setErrorMessage(null);
    setEphemeralFollowUps([]);
    setLive({ user: null, coach: "", replacing: lastCoachId });
    try {
      const reply = await streamRegenerate(resolvedConversationId,
        (delta) => setLive((current) => current && { ...current, coach: current.coach + delta }));
      await settleReply(reply.conversationId);
      setEphemeralFollowUps(reply.followUps ?? []);
    } catch (err) {
      setErrorMessage(streamFailure(err));
      void refreshAfterFailure();
    } finally {
      setLive(null);
      setSending(false);
    }
  };

  // The saved rows are in the cache before the live bubble goes, so the reply never blinks out.
  const settleReply = (conversationId: string) => settleAfterReply(
    async () => {
      const history = coachMessageHistory(conversationId);
      await queryClient.cancelQueries({ queryKey: history.queryKey, exact: true });
      await queryClient.fetchInfiniteQuery({ ...history, staleTime: 0 });
    },
    () => refreshCoach(),
  );

  // A broken stream may already have used quota or Coin (web refreshPremiumQuota + notifyEconomyChanged).
  const refreshAfterFailure = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["coach", "access"] }),
    queryClient.invalidateQueries({ queryKey: ["economy", "balance"] }),
  ]).catch(() => undefined);

  const streamFailure = (err: unknown) => err instanceof CoachStreamError
    ? tPuhu("streamError")
    : err instanceof ApiClientError ? err.body.message : tCommon("error_body");

  const handleDeleted = (deletedId: string) => {
    queryClient.removeQueries({ queryKey: ["coach", "messages", deletedId] });
    if (afterConversationDelete(deletedId, resolvedConversationId) === "reset") {
      setChat(openCoachChat({}, null));
      setEphemeralFollowUps([]);
      setErrorMessage(null);
    }
  };

  const selectConversation = (conversationId: string | null) => {
    if (sending || (conversationId !== null && conversationId === resolvedConversationId)) return;
    setChat(openCoachChat({}, conversationId));
    setEphemeralFollowUps([]);
    setErrorMessage(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: mode === "dark" ? colorsDark.bg : colors.bg }}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xs }}>
        <CoachHistoryButton onPress={() => setHistoryOpen(true)} />
        {communityCard ? <View style={{ marginTop: space.sm }}><CoachCommunitySource source={communityCard.source} /></View> : null}
      </View>
      {isInitialLoading ? (
        <View style={{ flex: 1, overflow: "hidden" }}>
          <ScreenLoadingSkeleton />
        </View>
      ) : transcriptError ? (
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: space.lg }}>
          <StateView
            title={tCommon("error_title")}
            body={tCommon("error_body")}
            actionLabel={tCommon("retry")}
            onAction={() => void (messagesQuery.isLoadingError ? messagesQuery.refetch() : conversationsQuery.refetch())}
            tone="error"
          />
        </View>
      ) : messages.length === 0 && !live ? (
        <CoachWelcome compact={Boolean(communityCard)} />
      ) : (
        <CoachTranscript
          key={resolvedConversationId ?? "new"}
          messages={messages}
          live={live}
          lastCoachId={lastCoachId}
          busy={sending}
          communityConversationId={communityConversationId}
          hasOlder={messagesQuery.hasNextPage}
          loadingOlder={messagesQuery.isFetchingNextPage}
          olderError={messagesQuery.isFetchNextPageError}
          historyBusy={messagesQuery.isFetching}
          onLoadOlder={() => { void messagesQuery.fetchNextPage({ cancelRefetch: false }); }}
          onRegenerate={() => { void handleRegenerate(); }}
          onFeedbackSaved={saveFeedbackInHistory}
          onActionMutated={refreshActions}
        />
      )}
      <View style={{ paddingBottom: keyboardOpen ? space.xs : tabBarClearance(insets.bottom) - space.md }}>
        <CoachComposer inputRef={composerInput} value={chat.draft} busy={sending} canChat={canChat} historyBlocked={isInitialLoading || transcriptError} error={errorMessage} keyboardOpen={keyboardOpen}
          remaining={remaining} accessNotice={notice} upgrade={upgrade}
          onChange={(draft) => setChat((current) => ({ ...current, draft }))} onSend={() => void handleSend()}>
          {!isInitialLoading && !live &&
          !transcriptError &&
          (profileQuery.data?.calibrationStatus === "COMPLETED" ||
            profileQuery.data?.calibrationStatus === "SKIPPED") ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.sm, paddingBottom: space.sm }}>
              {(messages.length === 0
                ? [t("starter_plan"), t("starter_focus"), t("starter_exam")]
                : ephemeralFollowUps).map((prompt) => <Chip key={prompt} label={prompt}
                  onPress={() => {
                    setChat((current) => ({ ...current, draft: prompt }));
                    if (canChat) composerInput.current?.focus();
                  }}
                  style={[cardShadow, { backgroundColor: palette.surface, borderColor: palette.playLine, borderWidth: StyleSheet.hairlineWidth }]} />)}
            </View>
          ) : null}
        </CoachComposer>
      </View>
      {historyOpen ? <CoachHistorySheet open conversations={conversationsQuery.data ?? []}
        selectedId={resolvedConversationId} onSelect={selectConversation} onDeleted={handleDeleted} onClose={() => setHistoryOpen(false)} /> : null}
    </View>
  );
}
