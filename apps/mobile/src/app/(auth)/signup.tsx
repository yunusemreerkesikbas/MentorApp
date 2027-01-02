import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { isWaitlistOn, opensWaitlist } from "@mentor/core";
import { ApiClientError } from "@mentor/api-client";
import { signupSchema } from "@mentor/validation";
import { AuthFormField } from "../../components/auth/auth-form-field.js";
import { AuthFormLink, AuthFormScreen, type AuthFormPose } from "../../components/auth/auth-form-screen.js";
import { SocialAuthButtons } from "../../components/auth/social-auth-buttons.js";
import { SignupConsent } from "../../components/auth/signup-consent.js";
import { Button, AppText, Skeleton } from "../../components/ui/index.js";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { haptics } from "../../lib/haptics.js";
import { STUDENT_CORE_ONLY } from "../../lib/release-scope.js";
import { signupLegalUrl, type SignupLegalDocument } from "../../lib/signup-legal.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function SignupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string; davet?: string }>();
  const { signup, acceptSession } = useAuth();
  const { availability, isLoading: availabilityLoading } = useAppAvailability();
  const { palette, space, touchTargets } = useThemeTokens();
  const { locale } = useLocale();
  const copy = locale === "en" ? authFormEn : authFormTr;
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");

  const routeIntent = !STUDENT_CORE_ONLY && params.role === "coach" ? "COACH" : "STUDENT";
  const [intent, setIntent] = useState<"STUDENT" | "COACH">(routeIntent);
  const [pose, setPose] = useState<AuthFormPose>("rest");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialSubmitting, setSocialSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [consentTried, setConsentTried] = useState(false);

  useEffect(() => setIntent(routeIntent), [routeIntent]);

  if (availabilityLoading && !availability) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg, padding: space.lg, justifyContent: "center", gap: space.md }}>
        <Skeleton height={32} />
        <Skeleton height={48} />
        <Skeleton height={48} />
      </View>
    );
  }

  const waitlistOn = isWaitlistOn(availability);
  const pilotInvite = waitlistOn && params.davet === "1";

  if (waitlistOn && !pilotInvite) {
    const target =
      intent === "COACH" ? "/(auth)/waitlist?role=coach" : "/(auth)/waitlist";
    return <Redirect href={target as never} />;
  }

  const isCoachIntent = intent === "COACH";

  const showAuthError = (error: unknown) => {
    haptics.error();
    if (error instanceof ApiClientError && opensWaitlist(error.body.code)) {
      router.replace(isCoachIntent ? "/(auth)/waitlist?role=coach" : "/(auth)/waitlist");
      return;
    }
    setErrorMessage(error instanceof ApiClientError ? error.message : tCommon("error_body"));
  };

  const openLegalDocument = async (document: SignupLegalDocument) => {
    setErrorMessage(null);
    try {
      await Linking.openURL(signupLegalUrl(document, locale));
    } catch {
      setErrorMessage(t("legal_open_error"));
    }
  };

  /** Both boxes ticked? Otherwise each unticked box shows its own error. */
  const askConsent = () => {
    if (kvkkAccepted && termsAccepted) return true;
    haptics.error();
    setConsentTried(true);
    return false;
  };

  const handleSubmit = async () => {
    if (submitting || socialSubmitting) return;
    setErrorMessage(null);
    if (!askConsent()) return;

    const parsed = signupSchema.safeParse({
      email: email.trim(),
      password,
      displayName: displayName.trim(),
      kvkkAccepted: true,
      termsAccepted: true,
      // The terms checkbox carries the age statement ("... ve en az 13 yaşındayım").
      ageEligibilityConfirmed: true,
      ...(isCoachIntent ? { intent: "COACH" as const } : {}),
    });

    if (!parsed.success) {
      haptics.error();
      setErrorMessage(t("invalid_form"));
      return;
    }

    setSubmitting(true);
    try {
      await signup(parsed.data);
      haptics.success();
    } catch (err) {
      showAuthError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormScreen title={t(isCoachIntent ? "signup_title_coach" : "signup_title")}
      subtitle={pilotInvite ? copy.pilotInviteSubtitle : isCoachIntent ? t("signup_coach_intro") : undefined} pose={pose}>
      {!pilotInvite ? (
        <>
          <AuthFormField
            label={t("name_label")}
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
            onFocus={() => setPose("lookDown")}
            onBlur={() => setPose("rest")}
            autoComplete="name"
          />
          <AuthFormField
            label={t("email_label")}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            onFocus={() => setPose("lookDown")}
            onBlur={() => setPose("rest")}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <AuthFormField
            label={copy.signupPassword}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            revealPassword
            onFocus={() => setPose("cover")}
            onBlur={() => setPose("rest")}
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </>
      ) : null}

      <View style={{ gap: space.xs }}>
        <SignupConsent
          checked={kvkkAccepted}
          label={t("kvkk_label")}
          linkLabel={t("kvkk_link")}
          linkText={copy.kvkk}
          statement={copy.kvkkStatement}
          error={consentTried && !kvkkAccepted ? t("kvkk_error") : undefined}
          onToggle={() => setKvkkAccepted((prev) => !prev)}
          onOpen={() => void openLegalDocument("kvkk")}
        />
        <SignupConsent
          checked={termsAccepted}
          label={t("terms_label")}
          linkLabel={t("terms_link")}
          linkText={copy.terms}
          statement={copy.termsStatement}
          error={consentTried && !termsAccepted ? t("terms_error") : undefined}
          onToggle={() => setTermsAccepted((prev) => !prev)}
          onOpen={() => void openLegalDocument("terms")}
        />
      </View>

      {errorMessage ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {errorMessage}
        </AppText>
      ) : null}

      {!pilotInvite ? (
        <Button
          label={t("signup_submit")}
          loading={submitting}
          disabled={socialSubmitting}
          style={{ minHeight: touchTargets.comfortable + space.md }}
          onPress={() => {
            void handleSubmit();
          }}
          variant="primary"
        />
      ) : null}
      {!isCoachIntent || pilotInvite ? (
        <SocialAuthButtons mode="signup" disabled={submitting}
          kvkkAccepted={kvkkAccepted} termsAccepted={termsAccepted} onNeedConsent={askConsent}
          onPendingChange={(pending) => {
            setSocialSubmitting(pending);
            if (pending) setErrorMessage(null);
          }}
          onSession={async (session) => {
            await acceptSession(session);
            haptics.success();
          }}
          onError={showAuthError} />
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: space.xs }}>
        <AppText tone="secondary">{t("login_prompt")}</AppText>
        <AuthFormLink label={t("login_link")} onPress={() => router.push("/(auth)/login")} />
      </View>
      {STUDENT_CORE_ONLY || pilotInvite || (!isCoachIntent && !availability?.coachSignup) ? null : (
        <View style={{ alignItems: "center" }}>
          <AuthFormLink label={t(isCoachIntent ? "coach_switch_student" : "coach_switch_coach")}
            onPress={() => { if (!submitting && !socialSubmitting) setIntent(isCoachIntent ? "STUDENT" : "COACH"); }} />
        </View>
      )}
    </AuthFormScreen>
  );
}
