import { useEffect } from "react";
import { Redirect, Stack, usePathname, useRouter } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import {
  COACH_HOME,
  hasCompletedOnboarding,
  isCoach,
  isNavActive,
  isStudentOnlyPath,
} from "@mentor/core";
import { PremiumMomentsHost } from "../../components/premium/premium-moments-host.js";
import { peekAuthNotice } from "../../lib/auth-notice.js";
import { consumePendingReferral } from "../../lib/pending-referral.js";
import { STUDENT_CORE_ONLY } from "../../lib/release-scope.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { CelebrationProvider } from "../../providers/celebration-provider.js";
import { PushNotificationsProvider } from "../../providers/push-notifications-provider.js";
import { ToastProvider } from "../../providers/toast-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/**
 * Authenticated shell guard:
 * - Bounces any user who hasn't completed onboarding (`username && examType`) to `/(onboarding)`.
 * - Bounces a human coach (`UserRole.COACH`) away from student-only study surfaces to `COACH_HOME` (`/students`),
 *   using the exact same `@mentor/core` contract as `apps/web`.
 */
export default function AuthenticatedAppLayout() {
  const { status, user } = useAuth();
  const { availability, isLoading: availabilityLoading } = useAppAvailability();
  const pathname = usePathname();
  const { palette } = useThemeTokens();
  const router = useRouter();

  // A friend's code remembered on an invite link (sign up, sign in or onboarding came between):
  // the student lands back on that link's accept card once in. A coach's code is dropped.
  const ready = Boolean(user && hasCompletedOnboarding(user));
  useEffect(() => {
    if (!ready) return;
    const code = consumePendingReferral();
    if (code && !isCoach(user)) router.push(`/davet/${code}` as never);
  }, [ready, user?.id]);

  const reduced = useReducedMotion();

  // Cold deep links land here before the stored session is restored: a screen mounted now sends its
  // first request without a token, gets a 401 that is never retried, and sticks on its error state.
  // The same wait as the entry gate for availability: an old build's update screen must come before
  // the screen, not replace it while something is being typed. A failed request opens the app.
  if (status === "loading" || (availabilityLoading && !availability)) return null;

  if (status === "anonymous") {
    return <Redirect href={peekAuthNotice() ? "/(auth)/login" : "/(auth)/welcome"} />;
  }

  if (user && !hasCompletedOnboarding(user)) {
    return <Redirect href="/(onboarding)" />;
  }

  if (isCoach(user) && (isStudentOnlyPath(pathname) || isNavActive(pathname, "/weekly-recap"))) {
    return <Redirect href={COACH_HOME as never} />;
  }

  // Notification deep links can still point at community; keep them inside the student core.
  if (STUDENT_CORE_ONLY && isNavActive(pathname, "/community")) {
    return <Redirect href={"/(app)/(tabs)/dashboard" as never} />;
  }

  return (
    <ToastProvider>
      <PushNotificationsProvider>
        <CelebrationProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.bg },
              animation: reduced ? "fade" : "default",
            }}
          >
            {/* The paywall slides up over the screen that asked for it, like the web's sheet. */}
            <Stack.Screen name="premium" options={{ presentation: "modal" }} />
            {/* The writing page closes by its own ✕, which asks before a draft is lost. */}
            <Stack.Screen name="community-compose" options={{ animation: reduced ? "fade" : "slide_from_bottom", gestureEnabled: false }} />
          </Stack>
          <PremiumMomentsHost />
        </CelebrationProvider>
      </PushNotificationsProvider>
    </ToastProvider>
  );
}
