import { useCallback, useEffect, useRef, useState } from "react";
import { Share } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type {
  MentorshipWeeklyReportListItemDto,
  MentorshipWeeklyReportPreviewDto,
} from "@mentor/types";
import { haptics } from "../../../lib/haptics.js";
import {
  extractMentorshipError,
  formatWeeklyReportShareText,
} from "../../../lib/mentorship-view.js";
import {
  fetchWeeklyReportArchive,
  fetchWeeklyReportPreview,
  fetchWeeklyReportShare,
  finalizeWeeklyReport,
  readWeeklyReportBrief,
  requestWeeklyReportBrief,
  shiftWeekStart,
} from "../../../lib/mentorship-weekly-reports-api.js";
import { newRequestId } from "../../../lib/request-id.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useToast } from "../../../providers/toast-provider.js";

export function useCoachWeeklyReport(studentId: string) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const { locale } = useLocale();
  const toast = useToast();
  const [preview, setPreview] = useState<MentorshipWeeklyReportPreviewDto | null>(null);
  const [archive, setArchive] = useState<MentorshipWeeklyReportListItemDto[]>([]);
  const [latestWeek, setLatestWeek] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "disabled" | "failed">("loading");
  const [busy, setBusy] = useState(false);
  const [coachContext, setCoachContext] = useState("");
  const [evaluation, setEvaluation] = useState("");
  const opRef = useRef<{ key: string; id: string } | null>(null);

  const loadInitial = useCallback(async () => {
    setStatus("loading");
    try {
      const [nextPreview, nextArchive] = await Promise.all([
        fetchWeeklyReportPreview(studentId),
        fetchWeeklyReportArchive(studentId),
      ]);
      setPreview(nextPreview);
      setArchive(nextArchive.items);
      setLatestWeek((cur) => cur ?? nextPreview.snapshot.period.startDate);
      setCoachContext(nextPreview.coachContext ?? "");
      setStatus("ready");
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        err.body.code === "MENTORSHIP_WEEKLY_REPORT_DISABLED"
      ) {
        setStatus("disabled");
        return;
      }
      setStatus("failed");
    }
  }, [studentId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!preview || preview.status !== "BRIEF_PENDING") return;
    let cancelled = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const next = await readWeeklyReportBrief(
          studentId,
          preview.snapshot.period.startDate,
        );
        if (cancelled) return;
        failures = 0;
        setPreview(next);
        if (next.status === "BRIEF_PENDING") {
          timer = setTimeout(() => void poll(), 2000);
        }
      } catch (err) {
        if (cancelled) return;
        if (failures === 0) toast.show(extractMentorshipError(err, tCommon("error_body")));
        failures += 1;
        timer = setTimeout(
          () => void poll(),
          2000 * 2 ** Math.min(failures, 4),
        );
      }
    };
    timer = setTimeout(() => void poll(), 2000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [preview, studentId, toast, tCommon]);

  async function moveWeek(offset: number) {
    if (!preview || busy) return;
    setBusy(true);
    setEvaluation("");
    try {
      const next = await fetchWeeklyReportPreview(
        studentId,
        shiftWeekStart(preview.snapshot.period.startDate, offset),
      );
      setPreview(next);
      setCoachContext(next.coachContext ?? "");
    } catch (err) {
      toast.show(extractMentorshipError(err, tCommon("error_body")));
    } finally {
      setBusy(false);
    }
  }

  async function reloadAfterConflict() {
    if (!preview) return;
    const next = await fetchWeeklyReportPreview(
      studentId,
      preview.snapshot.period.startDate,
    );
    setPreview(next);
    toast.show(t("weekly_report_preview_changed"));
  }

  async function handleGenerateBrief() {
    if (!preview || busy) return;
    setBusy(true);
    try {
      const next = await requestWeeklyReportBrief(
        studentId,
        preview.snapshot.period.startDate,
        preview.sourceFingerprint,
        coachContext.trim() || undefined,
      );
      setPreview(next);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        await reloadAfterConflict();
      } else {
        toast.show(extractMentorshipError(err, tCommon("error_body")));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleFinalize() {
    if (!preview || busy) return;
    const replaces = archive.find(
      (item) => item.period.startDate === preview.snapshot.period.startDate,
    );
    const key = JSON.stringify([
      preview.sourceFingerprint,
      evaluation.trim(),
      replaces?.id ?? null,
    ]);
    if (opRef.current?.key !== key) {
      opRef.current = { key, id: newRequestId() };
    }
    setBusy(true);
    try {
      await finalizeWeeklyReport(studentId, {
        weekStart: preview.snapshot.period.startDate,
        sourceFingerprint: preview.sourceFingerprint,
        operationId: opRef.current.id,
        coachEvaluation: evaluation.trim() || null,
        replacesId: replaces?.id ?? null,
      });
      void haptics.success();
      opRef.current = null;
      setArchive((await fetchWeeklyReportArchive(studentId)).items);
      toast.show(t("weekly_report_finalized"));
    } catch (err) {
      void haptics.error();
      if (err instanceof ApiClientError && err.status === 409) {
        await reloadAfterConflict();
      } else {
        toast.show(extractMentorshipError(err, tCommon("error_body")));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleShareReport(reportId: string) {
    try {
      const share = await fetchWeeklyReportShare(studentId, reportId);
      const message = formatWeeklyReportShareText(
        share,
        {
          header: (args) => t("weekly_share_header", args),
          focusLine: (args) => t("weekly_share_focus", args),
          activeDaysLine: (args) => t("weekly_share_active_days", args),
          tasksLine: (args) => t("weekly_share_tasks", args),
          mockLine: (args) => t("weekly_share_mock", args),
          evaluationHeading: t("weekly_report_share_title"),
        },
        locale,
      );
      await Share.share({ message });
    } catch (err) {
      toast.show(extractMentorshipError(err, tCommon("error_body")));
    }
  }

  return {
    preview, archive, latestWeek, status, busy, coachContext, evaluation, setCoachContext,
    setEvaluation, loadInitial, moveWeek, handleGenerateBrief, handleFinalize, handleShareReport,
  };
}
