import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { availableAppDestination, hasCompletedOnboarding, homePathForUser } from "@mentor/core";
import { useAppAvailability } from "../providers/availability-provider.js";
import { useAuth } from "../providers/auth-provider.js";
import { useTranslations } from "../providers/i18n-provider.js";
import { useThemeTokens } from "../providers/theme-provider.js";

/**
 * Cold-start state gate (`appllama-app-design-skill` Navigation Law 5):
 * Never flashes Login before resolving session state; routes one-way via `<Redirect>`.
 */
export default function EntryGateScreen() {
  const { status, user } = useAuth();
  const { availability, isLoading: availabilityLoading } = useAppAvailability();
  const { palette } = useThemeTokens();
  const t = useTranslations("common");

  if (status === "loading" || (availabilityLoading && !availability)) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="small" color={palette.secondary} accessibilityLabel={t("loading")} />
      </View>
    );
  }

  if (status === "anonymous" || !user) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (!hasCompletedOnboarding(user)) {
    return <Redirect href="/(onboarding)" />;
  }

  const destination = availableAppDestination(homePathForUser(user), user, availability) ?? "/(app)/(tabs)/settings";
  return <Redirect href={destination as never} />;
}
