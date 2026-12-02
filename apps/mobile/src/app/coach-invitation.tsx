import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { hasCompletedOnboarding, isCoach, parseCoachInvitationCode } from "@mentor/core";
import { useAuth } from "../providers/auth-provider.js";
import { useCoachInvitationStore } from "../stores/coach-invitation.store.js";

export default function CoachInvitationEntry() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const { status, user } = useAuth();
  const invite = parseCoachInvitationCode(code);

  useEffect(() => {
    if (invite) useCoachInvitationStore.setState({ code: invite });
    if (status === "loading" || status === "unreachable") return;
    if (status === "authenticated" && user && hasCompletedOnboarding(user) && !isCoach(user)) {
      router.replace({
        pathname: "/(app)/my-coach",
        params: invite ? { code: invite } : { invite: "1" },
      });
      return;
    }
    router.replace("/(auth)/login");
  }, [invite, router, status, user]);

  return null;
}
