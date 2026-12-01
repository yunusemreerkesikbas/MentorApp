import { useRef, useState } from "react";
import { View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from "expo-crypto";
import { http } from "@mentor/api-client";
import type { AuthSession } from "@mentor/types";
import type { AppleMobileSignInInput } from "@mentor/validation";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

type Props = {
  mode: "login" | "signup";
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
  onSession: (session: AuthSession) => Promise<void>;
  onError: (error: unknown) => void;
  /** Signup without consents: the tap asks for them instead of starting. */
  onNeedConsent?: () => void;
};

/** iOS only; the parent shows it once `isAvailableAsync()` and the API both say yes. */
export function AppleAuthButton({ mode, disabled, onPendingChange, onSession, onError, onNeedConsent }: Props) {
  const { locale } = useLocale();
  const { mode: theme, touchTargets } = useThemeTokens();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  const start = async () => {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setPending(true);
    onPendingChange?.(true);
    try {
      // Apple puts the SHA-256 in the token; the API gets the raw value and compares.
      const nonce = Array.from(getRandomBytes(32), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce),
      });
      if (!credential.identityToken) throw new Error("Apple returned no identity token");
      // Apple sends the name only on the very first authorization.
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
        .filter(Boolean).join(" ").trim();
      const input: AppleMobileSignInInput = {
        mode,
        locale,
        identityToken: credential.identityToken,
        nonce,
        ...(credential.authorizationCode ? { authorizationCode: credential.authorizationCode } : {}),
        ...(fullName ? { fullName } : {}),
        // Signup only starts once both boxes are ticked (terms carry the age line).
        ...(mode === "signup" ? { kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true } : {}),
      };
      const session = await http<AuthSession>("/v1/auth/apple/mobile", {
        method: "POST", body: JSON.stringify(input),
      });
      await onSession(session);
    } catch (error) {
      if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
      onError(error);
    } finally {
      inFlight.current = false;
      setPending(false);
      onPendingChange?.(false);
    }
  };

  const isDisabled = disabled || pending;
  return (
    <View pointerEvents={isDisabled ? "none" : "auto"} accessibilityState={{ disabled: isDisabled, busy: pending }}
      style={{ opacity: isDisabled ? 0.55 : 1 }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={mode === "signup"
          ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
          : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={theme === "dark"
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
        // Native corner radius does not clamp: half the height gives the same pill as Google.
        cornerRadius={touchTargets.comfortable / 2}
        style={{ width: "100%", height: touchTargets.comfortable }}
        onPress={() => (onNeedConsent ? onNeedConsent() : void start())}
      />
    </View>
  );
}
