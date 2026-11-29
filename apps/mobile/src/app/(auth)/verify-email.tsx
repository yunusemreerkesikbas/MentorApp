import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError, authControllerVerifyEmail } from "@mentor/api-client";
import { verifyEmailSchema } from "@mentor/validation";
import { AuthFormScreen } from "../../components/auth/auth-form-screen.js";
import { AppText } from "../../components/ui/index.js";
import { authLinkEn } from "../../i18n/auth-en.js";
import { authLinkTr } from "../../i18n/auth-tr.js";
import { startAuthRequest } from "../../lib/auth-link.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();
  const { locale } = useLocale();
  const auth = useTranslations("auth");
  const copy = (locale === "en" ? authLinkEn : authLinkTr).verifyEmail;
  const link = verifyEmailSchema.safeParse({ token });

  return (
    <AuthFormScreen title={copy.title} pose="rest"
      back={{ label: auth("login_link"), onPress: () => router.replace("/(auth)/login") }}>
      {link.success ? (
        <VerifyEmailResult key={link.data.token} token={link.data.token} copy={copy} />
      ) : (
        <AppText tone="danger" accessibilityLiveRegion="polite">{copy.invalidLink}</AppText>
      )}
    </AuthFormScreen>
  );
}

function VerifyEmailResult({ token, copy }: { token: string; copy: typeof authLinkTr.verifyEmail }) {
  const queryClient = useQueryClient();
  const common = useTranslations("common");
  const request = useRef<Promise<void> | null>(null);
  const [result, setResult] = useState<"pending" | "success" | { error: unknown }>("pending");

  useEffect(() => {
    let active = true;
    const verification = startAuthRequest(request, async () => {
      await authControllerVerifyEmail({ token });
      void queryClient.invalidateQueries({ queryKey: ["users", "me"] });
    });
    void verification.then(
      () => { if (active) setResult("success"); },
      (error: unknown) => { if (active) setResult({ error }); },
    );
    return () => { active = false; };
  }, [queryClient, token]);

  if (typeof result === "object") {
    const message = result.error instanceof ApiClientError ? result.error.message : common("error_body");
    return <AppText tone="danger" accessibilityLiveRegion="polite">{message}</AppText>;
  }
  return (
    <AppText tone={result === "success" ? "success" : "secondary"} accessibilityLiveRegion="polite">
      {result === "success" ? copy.success : copy.verifying}
    </AppText>
  );
}
