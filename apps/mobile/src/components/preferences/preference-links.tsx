import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { isCoach } from "@mentor/core";
import { fetchPreferenceAccess, preferenceAccessKey } from "../../lib/preference-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { SettingsRow } from "../settings/settings-row.js";
import { Card } from "../ui/index.js";

export function PreferenceLinks() {
  const { user } = useAuth();
  const router = useRouter();
  const { space } = useThemeTokens();
  const t = useTranslations("preference");
  const isYksStudent = user?.examType === "YKS" && !isCoach(user);
  const access = useQuery({
    queryKey: preferenceAccessKey(user?.id, user?.examType),
    queryFn: ({ signal }) => fetchPreferenceAccess(signal),
    enabled: isYksStudent,
  });

  if (!isYksStudent) return null;
  return (
    <Card style={{ padding: space.sm }}>
      <SettingsRow label={t("searchTitle")} onPress={() => router.push("/(app)/program-search")} />
      {access.data?.enabled ? <SettingsRow label={t("title")}
        onPress={() => router.push("/(app)/preference-simulation")} /> : null}
    </Card>
  );
}
