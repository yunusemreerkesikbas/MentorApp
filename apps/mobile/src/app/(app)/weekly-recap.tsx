import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { ApiClientError } from "@mentor/api-client";
import { ExamType, type WeeklyRecapOfferDto, type WeeklyRecapReportDto, type WeeklyReviewDto } from "@mentor/types";
import { usePaywall } from "../../components/premium/use-paywall.js";
import { RecapAccessCard } from "../../components/recap/recap-access-card.js";
import { RecapDeepAnalysis } from "../../components/recap/recap-deep-analysis.js";
import { recapArchiveOfferAllowed, recapOpenStep, resolveRecapExam } from "../../components/recap/recap-flow.js";
import { RecapMessageState } from "../../components/recap/recap-message-state.js";
import { RecapStory } from "../../components/recap/recap-story.js";
import { Button } from "../../components/ui/button.js";
import { Skeleton } from "../../components/ui/skeleton.js";
import {
  fetchOwnedWeeklyRecap,
  fetchWeeklyRecapOffer,
  fetchWeeklyReview,
  openWeeklyRecap,
} from "../../lib/coaching-api.js";
import { fetchExamTaxonomy } from "../../lib/analysis-api.js";
import { haptics } from "../../lib/haptics.js";
import { apiErrorCode } from "../../lib/plan-view.js";
import { markRecapOpened } from "../../lib/recap-opened.js";
import { newRequestId } from "../../lib/request-id.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "offer"; offer: WeeklyRecapOfferDto }
  | { kind: "story"; review: WeeklyReviewDto; examId: string; report?: WeeklyRecapReportDto };

/**
 * The access card opens one report with two views. A free recap still has its usual story.
 */
export default function WeeklyRecapScreen() {
  const { examId, weekStart, view, reportId, archive } = useLocalSearchParams<{
    examId?: string; weekStart?: string; view?: string; reportId?: string; archive?: string;
  }>();
  const recovering = archive === "1";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const paywall = usePaywall();
  const navigation = useNavigation();
  const { status, user } = useAuth();
  const examType = user?.examType ?? ExamType.YKS;
  const examVariant = user?.examVariant ?? null;
  const t = useTranslations("recap");
  const { palette } = useThemeTokens();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const message = useCallback(
    (cause: unknown) => (cause instanceof ApiClientError
      ? cause.message
      : t(recovering ? "archive_unavailable" : "load_error")),
    [recovering, t],
  );
  const loadOffer = useCallback(async (exam: string, week?: string) => {
    const offer = await fetchWeeklyRecapOffer(exam, week);
    if (recovering && !recapArchiveOfferAllowed(offer)) throw new Error(t("archive_unavailable"));
    return offer;
  }, [recovering, t]);
  const exit = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/analysis" as never);
  };

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    setState({ kind: "loading" });
    void (async () => {
      try {
        if (typeof reportId === "string" && reportId) {
          const report = await fetchOwnedWeeklyRecap(reportId);
          if (!cancelled) setState({ kind: "story", review: report.review, examId: report.examId, report });
          return;
        }
        if (recovering && typeof weekStart !== "string") throw new Error(t("load_error"));
        const exam = await resolveRecapExam(typeof examId === "string" ? examId : undefined,
          async () => (await fetchExamTaxonomy(examType, examVariant)).exam.id);
        const offer = await loadOffer(exam, weekStart);
        if (recovering && offer.reportId) {
          const report = await fetchOwnedWeeklyRecap(offer.reportId);
          if (!cancelled) setState({ kind: "story", review: report.review, examId: report.examId, report });
          return;
        }
        if (offer.enabled) {
          if (!cancelled) setState({ kind: "offer", offer });
          return;
        }
        const review = await fetchWeeklyReview(exam);
        if (!cancelled) setState({ kind: "story", review, examId: exam });
      } catch (cause) {
        if (!cancelled) setState({ kind: "error", message: message(cause) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, examId, examType, examVariant, weekStart, reportId, recovering, attempt, loadOffer, message, t]);

  // Coin earned elsewhere or a membership bought on the web: the offer catches up on return.
  const shown = state.kind === "offer" ? state.offer : null;
  const shownExam = shown?.examId;
  const shownWeek = shown?.weekStart;
  // Only the newest offer request may write: a slow older answer must not undo a fresher balance.
  const offerSeq = useRef(0);
  // A rewarded ad paid Coin, the app came back, or the screen regained focus: re-read the offer.
  // ponytail: a failed refetch keeps the shown offer; opening re-quotes on the server anyway.
  const refreshShownOffer = useCallback(() => {
    if (!shownExam || !shownWeek) return;
    const seq = ++offerSeq.current;
    void loadOffer(shownExam, shownWeek)
      .then((offer) => {
        if (seq === offerSeq.current) setState((now) => (now.kind === "offer" ? { kind: "offer", offer } : now));
      })
      .catch(() => undefined);
  }, [shownExam, shownWeek, loadOffer]);

  useEffect(() => {
    if (!shownExam || !shownWeek || busy) return;
    const refresh = refreshShownOffer;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") refresh();
    });
    // Back from the in-app Premium screen: a purchase there changes the offer too.
    const unfocus = navigation.addListener("focus", refresh);
    return () => {
      subscription.remove();
      unfocus();
    };
  }, [shownExam, shownWeek, busy, refreshShownOffer, navigation]);

  // The panel card turns into "watch again" once a READY story has loaded.
  const storyStart =
    state.kind === "story" && state.review.recap.status === "READY"
      ? state.review.period.startDate
      : null;
  useEffect(() => {
    if (storyStart) markRecapOpened(storyStart);
  }, [storyStart]);

  const read = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const report = await fetchOwnedWeeklyRecap(id);
      setState({ kind: "story", review: report.review, examId: report.examId, report });
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  };

  const open = async () => {
    if (state.kind !== "offer" || busy) return;
    const { offer } = state;
    const step = recapOpenStep(offer, armed);
    if (step === "read" && offer.reportId) {
      await read(offer.reportId);
      return;
    }
    if (step === "confirm") {
      setArmed(true);
      return;
    }
    if (offer.mode === "NONE") return;
    setBusy(true);
    setError(null);
    try {
      const report = await openWeeklyRecap({
        examId: offer.examId,
        weekStart: offer.weekStart,
        source: offer.mode,
        expectedCost: offer.cost,
        clientRequestId: newRequestId(),
      });
      haptics.success();
      void queryClient.invalidateQueries({ queryKey: ["economy"] });
      void queryClient.invalidateQueries({ queryKey: ["weekly-recap-archive"] });
      setState({ kind: "story", review: report.review, examId: report.examId, report });
    } catch (cause) {
      // A Premium open whose membership has lapsed: the web sends the student to the paywall.
      // The cached subscription may still say Premium, so the store is asked again first.
      const sold = apiErrorCode(cause) === "PAYMENT_PREMIUM_REQUIRED" && (await paywall.recheck("deep.analysis"));
      if (!sold) setError(message(cause));
      const seq = ++offerSeq.current;
      try {
        const fresh = await loadOffer(offer.examId, offer.weekStart);
        if (seq === offerSeq.current) setState({ kind: "offer", offer: fresh });
      } catch (refreshError) {
        if (seq === offerSeq.current) setState({ kind: "error", message: message(refreshError) });
      }
    } finally {
      setBusy(false);
      setArmed(false);
    }
  };

  const reload = async () => {
    if (state.kind !== "offer") return;
    setBusy(true);
    setError(null);
    setArmed(false);
    const seq = ++offerSeq.current;
    try {
      const fresh = await loadOffer(state.offer.examId, state.offer.weekStart);
      if (seq === offerSeq.current) setState({ kind: "offer", offer: fresh });
    } catch (cause) {
      if (seq === offerSeq.current) setError(message(cause));
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "error") {
    return (
      <RecapMessageState
        title={t("error_title")}
        message={state.message}
        actions={[{ label: t("error_retry"), onPress: () => setAttempt((value) => value + 1) }]}
        onExit={exit}
      />
    );
  }

  if (state.kind === "story") {
    if (state.review.recap.status !== "READY") {
      return (
        <RecapMessageState
          title={t("empty_title")}
          message={state.review.recap.closingMessage}
          actions={[
            { label: t("empty_plan"), onPress: () => router.replace("/plan" as never) },
            {
              label: t("empty_start_session"),
              variant: "secondary",
              onPress: () => router.replace("/(app)/study-session" as never),
            },
          ]}
          onExit={exit}
        />
      );
    }
    if (view === "analysis" && state.report) {
      return (
        <RecapDeepAnalysis
          report={state.report}
          onStory={() => router.setParams({ view: "story" })}
          onExit={exit}
          onPlan={(date) => router.push({ pathname: "/plan" as never, params: { date } })}
        />
      );
    }
    return (
      <RecapStory
        review={state.review}
        examId={state.examId}
        narration={state.report?.narration?.narration}
        onOpenAnalysis={state.report ? () => router.setParams({ view: "analysis" }) : undefined}
        onExit={exit}
        onAddPlan={(task) => router.replace({
          pathname: "/plan" as never,
          params: { add: "1", title: task.title, ...(task.subject ? { subject: task.subject } : {}) },
        })}
      />
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: palette.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 },
      ]}
    >
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("close")}
          onPress={exit}
          hitSlop={8}
          style={[styles.close, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={palette.main} strokeWidth={2.25} strokeLinecap="round">
            <Path d="M18 6 6 18M6 6l12 12" />
          </Svg>
        </Pressable>
      </View>
      {state.kind === "loading" ? (
        <View accessible accessibilityLabel={t("loading")} style={styles.skeleton}>
          <Skeleton height={520} />
          <Skeleton height={128} />
        </View>
      ) : (
        <RecapAccessCard
          offer={state.offer}
          busy={busy}
          armed={armed}
          error={error}
          onOpen={() => void open()}
          onCancel={() => setArmed(false)}
          onRetry={() => void reload()}
          onRewarded={refreshShownOffer}
        />
      )}
      {state.kind === "offer" && !recovering ? (
        <Button
          variant="secondary"
          label={t("archive_title")}
          disabled={busy}
          onPress={() => router.push("/(app)/weekly-recap/archive" as never)}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
  bar: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  skeleton: {
    gap: 16,
  },
});
