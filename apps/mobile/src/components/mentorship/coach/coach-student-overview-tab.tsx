import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MENTORSHIP_COACH_NOTE_MAX } from "@mentor/validation";
import type {
  MentorshipBriefDto,
  MentorshipBriefHistoryItemDto,
  MentorshipStudentReportDto,
} from "@mentor/types";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { haptics } from "../../../lib/haptics.js";
import {
  fetchBriefHistory,
  generateStudentBrief,
  setCoachNote,
} from "../../../lib/mentorship-api.js";
import { extractMentorshipError } from "../../../lib/mentorship-view.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { useToast } from "../../../providers/toast-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText, Button, TextField } from "../../ui/index.js";

import { CoachStudentReportCards } from "./coach-student-report-cards.js";

export function CoachStudentOverviewTab({
  report,
  onNoteLayout,
}: {
  report: MentorshipStudentReportDto;
  onNoteLayout: (y: number) => void;
}) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const { locale } = useLocale();
  const compact = useWindowDimensions().width <= 480;
  const toast = useToast();
  const queryClient = useQueryClient();
  const { palette, radii, space } = useThemeTokens();

  const [noteDraft, setNoteDraft] = useState(report.coachNote?.body ?? "");
  const [brief, setBrief] = useState<MentorshipBriefDto | null>(null);
  const [history, setHistory] = useState<MentorshipBriefHistoryItemDto[] | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);

  const trimmed = noteDraft.trim();
  const nextNote = trimmed.length > 0 ? trimmed : null;
  const noteUnchanged = nextNote === (report.coachNote?.body ?? null);

  const noteMutation = useMutation({
    mutationFn: () => setCoachNote(report.studentId, nextNote),
    onSuccess: () => {
      void haptics.success();
      void queryClient.invalidateQueries({ queryKey: ["mentorship-report", report.studentId] });
      toast.show(nextNote === null ? t("note_cleared") : t("note_saved"));
    },
    onError: (err) => {
      void haptics.error();
      toast.show(extractMentorshipError(err, tCommon("error_body")));
    },
  });

  const briefMutation = useMutation({
    mutationFn: () => generateStudentBrief(report.studentId),
    onSuccess: (next) => {
      void haptics.success();
      setBrief(next);
    },
    onError: (err) => {
      void haptics.error();
      toast.show(extractMentorshipError(err, tCommon("error_body")));
    },
  });

  async function loadHistory() {
    setHistoryBusy(true);
    try {
      const page = await fetchBriefHistory(report.studentId, 1, 5);
      setHistory(page.items);
    } catch (err) {
      toast.show(extractMentorshipError(err, tCommon("error_body")));
    } finally {
      setHistoryBusy(false);
    }
  }

  return (
    <View style={{ gap: space.md }}>
      {report.studentNote ? (
        <PanelCard style={{ gap: space.xs }}>
          <PanelCardTitle>{t("student_note_title")}</PanelCardTitle>
          <View
            style={[
              styles.quoteBox,
              { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner },
            ]}
          >
            <AppText variant="body">{report.studentNote.body}</AppText>
            <AppText variant="micro" tone="secondary">
              {t("note_updated_on", {
                date: formatDisplayDate(report.studentNote.updatedAt, locale),
              })}
            </AppText>
          </View>
        </PanelCard>
      ) : null}

      <View onLayout={(event) => onNoteLayout(event.nativeEvent.layout.y)}>
        <PanelCard style={{ gap: space.sm }}>
          <PanelCardTitle>{t("coach_note_label")}</PanelCardTitle>
          <TextField
            label={t("my_note_hint", {
              count: noteDraft.length,
              max: MENTORSHIP_COACH_NOTE_MAX,
            })}
            value={noteDraft}
            onChangeText={setNoteDraft}
            placeholder={t("coach_note_placeholder")}
            maxLength={MENTORSHIP_COACH_NOTE_MAX}
            multiline
            style={{ minHeight: 82, paddingTop: 10, textAlignVertical: "top" }}
          />
          <Button
            label={t("save_note_cta")}
            variant="secondary"
            disabled={noteUnchanged}
            loading={noteMutation.isPending}
            onPress={() => noteMutation.mutate()}
          />
        </PanelCard>
      </View>

      <PanelCard style={{ gap: space.sm }}>
        <PanelCardTitle>{t("student_brief_title")}</PanelCardTitle>
        {brief ? (
          <View
            style={[
              styles.quoteBox,
              { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner },
            ]}
          >
            <AppText variant="body">{brief.brief}</AppText>
            {brief.model === "cache" ? (
              <AppText variant="micro" tone="secondary">
                {t("brief_cache_note")}
              </AppText>
            ) : null}
          </View>
        ) : (
          <AppText variant="caption" tone="secondary">
            {t("student_brief_hint")}
          </AppText>
        )}
        <View style={[styles.briefActions, compact && styles.briefActionsCompact]}>
          <Button
            label={t("generate_student_brief_cta")}
            variant="secondary"
            loading={briefMutation.isPending}
            onPress={() => briefMutation.mutate()}
            style={compact ? undefined : styles.briefAction}
          />
          <Button
            label={t("brief_history_open")}
            variant="secondary"
            loading={historyBusy}
            onPress={() => void loadHistory()}
            style={compact ? undefined : styles.briefAction}
          />
        </View>
        {history ? (
          history.length === 0 ? (
            <AppText variant="caption" tone="secondary">
              {t("brief_history_empty")}
            </AppText>
          ) : (
            <View style={{ gap: space.xs }}>
              {history.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.quoteBox,
                    { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner },
                  ]}
                >
                  <AppText variant="micro" tone="secondary">
                    {formatDisplayDate(item.generatedAt, locale)}
                  </AppText>
                  <AppText variant="caption">{item.brief}</AppText>
                </View>
              ))}
            </View>
          )
        ) : null}
      </PanelCard>

      <CoachStudentReportCards report={report} />
    </View>
  );
}

const styles = StyleSheet.create({
  quoteBox: { padding: 12, gap: 4 },
  briefActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  briefActionsCompact: { flexDirection: "column" },
  briefAction: { flex: 1 },
});
