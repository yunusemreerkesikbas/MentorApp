import { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { parseCoachInvitationCode } from "@mentor/core";
import { useAuth } from "../providers/auth-provider.js";
import { useCoachInvitationStore } from "../stores/coach-invitation.store.js";

export default function CoachInvitationEntry() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const { status } = useAuth();
  const invite = parseCoachInvitationCode(code);

  useEffect(() => {
    if (invite) useCoachInvitationStore.setState({ code: invite });
    if (status === "loading" || status === "unreachable") return;
    router.replace("/(auth)/login");
  }, [invite, router, status]);

  return null;
}
