import { View } from "react-native";
import { isCoach } from "@mentor/core";
import { PreferenceScreenFrame } from "../../components/preferences/preference-screen-frame.js";
import { ProgramSearchList } from "../../components/preferences/program-search-list.js";
import { AppText, ScreenLoadingSkeleton } from "../../components/ui/index.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function ProgramSearchScreen() {
  const t = useTranslations("preference");
  const { user } = useAuth();
  const { space } = useThemeTokens();
  return (
    <PreferenceScreenFrame title={t("searchTitle")}>
      {user?.examType === "YKS" && !isCoach(user) ? <ProgramSearchList /> : (
        <View style={{ padding: space.lg }}>
          {user ? <AppText>{t("yksOnly")}</AppText> : <ScreenLoadingSkeleton />}
        </View>
      )}
    </PreferenceScreenFrame>
  );
}
