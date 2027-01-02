import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { isAvailableAsync } from "expo-apple-authentication";
import { useQuery } from "@tanstack/react-query";
import { http } from "@mentor/api-client";
import type { AuthSession } from "@mentor/types";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { canOfferGoogleSignIn } from "../../lib/google-auth-flow.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";
import { AppleAuthButton } from "./apple-auth-button.js";
import { GOOGLE_STATUS_QUERY, GoogleAuthButton, googleAuthSupported } from "./google-auth-button.js";

type Props = {
  mode: "login" | "signup";
  disabled?: boolean;
  kvkkAccepted?: boolean;
  termsAccepted?: boolean;
  onPendingChange?: (pending: boolean) => void;
  onSession: (session: AuthSession) => Promise<void>;
  onError: (error: unknown) => void;
  /** Signup: a provider was tapped before both consent boxes were ticked. */
  onNeedConsent?: () => void;
};

/** The providers this phone can offer right now; both stay off until their status is known. */
export function useSocialProviders(): { showApple: boolean; showGoogle: boolean } {
  const supported = googleAuthSupported();
  const [appleDevice, setAppleDevice] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios" || !supported) return;
    let active = true;
    isAvailableAsync().then((available) => { if (active) setAppleDevice(available); }).catch(() => undefined);
    return () => { active = false; };
  }, [supported]);

  const google = useQuery({ ...GOOGLE_STATUS_QUERY, enabled: supported });
  const apple = useQuery({
    queryKey: ["auth", "apple-status"],
    queryFn: () => http<{ enabled?: boolean }>("/v1/auth/apple/status"),
    enabled: appleDevice,
  });
  const showApple = appleDevice && !apple.isError && Boolean(apple.data?.enabled);
  return {
    showApple,
    showGoogle: canOfferGoogleSignIn(Platform.OS, supported && Boolean(google.data?.mobileEnabled), showApple),
  };
}

/**
 * "veya" + third-party sign-in. App Store rule 4.8: wherever Google is offered on iOS, Sign in with
 * Apple sits beside it at the same size, so both become full-width pills there; Android keeps the icon.
 */
export function SocialAuthButtons({ mode, disabled, kvkkAccepted, termsAccepted, onPendingChange, onSession, onError, onNeedConsent }: Props) {
  const { locale } = useLocale();
  const { palette, space } = useThemeTokens();
  const { showApple, showGoogle } = useSocialProviders();
  const [pending, setPending] = useState(false);
  if (!showGoogle && !showApple) return null;

  const busy = (value: boolean) => {
    setPending(value);
    onPendingChange?.(value);
  };
  const needsConsent = mode === "signup" && (!kvkkAccepted || !termsAccepted);
  const copy = locale === "en" ? authFormEn : authFormTr;

  const rule = { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: palette.playLine };

  return (
    <View style={{ gap: space.md }}>
      <View aria-hidden style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={rule} />
        <AppText variant="caption" tone="secondary">{copy.or}</AppText>
        <View style={rule} />
      </View>
      {showApple ? (
        <AppleAuthButton mode={mode} disabled={disabled || pending}
          onNeedConsent={needsConsent ? onNeedConsent : undefined}
          onPendingChange={busy} onSession={onSession} onError={onError} />
      ) : null}
      {showGoogle ? (
        <GoogleAuthButton mode={mode} wide={showApple} disabled={disabled || pending}
          kvkkAccepted={kvkkAccepted} termsAccepted={termsAccepted}
          onNeedConsent={onNeedConsent}
          onPendingChange={busy} onSession={onSession} onError={onError} />
      ) : null}
    </View>
  );
}
