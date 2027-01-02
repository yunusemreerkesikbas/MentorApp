import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { isWaitlistEmail } from "@mentor/core";
import { ApiClientError, authControllerJoinWaitlist } from "@mentor/api-client";
import { joinWaitlistSchema } from "@mentor/validation";
import { AuthFormField } from "../../components/auth/auth-form-field.js";
import { AuthFormLink } from "../../components/auth/auth-form-screen.js";
import { useSocialProviders } from "../../components/auth/social-auth-buttons.js";
import { WaitlistSheet } from "../../components/auth/waitlist-sheet.js";
import { AppText, Button, Chip } from "../../components/ui/index.js";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { haptics } from "../../lib/haptics.js";
import { STUDENT_CORE_ONLY } from "../../lib/release-scope.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function WaitlistScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const { space, touchTargets } = useThemeTokens();
  const { locale } = useLocale();
  const copy = locale === "en" ? authFormEn : authFormTr;
  const t = useTranslations("waitlist");
  const tAuth = useTranslations("auth");
  const common = useTranslations("common");
  // An invite is redeemed with Apple or Google only (`signup-admission`), so without either the door stays shut.
  const { showApple, showGoogle } = useSocialProviders();

  const routeRole = !STUDENT_CORE_ONLY && params.role === "coach" ? "coach" : "student";
  const [role, setRole] = useState<"student" | "coach">(routeRole);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => setRole(routeRole), [routeRole]);

  const emailValid = isWaitlistEmail(email);
  const close = () => {
    if (submitting) return;
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/welcome");
  };

  const handleJoin = async () => {
    if (submitting) return;
    setErrorMessage(null);
    const input = joinWaitlistSchema.safeParse({ email: email.trim(), role, locale });
    if (!input.success) {
      haptics.error();
      setErrorMessage(t("error_invalid"));
      return;
    }

    setSubmitting(true);
    try {
      await authControllerJoinWaitlist(input.data);
      haptics.success();
      setJoined(true);
    } catch (err) {
      haptics.error();
      setErrorMessage(
        err instanceof ApiClientError ? err.message : t("error_network"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WaitlistSheet
      title={t(joined ? "title_success" : "title_idle")}
      description={joined ? t("body_success", { email: email.trim() }) : t("body_idle")}
      badge={t(joined ? "badge_success" : "badge_idle")}
      closeLabel={common("close")}
      closeDisabled={submitting}
      joined={joined}
      onClose={close}
    >
      {joined ? (
        <Button label={t("done_cta")} onPress={close} variant="secondary" />
      ) : (
        <>
          {STUDENT_CORE_ONLY ? null : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              <Chip label={t("role_student")} selected={role === "student"}
                onPress={() => { if (!submitting) setRole("student"); }} />
              <Chip label={t("role_coach")} selected={role === "coach"}
                onPress={() => { if (!submitting) setRole("coach"); }} />
            </View>
          )}
          <AuthFormField
            label={t("email_label")}
            placeholder={t("email_placeholder")}
            value={email}
            onChangeText={(value) => { setEmail(value); setErrorMessage(null); }}
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!submitting}
            returnKeyType="go"
            onSubmitEditing={() => void handleJoin()}
            errorMessage={errorMessage}
          />
          <Button label={t("submit")} loading={submitting} disabled={!emailValid}
            style={{ minHeight: touchTargets.comfortable + space.md }}
            onPress={() => void handleJoin()} />
        </>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: space.xs }}>
        <AppText tone="secondary">{joined ? copy.waitlistEditPrompt : copy.waitlistLoginPrompt}</AppText>
        {joined ? (
          <AuthFormLink label={t("edit_cta")} onPress={() => setJoined(false)} />
        ) : (
          <AuthFormLink label={tAuth("login_link")} onPress={() => {
            if (!submitting) router.dismissTo("/(auth)/login");
          }} />
        )}
      </View>
      {showApple || showGoogle ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: space.xs }}>
          <AppText tone="secondary">{copy.waitlistInvitePrompt}</AppText>
          <AuthFormLink label={copy.waitlistInviteLink} onPress={() => {
            if (!submitting) {
              router.replace((role === "coach" ? "/(auth)/signup?davet=1&role=coach" : "/(auth)/signup?davet=1") as never);
            }
          }} />
        </View>
      ) : null}
    </WaitlistSheet>
  );
}
