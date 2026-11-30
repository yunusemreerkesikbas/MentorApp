import { useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ApiClientError, authControllerResetPassword } from "@mentor/api-client";
import { resetPasswordSchema, verifyEmailSchema } from "@mentor/validation";
import { AuthFormField } from "../../components/auth/auth-form-field.js";
import { AuthFormScreen } from "../../components/auth/auth-form-screen.js";
import { AppText, Button } from "../../components/ui/index.js";
import { authLinkEn } from "../../i18n/auth-en.js";
import { authLinkTr } from "../../i18n/auth-tr.js";
import { startAuthRequest } from "../../lib/auth-link.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();
  const { locale } = useLocale();
  const auth = useTranslations("auth");
  const copy = (locale === "en" ? authLinkEn : authLinkTr).resetPassword;
  const link = verifyEmailSchema.safeParse({ token });

  return (
    <AuthFormScreen title={link.success ? copy.title : undefined}
      back={{ label: auth("login_link"), onPress: () => router.replace("/(auth)/login") }}>
      {link.success ? (
        <ResetPasswordForm key={link.data.token} token={link.data.token} copy={copy} />
      ) : (
        <AppText tone="danger" accessibilityLiveRegion="polite">{copy.invalidLink}</AppText>
      )}
    </AuthFormScreen>
  );
}

function ResetPasswordForm({ token, copy }: { token: string; copy: typeof authLinkTr.resetPassword }) {
  const { status, refreshSession } = useAuth();
  const common = useTranslations("common");
  const { space, touchTargets } = useThemeTokens();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<ReturnType<typeof authControllerResetPassword> | null>(null);

  async function submit() {
    if (request.current || success) return;
    const input = resetPasswordSchema.safeParse({ token, password });
    if (!input.success) {
      setError(copy.password);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await startAuthRequest(request, () => authControllerResetPassword(input.data));
      setPassword("");
      setSuccess(true);
      if (status === "authenticated") void refreshSession();
    } catch (error) {
      request.current = null;
      setError(error instanceof ApiClientError ? error.message : common("error_body"));
    } finally {
      setBusy(false);
    }
  }

  if (success) return <AppText tone="success" accessibilityLiveRegion="polite">{copy.success}</AppText>;
  return (
    <>
      <AuthFormField
        label={copy.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        editable={!busy}
        onSubmitEditing={() => void submit()}
      />
      {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
      <Button label={copy.submit} loading={busy} onPress={() => void submit()}
        style={{ minHeight: touchTargets.comfortable + space.md }} />
    </>
  );
}
