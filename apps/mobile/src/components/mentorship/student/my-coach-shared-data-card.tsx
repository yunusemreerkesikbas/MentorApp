import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { MentorshipDataScopeKey, MentorshipSharedDataDto } from "@mentor/types";
import { formatScopeValue } from "../../../lib/mentorship-view.js";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../../panel/primitives.js";
import { AppText, ConfirmDialog } from "../../ui/index.js";

import { MentorshipAction } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";
import { MentorshipPrivateScope, MentorshipScopeRows } from "./mentorship-scope.js";

export function MyCoachSharedDataCard({
  scope,
  values,
  busy,
  onEndLink,
}: {
  scope: MentorshipDataScopeKey[];
  values: MentorshipSharedDataDto | null;
  busy: boolean;
  onEndLink: () => void;
}) {
  const t = useTranslations("students");
  const { locale } = useLocale();
  const copy = useMentorshipParityTranslations();
  const { palette, space } = useThemeTokens();
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const scopeLabels = {
    activityValue: (args: {
      days: number;
      sessions: number;
      minutes: number;
      activeDays: number;
      streak: number;
    }) => t("scope_value_ACTIVITY", args),
    mockExamsValue: (args: { count: number; date: string }) =>
      t("scope_value_MOCK_EXAMS", args),
    planTitlesValue: (args: { count: number; days: number }) =>
      t("scope_value_PLAN_TASK_TITLES", args),
    planRateValue: (args: { percent: number }) => t("scope_value_PLAN_RATE", args),
    moodValue: (args: { count: number; days: number; average: string }) =>
      t("scope_value_MOOD_LEVEL", args),
  };

  return (
    <>
      <PanelCard style={{ gap: space.sm }}>
        <PanelCardTitle>{copy("scope_title")}</PanelCardTitle>
        <MentorshipScopeRows
          scope={scope}
          valueForKey={values ? (key) => formatScopeValue(key, values, scopeLabels, locale) : undefined}
          planRate={values?.planTasks?.planCompletionRate7d}
        />
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.playLine, paddingTop: space.sm }}>
          <AppText variant="caption" tone="secondary">{copy("scope_coach_writes")}</AppText>
        </View>
        <MentorshipAction
          label={t("end_my_coach_cta")}
          tone="danger"
          busy={busy}
          onPress={() => setConfirmEndOpen(true)}
        />
      </PanelCard>
      <PanelCard>
        <MentorshipPrivateScope />
      </PanelCard>
      <ConfirmDialog
        visible={confirmEndOpen}
        title={t("my_coach_end_confirm_title")}
        message={t("my_coach_end_confirm_body")}
        confirmLabel={t("my_coach_end_confirm_action")}
        cancelLabel={t("cancel_preview_cta")}
        destructive
        onCancel={() => setConfirmEndOpen(false)}
        onConfirm={() => {
          setConfirmEndOpen(false);
          onEndLink();
        }}
      />
    </>
  );
}
