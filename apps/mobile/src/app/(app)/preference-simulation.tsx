import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import { isCoach } from "@mentor/core";
import type { ExamType } from "@mentor/types";
import { PreferenceEditor } from "../../components/preferences/preference-editor.js";
import { PreferenceScreenFrame } from "../../components/preferences/preference-screen-frame.js";
import { preferenceDraftKey } from "../../components/preferences/use-preference-draft.js";
import { AppText, ScreenLoadingSkeleton, StateView } from "../../components/ui/index.js";
import { fetchPreferenceAccess, fetchPreferenceDraft, preferenceAccessKey } from "../../lib/preference-api.js";
import { preferenceAccessMessage } from "../../lib/preference-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function PreferenceSimulationScreen() {
  const t = useTranslations("preference");
  const { user } = useAuth();
  return (
    <PreferenceScreenFrame title={t("title")}>
      <SimulationContent key={user?.id} userId={user?.id} examType={user?.examType} coach={isCoach(user)} />
    </PreferenceScreenFrame>
  );
}

function SimulationContent({ userId, examType, coach }: { userId?: string; examType?: ExamType | null; coach: boolean }) {
  const t = useTranslations("preference");
  const common = useTranslations("common");
  const { space } = useThemeTokens();
  const access = useQuery({
    queryKey: preferenceAccessKey(userId, examType),
    queryFn: ({ signal }) => fetchPreferenceAccess(signal),
    enabled: !!userId && !coach,
    staleTime: 0,
  });
  const draft = useQuery({
    queryKey: preferenceDraftKey(userId ?? ""),
    queryFn: ({ signal }) => fetchPreferenceDraft(signal),
    enabled: !!userId && access.data?.enabled === true,
    staleTime: 0,
  });

  if (userId && access.data?.enabled && draft.data) {
    return <PreferenceEditor userId={userId} simulation={draft.data} backgroundError={access.error ?? draft.error}
      onRetry={() => {
        if (access.error) void access.refetch();
        if (draft.error) void draft.refetch();
      }} />;
  }

  const error = access.error ?? draft.error;
  return <View style={{ padding: space.lg }}>
    {coach ? <AppText>{t("yksOnly")}</AppText>
      : access.data && !access.data.enabled ? <AppText>{t(preferenceAccessMessage(access.data.reason))}</AppText>
      : error ? <StateView title={t("loadError")} tone="error"
        body={error instanceof ApiClientError ? error.body.message : common("offline_banner")}
        actionLabel={common("retry")} onAction={() => {
          if (access.data?.enabled) void draft.refetch();
          else void access.refetch();
        }} />
      : <ScreenLoadingSkeleton />}
  </View>;
}
