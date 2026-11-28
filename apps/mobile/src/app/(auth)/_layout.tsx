import { useEffect } from "react";
import { Redirect, Stack } from "expo-router";
import { hasCompletedOnboarding, isCoach, postAuthDestination } from "@mentor/core";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useCoachInvitationStore } from "../../stores/coach-invitation.store.js";

export default function AuthLayout() {
  const { status, user } = useAuth();
  const { availability } = useAppAvailability();
  const { palette } = useThemeTokens();
  const code = useCoachInvitationStore((state) => state.code);
  const coach = isCoach(user);

  useEffect(() => {
    if (status === "authenticated" && coach && code) useCoachInvitationStore.setState({ code: null });
  }, [status, coach, code]);

  if (status === "authenticated" && user) {
    if (!hasCompletedOnboarding(user)) {
      return <Redirect href="/(onboarding)" />;
    }
    if (code && !coach) {
      return <Redirect href={{ pathname: "/(app)/my-coach", params: { code } }} />;
    }
    const destination = postAuthDestination(user, null, availability);
    return <Redirect href={destination as never} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bg },
      }}
    />
  );
}
