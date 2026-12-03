import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { isWaitlistOn, opensWaitlist } from "@mentor/core";
import { ApiClientError } from "@mentor/api-client";
import { loginSchema } from "@mentor/validation";
import { AuthFormField } from "../../components/auth/auth-form-field.js";
import { AuthFormLink, AuthFormScreen, type AuthFormPose } from "../../components/auth/auth-form-screen.js";
import { SocialAuthButtons } from "../../components/auth/social-auth-buttons.js";
import { Button, AppText } from "../../components/ui/index.js";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { consumeAuthNotice, peekAuthNotice, type AuthNotice } from "../../lib/auth-notice.js";
import { haptics } from "../../lib/haptics.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reason?: string }>();
  const { login, acceptSession } = useAuth();
  const { availability } = useAppAvailability();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const { locale } = useLocale();
  const copy = locale === "en" ? authFormEn : authFormTr;
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");

  const [pose, setPose] = useState<AuthFormPose>("rest");
  const emailRef = useRef("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [socialSubmitting, setSocialSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<AuthNotice | null>(() => {
    const queued = consumeAuthNotice();
    if (queued) return queued;
    if (params.reason === "reauth" || params.reason === "emailchanged") return { reason: params.reason };
    return null;
  });

  useEffect(() => {
    if (peekAuthNotice()) {
      setNotice(consumeAuthNotice());
    } else if (params.reason === "reauth" || params.reason === "emailchanged") {
      setNotice({ reason: params.reason });
    }
  }, [params.reason]);

  const showAuthError = (error: unknown) => {
    haptics.error();
    if (error instanceof ApiClientError && opensWaitlist(error.body.code)) {
      // No account yet: invite-only config → waitlist; open signup → the signup form (consents first).
      router.replace((isWaitlistOn(availability) ? "/(auth)/waitlist" : "/(auth)/signup") as never);
      return;
    }
    setErrorMessage(error instanceof ApiClientError ? error.message : tCommon("error_body"));
  };

  const handleSubmit = async () => {
    if (submitting || socialSubmitting) return;
    setErrorMessage(null);
    const parsed = loginSchema.safeParse({
      email: emailRef.current.trim(),
      password,
    });
    if (!parsed.success) {
      haptics.error();
      setErrorMessage(t("invalid_form"));
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data);
      haptics.success();
    } catch (err) {
      showAuthError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const signupHref = isWaitlistOn(availability)
    ? "/(auth)/waitlist"
    : "/(auth)/signup";

  const noticeText = notice
    ? notice.message ?? (notice.reason === "emailchanged" ? copy.emailChangedNotice : copy.reauthNotice)
    : null;

  return (
    <AuthFormScreen title={t("login_title")} pose={pose}>
      {noticeText ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            paddingHorizontal: space.md,
            paddingVertical: space.sm,
            borderRadius: radii.inner,
            backgroundColor: palette.surfaceAlt,
            borderWidth: 1,
            borderColor: palette.border,
          }}
        >
          <AppText variant="caption" tone="secondary">{noticeText}</AppText>
        </View>
      ) : null}
      <AuthFormField
        label={t("email_label")}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        onFocus={() => setPose("lookDown")}
        onBlur={() => setPose("rest")}
        onChangeText={(value) => { emailRef.current = value; }}
      />
      <AuthFormField
        label={t("password_label")}
        value={password}
        secureTextEntry
        revealPassword
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={() => void handleSubmit()}
        onFocus={() => setPose("cover")}
        onBlur={() => setPose("rest")}
        onChangeText={setPassword}
        errorMessage={errorMessage}
      />
      <View style={{ alignSelf: "flex-end" }}>
        <AuthFormLink label={t("forgot_link")} onPress={() => router.push("/(auth)/forgot-password")} />
      </View>
      <Button label={t("login_submit")} loading={submitting} disabled={socialSubmitting}
        style={{ minHeight: touchTargets.comfortable + space.md }} onPress={() => void handleSubmit()} />
      <SocialAuthButtons mode="login" disabled={submitting}
        onPendingChange={(pending) => {
          setSocialSubmitting(pending);
          if (pending) setErrorMessage(null);
        }}
        onSession={async (session) => {
          await acceptSession(session);
          haptics.success();
        }}
        onError={showAuthError} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: space.xs }}>
        <AppText tone="secondary">{t("register_prompt")}</AppText>
        <AuthFormLink label={t("register_link")} onPress={() => router.push(signupHref)} />
      </View>
      <View style={{ alignSelf: "center" }}>
        <AuthFormLink label={t("back_welcome")} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(auth)/welcome");
        }} />
      </View>
    </AuthFormScreen>
  );
}
