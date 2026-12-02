import { StyleSheet, View } from "react-native";
import { formatWeekRangeLabel } from "@mentor/core";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText, Button, Chip, Skeleton, StateView, TextField } from "../../ui/index.js";
import { MentorshipAction, MentorshipActions } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";
import { CoachStudentWeeklyBriefCard } from "./coach-student-weekly-brief.js";
import { CoachWeeklyMetrics } from "./coach-weekly-metrics.js";
import { useCoachWeeklyReport } from "./use-coach-weekly-report.js";

export function CoachStudentWeeklyTab({ studentId, studentName, onClose }: {
  studentId: string;
  studentName: string;
  onClose: () => void;
}) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const copy = useMentorshipParityTranslations();
  const { locale } = useLocale();
  const { palette, radii, space } = useThemeTokens();

  const {
    preview, archive, latestWeek, status, busy, coachContext, evaluation, setCoachContext,
    setEvaluation, loadInitial, moveWeek, handleGenerateBrief, handleFinalize, handleShareReport,
  } = useCoachWeeklyReport(studentId);

  if (status === "disabled") {
    return (
      <StateView
        title={t("weekly_report_disabled_title")}
        body={t("weekly_report_disabled_body")}
        tone="empty"
      />
    );
  }
  if (status === "failed") {
    return (
      <StateView
        title={tCommon("error_title")}
        body={tCommon("error_body")}
        actionLabel={tCommon("retry")}
        onAction={() => void loadInitial()}
        tone="error"
      />
    );
  }

  if (status === "loading" || !preview) return <Skeleton height={220} />;

  const { period } = preview.snapshot;
  const previousFinalized = archive.find(
    (item) => item.period.startDate === period.startDate,
  );
  const periodLabel = formatWeekRangeLabel(period.startDate, period.endDate, locale);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <AppText accessibilityRole="header" variant="sectionHeading">{copy("weekly_report_title")}</AppText>
        <AppText variant="caption" tone="secondary">{studentName} · {periodLabel}</AppText>
      </View>
      <View style={styles.weekBar}>
        <MentorshipAction label={copy("weekly_report_previous_week")} disabled={busy} onPress={() => void moveWeek(-1)} />
        <Chip
          label={t(previousFinalized ? "weekly_report_status_finalized" : "weekly_report_status_draft")}
          tone={previousFinalized ? "coach" : "default"}
        />
        <MentorshipAction label={copy("weekly_report_next_week")} disabled={busy || period.startDate === latestWeek} onPress={() => void moveWeek(1)} />
      </View>
      <CoachWeeklyMetrics preview={preview} />

      <CoachStudentWeeklyBriefCard
        preview={preview}
        coachContext={coachContext}
        onContextChange={setCoachContext}
        busy={busy}
        onGenerate={() => void handleGenerateBrief()}
      />

      <PanelCard style={{ gap: space.sm }}>
        <TextField
          label={copy("weekly_report_share_title")}
          hint={copy("weekly_evaluation_hint", { count: evaluation.length })}
          value={evaluation}
          onChangeText={setEvaluation}
          maxLength={1200}
          multiline
          style={{ minHeight: 96, paddingTop: 10, textAlignVertical: "top" }}
        />
        {previousFinalized ? (
          <AppText variant="caption" tone="secondary">
            {t("weekly_report_correction", { version: previousFinalized.version + 1 })}
          </AppText>
        ) : null}
      </PanelCard>

      <PanelCard style={{ gap: space.sm }}>
          <PanelCardTitle>
            {t("weekly_report_archive")} ({archive.length})
          </PanelCardTitle>
          {archive.length === 0 ? (
            <AppText variant="caption" tone="secondary">{copy("weekly_report_archive_empty")}</AppText>
          ) : null}
          {archive.map((item) => (
            <View
              key={item.id}
              style={[
                styles.archiveRow,
                { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="cardTitle">
                  {formatWeekRangeLabel(item.period.startDate, item.period.endDate, locale)}
                </AppText>
                <AppText variant="micro" tone="secondary">
                  v{item.version} · {formatDisplayDate(item.finalizedAt, locale)}
                </AppText>
              </View>
              <MentorshipAction label={t("weekly_share_cta")} onPress={() => void handleShareReport(item.id)} />
            </View>
          ))}
      </PanelCard>
      <MentorshipActions>
        <MentorshipAction label={copy("confirm_cancel")} tone="quiet" disabled={busy} onPress={onClose} />
        <Button label={copy("weekly_report_finalize")} loading={busy} onPress={() => void handleFinalize()} />
      </MentorshipActions>
    </View>
  );
}

const styles = StyleSheet.create({
  weekBar: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 4 },
  archiveRow: {
    padding: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
});
