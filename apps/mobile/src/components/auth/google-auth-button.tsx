import { useRef, useState } from "react";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { openAuthSessionAsync } from "expo-web-browser";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { AuthSession, GoogleMobileStartResponse } from "@mentor/types";
import type { GoogleMobileStartInput } from "@mentor/validation";
import { getApiBaseUrl } from "../../lib/env.js";
import { GOOGLE_AUTH_CALLBACK, googleAuthBrowserUrl } from "../../lib/google-auth-flow.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { Button } from "../ui/button.js";

type Props = {
  mode: "login" | "signup";
  disabled?: boolean;
  kvkkAccepted?: boolean;
  termsAccepted?: boolean;
  onPendingChange?: (pending: boolean) => void;
  onSession: (session: AuthSession) => Promise<void>;
  onError: (error: unknown) => void;
};

export function GoogleAuthButton({ mode, disabled, kvkkAccepted, termsAccepted, onPendingChange, onSession, onError }: Props) {
  const { locale } = useLocale();
  const t = useTranslations("auth");
  const supported = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
  const { data } = useQuery({
    queryKey: ["auth", "google-status"],
    queryFn: () => http<{ mobileEnabled?: boolean }>("/v1/auth/google/status"),
    enabled: supported,
  });
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const needsConsent = mode === "signup" && (!kvkkAccepted || !termsAccepted);
  if (!data?.mobileEnabled || !supported) return null;

  const start = async () => {
    if (inFlight.current || disabled || needsConsent) return;
    inFlight.current = true;
    setPending(true);
    onPendingChange?.(true);
    try {
      const input: GoogleMobileStartInput = mode === "signup"
        ? { mode, locale, kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true }
        : { mode, locale };
      const { browserUrl, id, verifier } = await http<GoogleMobileStartResponse>("/v1/auth/google/mobile/start", {
        method: "POST", body: JSON.stringify(input),
      });
      const url = googleAuthBrowserUrl(browserUrl, getApiBaseUrl(), id);
      const result = await openAuthSessionAsync(url, GOOGLE_AUTH_CALLBACK);
      if (result.type !== "success" || result.url !== GOOGLE_AUTH_CALLBACK) return;
      const session = await http<AuthSession | undefined>("/v1/auth/google/mobile/redeem", {
        method: "POST", body: JSON.stringify({ id, verifier }),
      });
      if (session) await onSession(session);
    } catch (error) {
      onError(error);
    } finally {
      inFlight.current = false;
      setPending(false);
      onPendingChange?.(false);
    }
  };

  return <Button label={t("google_continue")} variant="secondary" loading={pending}
    disabled={disabled || needsConsent} onPress={() => void start()} />;
}
