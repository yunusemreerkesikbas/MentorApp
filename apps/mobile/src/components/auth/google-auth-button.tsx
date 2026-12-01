import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { openAuthSessionAsync } from "expo-web-browser";
import { useQuery } from "@tanstack/react-query";
import Svg, { Path } from "react-native-svg";
import { http } from "@mentor/api-client";
import type { AuthSession, GoogleMobileStartResponse } from "@mentor/types";
import type { GoogleMobileStartInput } from "@mentor/validation";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { getApiBaseUrl } from "../../lib/env.js";
import { GOOGLE_AUTH_CALLBACK, googleAuthBrowserUrl } from "../../lib/google-auth-flow.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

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
  const { palette, radii, space, touchTargets } = useThemeTokens();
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

  const isDisabled = disabled || needsConsent || pending;
  const rule = { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: palette.playLine };

  return (
    <View style={{ gap: space.md }}>
      <View aria-hidden style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={rule} />
        <AppText variant="caption" tone="secondary">{(locale === "en" ? authFormEn : authFormTr).or}</AppText>
        <View style={rule} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("google_continue")}
        accessibilityState={{ disabled: isDisabled, busy: pending }}
        disabled={isDisabled}
        onPress={() => void start()}
        style={({ pressed }) => ({
          width: touchTargets.comfortable, height: touchTargets.comfortable, borderRadius: radii.pill,
          borderWidth: 1, borderColor: palette.playLine,
          backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
          alignSelf: "center", alignItems: "center", justifyContent: "center",
          opacity: isDisabled && !pending ? 0.55 : 1,
        })}
      >
        {pending ? <ActivityIndicator size="small" color={palette.playSelectedInk} /> : <GoogleLogo />}
      </Pressable>
    </View>
  );
}

function GoogleLogo() {
  return (
    <Svg accessible={false} width={20} height={20} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.48 12c0-.73.13-1.43.36-2.1V7.06H2.18A10.94 10.94 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.31 9.14 5.38 12 5.38z" />
    </Svg>
  );
}
