import { Redirect } from "expo-router";
import { availableAppDestination, hasCompletedOnboarding, homePathForUser } from "@mentor/core";
import { useAppAvailability } from "../providers/availability-provider.js";
import { useAuth } from "../providers/auth-provider.js";

/**
 * Cold-start state gate (`appllama-app-design-skill` Navigation Law 5):
 * The root layout opens no screen before the session and availability are known, so Login never
 * flashes; routes one-way via `<Redirect>`.
 */
export default function EntryGateScreen() {
  const { status, user } = useAuth();
  const { availability } = useAppAvailability();

  if (status === "anonymous" || !user) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (!hasCompletedOnboarding(user)) {
    return <Redirect href="/(onboarding)" />;
  }

  const destination = availableAppDestination(homePathForUser(user), user, availability) ?? "/(app)/(tabs)/settings";
  return <Redirect href={destination as never} />;
}
