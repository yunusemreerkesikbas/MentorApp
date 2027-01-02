"use client";
import { notifyEconomyChanged } from "@/lib/economy";
import { ChevronDown, MessageSquare, PanelLeft, SquarePen } from "lucide-react";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CoachAccessMode } from "@mentor/types";
import type { CoachActionStatus } from "@mentor/types";
import { ApiClientError } from "@mentor/api-client";
import { useRouter } from "@/i18n/navigation";
import { getForumCoachBridge } from "@/lib/forum";
import { trackCoachEvent } from "@/lib/analytics";
import {
  CoachStreamError,
  fetchCoachAccess,
  removeCoachContextFromUrl,
  resolvePendingCoachContext,
  setCoachMessageFeedback,
  streamCoachMessage,
  streamRegenerate,
} from "@/lib/coach";
import { useCoachAccess } from "./coach-access-shell";
import { useCoachSession } from "./coach-session-context";
import { CoachComposer } from "./coach-composer";
import { CoachEmptyLanding } from "./coach-empty-landing";
import { CoachFollowUpChips } from "./coach-follow-up-chips";
import { CoachHistoryPanel } from "./coach-history-panel";
import { CoachHistorySheet } from "./coach-history-sheet";
import { CoachSettingsWindow } from "./coach-settings-window";
import { CoachStarterChips } from "./coach-starter-chips";
import { CoachQuotaHint } from "./coach-quota-hint";
import { CoachTranscript, type ChatMessage } from "./coach-transcript";

const newId = () => globalThis.crypto.randomUUID();

/** Desktop history rail widths — expanded `w-72`, collapsed icon strip. */
const HISTORY_RAIL_EXPANDED_PX = 288;
const HISTORY_RAIL_COLLAPSED_PX = 52;

/**
 * /coach/chat — history header, empty landing or transcript, sticky composer.
 */
export function CoachChatShell() {
  const tChat = useTranslations("coach.chat");
  const tLanding = useTranslations("coach.landing");
  const tHub = useTranslations("coach.hub");
  const tCoachChat = useTranslations("coach_chat");
  const access = useCoachAccess()!;
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const {
    messages,
    activeConversationId,
    conversationOrigin,
    communitySource,
    historyStatus,
    historyError,
    hasOlderMessages,
    loadingOlderMessages,
    olderMessagesError,
    appendMessage,
    updateMessage,
    removeMessage,
    openConversation,
    retryConversationHistory,
    loadOlderMessages,
    startNewChat,
    adoptConversation,
    setCommunityContext,
    refreshConversations,
  } = useCoachSession();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Counts saves from the settings window, so the landing's preference card asks again. */
  const [profileVersion, setProfileVersion] = useState(0);
  /** Desktop history rail — open by default; phones use the bottom sheet instead. */
  const [railOpen, setRailOpen] = useState(true);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  // Message COUNT only — never coin amounts inside the chat zone (§4 #3). Decremented locally.
  const [remaining, setRemaining] = useState<number | null>(() =>
    access.mode === CoachAccessMode.PREMIUM
      ? (access.dailyMessagesRemaining ?? null)
      : access.mode === CoachAccessMode.COIN
        ? (access.freeCoinMessagesRemainingToday ?? null)
        : null,
  );
  const hasPremiumQuota = access.monthlyMessagesRemaining !== undefined;
  const [quota, setQuota] = useState(access);
  const premiumRemaining = Math.min(
    quota.dailyMessagesRemaining ?? 0,
    quota.monthlyMessagesRemaining ?? 0,
  );

  async function refreshPremiumQuota() {
    if (!hasPremiumQuota) return;
    try {
      const fresh = await fetchCoachAccess();
      if (fresh.monthlyMessagesRemaining !== undefined) setQuota(fresh);
    } catch {
      // A failed hint refresh must not hide a reply or discard a draft.
    }
  }
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null,
  );
  const [chatError, setChatError] = useState<string | null>(null);
  // Ephemeral follow-up chips from the LATEST reply only — never persisted, gone on reload.
  const [followUps, setFollowUps] = useState<string[]>([]);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollToBottomRef = useRef<(() => void) | null>(null);
  const seedAppliedRef = useRef(false);
  const appliedContextMockExamIdRef = useRef<string | null>(null);
  const appliedContextArticleSlugRef = useRef<string | null>(null);
  const appliedContextCommunityThreadIdRef = useRef<string | null>(null);

  const seed = searchParams.get("seed");
  const contextMockExamId = searchParams.get("contextMockExamId");
  const contextArticleSlug = searchParams.get("contextArticleSlug");
  const contextCommunityThreadId = searchParams.get("contextCommunityThreadId");
  // `?c=<id>` opens an existing thread; no param means a fresh chat.
  const routeConversationId = searchParams.get("c");
  const appliedRouteRef = useRef<string | null | undefined>(undefined);

  // React to ROUTE changes only — adopting the id of a freshly created thread must not reset it.
  useEffect(() => {
    if (appliedRouteRef.current === routeConversationId) return;
    appliedRouteRef.current = routeConversationId;
    if (routeConversationId) void openConversation(routeConversationId);
    else startNewChat();
  }, [routeConversationId, openConversation, startNewChat]);

  // A premium review from /analiz starts on its own. Coin and free students still send the seed
  // themselves, so a link never spends a coin by accident.
  const applySeed = useEffectEvent((text: string) => {
    if (
      contextMockExamId &&
      !routeConversationId &&
      access.mode === CoachAccessMode.PREMIUM
    ) {
      void send(text);
      return;
    }
    setInput(text);
    composerRef.current?.focus();
  });

  useEffect(() => {
    if (seedAppliedRef.current || !seed) return;
    seedAppliedRef.current = true;
    applySeed(seed);
  }, [seed]);

  useEffect(() => {
    if (routeConversationId || !contextCommunityThreadId) return;
    let active = true;
    getForumCoachBridge(contextCommunityThreadId)
      .then((source) => {
        if (!active) return;
        setCommunityContext(
          {
            type: "COMMUNITY_THREAD",
            refId: source.threadId,
            meta: { intent: source.intent, tagSlug: source.tag.slug },
          },
          source,
        );
      })
      .catch(() => {
        if (active) setCommunityContext(null, null);
      });
    return () => {
      active = false;
    };
  }, [contextCommunityThreadId, routeConversationId, setCommunityContext]);

  const isEmptyLanding =
    historyStatus !== "loading" &&
    historyStatus !== "error" &&
    messages.length === 0 &&
    !busy;

  // Entering the empty landing clears the scroll-away state — adjust during render, not in an
  // effect (an effect repaints the jump-to-bottom pill for one frame before hiding it).
  const [landingWasEmpty, setLandingWasEmpty] = useState(isEmptyLanding);
  if (landingWasEmpty !== isEmptyLanding) {
    setLandingWasEmpty(isEmptyLanding);
    if (isEmptyLanding) setAwayFromBottom(false);
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setChatError(null);
    setInput("");
    setFollowUps([]);

    const wasNewChat = activeConversationId === null;
    const pendingContextMockExamId = resolvePendingCoachContext(
      contextMockExamId,
      appliedContextMockExamIdRef.current,
    );
    const pendingContextArticleSlug = resolvePendingCoachContext(
      contextArticleSlug,
      appliedContextArticleSlugRef.current,
    );
    const pendingContextCommunityThreadId = wasNewChat
      ? resolvePendingCoachContext(
          contextCommunityThreadId,
          appliedContextCommunityThreadIdRef.current,
        )
      : undefined;
    const clientMessageId = newId();
    const userMessage: ChatMessage = {
      id: clientMessageId,
      role: "user",
      text: trimmed,
    };
    appendMessage(userMessage);

    setBusy(true);
    const coachMessageId = newId();
    let received = "";
    try {
      const {
        reply,
        sources,
        suggestedTask,
        officialCountdown,
        personalization,
        followUps: nextFollowUps,
        conversationId,
        coachMessageId: persistedCoachMessageId,
        model,
        action,
        actionStatus,
      } = await streamCoachMessage(
        trimmed,
        clientMessageId,
        (delta) => {
          if (received === "") {
            setStreamingMessageId(coachMessageId);
            appendMessage({ id: coachMessageId, role: "coach", text: delta });
          } else {
            updateMessage(coachMessageId, { text: received + delta });
          }
          received += delta;
        },
        activeConversationId ?? undefined,
        pendingContextMockExamId,
        pendingContextArticleSlug,
        pendingContextCommunityThreadId,
      );
      // Finalize with the authoritative reply + source chips (covers zero-delta fallbacks too).
      if (received === "") {
        appendMessage({
          id: persistedCoachMessageId ?? coachMessageId,
          role: "coach",
          text: reply,
          sources,
          suggestedTask,
          officialCountdown,
          personalization,
          action,
          actionStatus,
        });
      } else {
        updateMessage(coachMessageId, {
          id: persistedCoachMessageId ?? coachMessageId,
          text: reply,
          sources,
          suggestedTask,
          officialCountdown,
          personalization,
          action,
          actionStatus,
        });
      }
      setFollowUps(nextFollowUps ?? []);
      if (
        personalization?.strategyVersion &&
        personalization.intent &&
        personalization.tone
      ) {
        trackCoachEvent("coach_v2_reply", {
          intent: personalization.intent,
          tone: personalization.tone,
          evidence_types: (personalization.usedEvidence ?? []).map(
            (evidence) => evidence.type,
          ),
        });
      }

      if (
        pendingContextMockExamId ||
        pendingContextArticleSlug ||
        pendingContextCommunityThreadId
      ) {
        if (pendingContextMockExamId) {
          appliedContextMockExamIdRef.current = pendingContextMockExamId;
        }
        if (pendingContextArticleSlug) {
          appliedContextArticleSlugRef.current = pendingContextArticleSlug;
        }
        if (pendingContextCommunityThreadId) {
          appliedContextCommunityThreadIdRef.current = pendingContextCommunityThreadId;
          const analyticsSource =
            communitySource ??
            (await getForumCoachBridge(pendingContextCommunityThreadId).catch(() => null));
          if (
            analyticsSource?.zone.type === "CHAT" ||
            analyticsSource?.zone.type === "QA"
          ) {
            trackCoachEvent("coach_community_message_sent", {
              zone_type: analyticsSource.zone.type,
              intent: analyticsSource.intent,
              access_mode: access.mode,
            });
          }
        }
        window.history.replaceState(
          window.history.state,
          "",
          removeCoachContextFromUrl(window.location.href),
        );
      }

      // A brand-new chat just became a real thread — adopt its id and refresh the list.
      if (wasNewChat) {
        adoptConversation(conversationId);
      }
      void refreshConversations();
      if (!hasPremiumQuota && model !== "verified-content") {
        setRemaining((r) => (r === null ? null : Math.max(0, r - 1)));
      }
    } catch (err) {
      if (received !== "") removeMessage(coachMessageId);
      removeMessage(clientMessageId);
      setInput(trimmed);
      setChatError(
        err instanceof CoachStreamError
          ? tChat("stream_error")
          : err instanceof ApiClientError
            ? err.body.message
            : err instanceof Error
              ? err.message
              : String(err),
      );
    } finally {
      notifyEconomyChanged();
      await refreshPremiumQuota();
      setBusy(false);
      setStreamingMessageId(null);
      composerRef.current?.focus();
    }
  }

  async function regenerate() {
    if (busy || !activeConversationId) return;
    const lastCoach = [...messages].reverse().find((m) => m.role === "coach");
    if (!lastCoach) return;

    setChatError(null);
    setFollowUps([]);
    setBusy(true);
    setStreamingMessageId(lastCoach.id);
    // Old reply stays visible until the first delta; a failure restores this snapshot.
    updateMessage(lastCoach.id, {
      sources: undefined,
      suggestedTask: undefined,
      officialCountdown: undefined,
      personalization: undefined,
      action: undefined,
      actionStatus: undefined,
      feedback: null,
    });
    let received = "";
    try {
      const {
        reply,
        sources,
        suggestedTask,
        officialCountdown,
        personalization,
        followUps: nextFollowUps,
        model,
        action,
        actionStatus,
      } = await streamRegenerate(activeConversationId, (delta) => {
        received += delta;
        updateMessage(lastCoach.id, { text: received });
      });
      updateMessage(lastCoach.id, {
        text: reply,
        sources,
        suggestedTask,
        officialCountdown,
        personalization,
        action,
        actionStatus,
        feedback: null,
      });
      setFollowUps(nextFollowUps ?? []);
      if (!hasPremiumQuota && model !== "verified-content") {
        setRemaining((r) => (r === null ? null : Math.max(0, r - 1)));
      }
    } catch (err) {
      updateMessage(lastCoach.id, {
        text: lastCoach.text,
        sources: lastCoach.sources,
        suggestedTask: lastCoach.suggestedTask,
        officialCountdown: lastCoach.officialCountdown,
        personalization: lastCoach.personalization,
        action: lastCoach.action,
        actionStatus: lastCoach.actionStatus,
        feedback: lastCoach.feedback ?? null,
      });
      setChatError(
        err instanceof CoachStreamError
          ? tChat("stream_error")
          : err instanceof ApiClientError
            ? err.body.message
            : err instanceof Error
              ? err.message
              : String(err),
      );
    } finally {
      notifyEconomyChanged();
      await refreshPremiumQuota();
      setBusy(false);
      setStreamingMessageId(null);
    }
  }

  function rateMessage(id: string, value: 1 | -1 | null) {
    const message = messages.find((m) => m.id === id);
    const previous = message?.feedback ?? null;
    updateMessage(id, { feedback: value }); // optimistic
    if (message?.personalization?.intent && message.personalization.tone) {
      trackCoachEvent("coach_v2_feedback", {
        intent: message.personalization.intent,
        tone: message.personalization.tone,
        feedback: value === 1 ? "UP" : value === -1 ? "DOWN" : "CLEARED",
      });
    }
    void setCoachMessageFeedback(id, value).catch(() => {
      updateMessage(id, { feedback: previous }); // revert on failure
    });
  }

  function updateActionStatus(id: string, status: CoachActionStatus) {
    updateMessage(id, { actionStatus: status });
    void refreshConversations();
  }

  const historyBlocked =
    routeConversationId !== null && historyStatus !== "ready";

  function handleNewChat() {
    startNewChat();
    router.replace("/coach/chat");
  }

  function handleSeed(text: string) {
    setInput(text);
    composerRef.current?.focus();
  }

  const headerMotion = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.3, ease: "easeOut" as const },
        },
      };

  const railTransition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const };

  const railIconBtn =
    "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none";

  return (
    <div className="relative flex h-[calc(100dvh-4rem-80px-env(safe-area-inset-bottom))] w-full overflow-hidden bg-[var(--color-bg)] lg:h-screen lg:max-h-none">
      <motion.aside
        className="relative z-[1] hidden h-full shrink-0 overflow-hidden border-r bg-[color-mix(in_srgb,var(--color-surface)_85%,transparent)] backdrop-blur-md lg:flex lg:flex-col"
        style={{
          borderColor: "color-mix(in srgb, var(--color-main) 8%, transparent)",
        }}
        initial={false}
        animate={{
          width: railOpen
            ? HISTORY_RAIL_EXPANDED_PX
            : HISTORY_RAIL_COLLAPSED_PX,
        }}
        transition={railTransition}
        aria-label={tLanding("history_title")}
        data-testid="coach-history-rail"
      >
        {/* Collapsed icon strip — ChatGPT-style narrow rail */}
        <div
          className="absolute inset-y-0 left-0 flex w-[52px] flex-col items-center gap-1 px-1.5 pt-3 transition-opacity"
          style={{
            opacity: railOpen ? 0 : 1,
            pointerEvents: railOpen ? "none" : "auto",
            transitionDuration: reduceMotion ? "0ms" : "180ms",
          }}
          aria-hidden={railOpen}
          data-testid="coach-history-rail-collapsed"
        >
          <button
            type="button"
            onClick={() => setRailOpen(true)}
            className={railIconBtn}
            aria-label={tLanding("history_open")}
            data-testid="coach-history-expand"
          >
            <PanelLeft
              className="size-5"
              style={{ color: "var(--color-main)" }}
              strokeWidth={2.25}
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            className={railIconBtn}
            aria-label={tHub("new_chat")}
            data-testid="coach-history-rail-new-chat"
          >
            <SquarePen
              className="size-[18px]"
              style={{ color: "var(--color-main)" }}
              strokeWidth={2.1}
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={() => setRailOpen(true)}
            className={railIconBtn}
            aria-label={tLanding("history_title")}
            data-testid="coach-history-rail-chats"
          >
            <MessageSquare
              className="size-5"
              style={{ color: "var(--color-main)" }}
              strokeWidth={2.25}
              aria-hidden
            />
          </button>
        </div>

        {/* Expanded history panel */}
        <div
          className="flex h-full w-72 min-w-72 flex-col transition-opacity"
          style={{
            opacity: railOpen ? 1 : 0,
            pointerEvents: railOpen ? "auto" : "none",
            transitionDuration: reduceMotion ? "0ms" : "180ms",
          }}
          aria-hidden={!railOpen}
        >
          <CoachHistoryPanel
            onCollapse={() => setRailOpen(false)}
            onNewChat={handleNewChat}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
      </motion.aside>

      <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col">
        <motion.header
          className="relative z-[1] mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 px-5 pt-4 pb-1 lg:hidden"
          {...headerMotion}
        >
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-surface)_90%,transparent)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 motion-reduce:transition-none"
            aria-label={tLanding("history_open")}
            data-testid="coach-history-open"
          >
            <PanelLeft
              className="size-5"
              style={{ color: "var(--color-main)" }}
              strokeWidth={2.25}
              aria-hidden
            />
          </button>
        </motion.header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Soft top edge fade — same idea as expandable bubble “show more” veil. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-10 bg-gradient-to-b from-[var(--color-bg)] to-transparent"
          />
          <CoachTranscript
            messages={messages}
            busy={busy}
            error={chatError}
            emptyContent={<CoachEmptyLanding profileVersion={profileVersion} />}
            onFeedback={rateMessage}
            onRegenerate={
              activeConversationId ? () => void regenerate() : undefined
            }
            onActionStatusChange={updateActionStatus}
            streamingMessageId={streamingMessageId}
            conversationOrigin={conversationOrigin}
            communitySource={communitySource}
            activeConversationId={activeConversationId}
            historyStatus={historyStatus}
            historyError={historyError}
            hasOlderMessages={hasOlderMessages}
            loadingOlderMessages={loadingOlderMessages}
            olderMessagesError={olderMessagesError}
            onRetryHistory={() => void retryConversationHistory()}
            onNewChat={handleNewChat}
            onLoadOlder={loadOlderMessages}
            onAwayFromBottomChange={setAwayFromBottom}
            scrollToBottomRef={scrollToBottomRef}
          />
        </div>

        <div className="relative z-[1] mx-auto w-full max-w-2xl shrink-0">
          <AnimatePresence>
            {awayFromBottom && !isEmptyLanding ? (
              <motion.button
                key="coach-scroll-to-bottom"
                type="button"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 8 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                }
                onClick={() => scrollToBottomRef.current?.()}
                aria-label={tCoachChat("scroll_to_bottom")}
                data-testid="coach-scroll-to-bottom"
                className="absolute bottom-full left-1/2 z-20 mb-5 inline-flex size-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-surface)_90%,transparent)] shadow-[var(--shadow-card)] backdrop-blur-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none"
                style={{
                  border:
                    "1px solid color-mix(in srgb, var(--color-main) 8%, transparent)",
                }}
              >
                <ChevronDown
                  className="size-4"
                  style={{ color: "var(--color-main)" }}
                  strokeWidth={2.25}
                  aria-hidden
                />
              </motion.button>
            ) : null}
          </AnimatePresence>
          {isEmptyLanding ? (
            <div className="px-5 pb-2">
              <CoachStarterChips onSeed={handleSeed} />
            </div>
          ) : !busy && followUps.length > 0 ? (
            <div className="px-5 pb-2">
              <CoachFollowUpChips questions={followUps} onSeed={handleSeed} />
            </div>
          ) : null}
          <CoachQuotaHint
            remaining={hasPremiumQuota ? premiumRemaining : remaining}
            retryAt={hasPremiumQuota ? quota.retryAt : undefined}
            premium={hasPremiumQuota}
          />
          <CoachComposer
            ref={composerRef}
            value={input}
            onChange={setInput}
            onSend={() => void send(input)}
            busy={busy}
            disabled={historyBlocked}
          />
        </div>
      </div>

      {/* Here, not inside the rail or the sheet: their blur and transform would trap a fixed child. */}
      <AnimatePresence>
        {historyOpen ? (
          <CoachHistorySheet
            key="history"
            onClose={() => setHistoryOpen(false)}
            onNewChat={handleNewChat}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : null}
        {settingsOpen ? (
          <CoachSettingsWindow
            key="settings"
            onClose={() => setSettingsOpen(false)}
            onProfileSaved={() => setProfileVersion((version) => version + 1)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
