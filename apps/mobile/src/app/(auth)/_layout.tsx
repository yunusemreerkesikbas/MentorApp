import { useEffect } from "react";
import { Redirect, Stack, usePathname } from "expo-router";
import { hasCompletedOnboarding, isCoach, postAuthDestination } from "@mentor/core";
import { isAuthLinkScreen } from "../../lib/auth-link.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useCoachInvitationStore } from "../../stores/coach-invitation.store.js";

export default function AuthLayout() {
  const pathname = usePathname();
  const { status, user } = useAuth();
  const { availability } = useAppAvailability();
  const { palette } = useThemeTokens();
  const code = useCoachInvitationStore((state) => state.code);
  const coach = isCoach(user);

  useEffect(() => {
    if (status === "authenticated" && coach && code) useCoachInvitationStore.setState({ code: null });
  }, [status, coach, code]);

  if (!isAuthLinkScreen(pathname) && status === "authenticated" && user) {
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
    >
      <Stack.Screen name="waitlist" options={{
        presentation: "transparentModal",
        animation: "none",
        gestureEnabled: false,
        contentStyle: { backgroundColor: "transparent" },
      }} />
    </Stack>
  );
}
