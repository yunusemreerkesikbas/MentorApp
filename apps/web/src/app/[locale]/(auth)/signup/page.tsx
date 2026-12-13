"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useId, useState, useSyncExternalStore, type FormEvent } from "react";
import { CheckBox, SectionHeading, Skeleton } from "@mentor/ui";
import { Field, FormError, SubmitButton } from "@/components/form";
import { GoogleAuthFeedback } from "@/components/google-auth-feedback";
import { LegalLink } from "@/components/legal-link";
import { useAuth } from "@/lib/auth-context";
import { useAppAvailability } from "@/lib/app-availability";
import { trackProductEvent } from "@/lib/analytics";
import { readSeoLpSource } from "@/lib/lp-attribution";
import { fetchCoachSignupOpen } from "@/lib/coach-signup";
import { postAuthDestination, readAuthNextParam, readRoomInviteAuthCode } from "@/lib/post-auth-destination";
import { isInviteLink, isWaitlistOn } from "@/lib/signup-waitlist";
import { useAnalyticsConsent } from "@/lib/analytics-consent";
import {
  applyAuthAnalyticsChoice,
  AUTH_ANALYTICS_FIELD,
  readAuthAnalyticsChecked,
} from "@/lib/auth-analytics-choice";
import { AuthCookieConsent } from "../_components/auth-cookie-consent";
import { AuthNavLink } from "../_components/auth-nav-link";
import { useAuthSheetExit } from "../_components/auth-shell";
import { GoogleAuthButton } from "../_components/google-auth-button";
import { SignupTurnstile, turnstileSiteKey } from "../_components/signup-turnstile";

/** Hoisted so the subscribe reference is stable across renders. */
const NEVER_CHANGES = () => () => {};

/**
 * Reads the coach entry point off the URL (APP-089).
 *
 * `?rol=koc` in both locales rather than a localized param, because the link is written by us and a
 * marketing page pointing at `/kayit?rol=koc` should keep working from anywhere. Anything else,
 * including a missing value, is a student — the enum on the API is what actually decides.
 */
function useCoachIntent(): boolean {
  return useSyncExternalStore(
    // The value cannot change without a navigation, which remounts this page anyway.
    NEVER_CHANGES,
    () => new URLSearchParams(window.location.search).get("rol") === "koc",
    // Server snapshot. The page is statically rendered, so the query string is unknown at build
    // time and the first paint is always the student form; the coach heading arrives on hydration.
    // `useSearchParams` would read it during render but drags the whole page into a Suspense
    // boundary, which is the same reason `readAuthNextParam` reads `window` by hand.
    () => false,
  );
}

/**
 * Whether this is the invite email's link (`?davet=1`). Null on the server, where the query string is
 * unknown (same reason as `useCoachIntent`): while signup is invite-only the page cannot pick between
 * the form and the waitlist card until it knows.
 */
function useInviteLink(): boolean | null {
  return useSyncExternalStore(
    NEVER_CHANGES,
    () => isInviteLink(new URLSearchParams(window.location.search)),
    () => null,
  );
}

function SignupSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="mx-auto h-7 w-2/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function SignupPage() {
  const translate = useTranslations("auth.register");
  const ui = useTranslations("common");
  const { signup } = useAuth();
  const availability = useAppAvailability();
  const isCoach = useCoachIntent();
  const waitlist = isWaitlistOn(availability);
  const invite = useInviteLink();
  const roomInviteCode = useSyncExternalStore(NEVER_CHANGES, readRoomInviteAuthCode, () => null);
  const { accept, reject } = useAnalyticsConsent();
  const router = useRouter();
  const showWaitlist = waitlist && invite !== null && (availability?.studentSignup === false || !invite);
  const exitThen = useAuthSheetExit();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [kvkkChecked, setKvkkChecked] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const kvkkLabelId = useId();
  const termsLabelId = useId();
  /** `mentorship.applications.open`. Null while unknown: neither the link nor the closed notice shows. */
  const [coachOpen, setCoachOpen] = useState<boolean | null>(null);

  useEffect(() => {
    if (showWaitlist) {
      router.replace({ pathname: "/", query: { waitlist: isCoach ? "coach" : "student" } });
    }
  }, [showWaitlist, isCoach, router]);

  useEffect(() => {
    let active = true;
    void fetchCoachSignupOpen().then((open) => {
      if (active) setCoachOpen(open);
    });
    return () => {
      active = false;
    };
  }, []);

  function requireLegalAcknowledgements() {
    if (!kvkkChecked) {
      setError(translate("kvkk_error"));
      return false;
    }
    if (!termsChecked) {
      setError(translate("terms_error"));
      return false;
    }
    return true;
  }

  function applyAnalyticsChoice() {
    applyAuthAnalyticsChoice(readAuthAnalyticsChecked(), { accept, reject });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) return;
    setError(null);
    setBusy(true);
    const data = new FormData(e.currentTarget);
    if (!kvkkChecked || data.get("kvkk") !== "on") {
      setError(translate("kvkk_error"));
      setBusy(false);
      return;
    }
    if (!termsChecked || data.get("terms") !== "on") {
      setError(translate("terms_error"));
      setBusy(false);
      return;
    }
    applyAuthAnalyticsChoice(data.get(AUTH_ANALYTICS_FIELD) === "on", { accept, reject });
    try {
      const user = await signup({
        displayName: String(data.get("displayName")),
        email: String(data.get("email")),
        password: String(data.get("password")),
        kvkkAccepted: true,
        termsAccepted: true,
        ageEligibilityConfirmed: true,
        ...(turnstileToken ? { turnstileToken } : {}),
        // Grants COACH, which shapes the onboarding and the home surface. It authorizes nothing on
        // its own: the invite code needs a verified email and a registry row this account does not
        // have yet. See `signupSchema.intent`.
        ...(isCoach ? { intent: "COACH" as const } : {}),
      });
      const lpSource = readSeoLpSource();
      trackProductEvent("sign_up", {
        method: "email",
        intent: isCoach ? "coach" : "student",
        ...(lpSource ? { lp_source: lpSource } : {}),
      });
      const destination = postAuthDestination(user, readAuthNextParam(), availability);
      // Fetched while the sheet leaves, so the handover has nothing left to wait for.
      // @ts-expect-error -- a validated internal path, transported as a plain string.
      router.prefetch(destination);
      exitThen(() => {
        // @ts-expect-error -- a validated internal path, transported as a plain string.
        router.push(destination);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
      setTurnstileToken(null);
      setTurnstileResetKey((value) => value + 1);
    }
  }

  if (waitlist && (invite === null || showWaitlist)) return <SignupSkeleton />;

  // Coach intake unknown yet: a placeholder, never a form that may be closed. An invited coach was
  // let in by the invite itself, so neither gate applies to the invite link while invite-only is on.
  // In open mode an old `davet=1&rol=koc` link is just a coach signup and the intake gate holds.
  const invitedCoach = waitlist && invite === true;
  if (isCoach && !invitedCoach && coachOpen === null) return <SignupSkeleton />;

  // Coach intake shut: say so instead of offering a form the API would refuse on submit.
  if (isCoach && !invitedCoach && coachOpen === false) {
    return (
      <div className="flex flex-col gap-4">
        <SectionHeading as="h1" className="items-center text-center">
          {translate("coach_closed_title")}
        </SectionHeading>
        <p className="text-center text-sm" style={{ color: "var(--color-secondary)" }}>
          {translate("coach_closed_body")}
        </p>
        <p className="text-center text-sm" style={{ color: "var(--color-secondary)" }}>
          {translate("login_prompt")}{" "}
          <AuthNavLink href="/login">{translate("login_link")}</AuthNavLink>
        </p>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
      <SectionHeading as="h1" className="items-center text-center">
        {isCoach ? translate("title_coach") : translate("title")}
      </SectionHeading>
      {isCoach && (
        <p className="text-center text-sm" style={{ color: "var(--color-secondary)" }}>
          {translate("coach_intro")}
        </p>
      )}
      <Field
        label={translate("name")}
        name="displayName"
        autoComplete="name"
        required
        minLength={2}
      />
      <Field
        label={translate("email")}
        name="email"
        type="email"
        autoComplete="email"
        required
      />
      <Field
        label={translate("password")}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        revealLabels={{ show: ui("show_password"), hide: ui("hide_password") }}
      />
      <div className="flex flex-col gap-2 text-sm" style={{ color: "var(--color-body)" }}>
        <div className="flex items-start gap-3">
          <CheckBox
            checked={kvkkChecked}
            onChange={setKvkkChecked}
            name="kvkk"
            value="on"
            required
            aria-labelledby={kvkkLabelId}
            className="t-check-accent mt-1"
          />
          {/* The checkbox asserts the notice was READ, so it has to be reachable from right here. */}
          <span id={kvkkLabelId}>
            {translate.rich("kvkk", {
              link: (chunks) => <LegalLink slug="kvkk-aydinlatma">{chunks}</LegalLink>,
            })}
          </span>
        </div>
        <div className="flex items-start gap-3">
          <CheckBox
            checked={termsChecked}
            onChange={setTermsChecked}
            name="terms"
            value="on"
            required
            aria-labelledby={termsLabelId}
            className="t-check-accent mt-1"
          />
          <span id={termsLabelId}>
            {translate.rich("terms", {
              link: (chunks) => <LegalLink slug="kullanim-kosullari">{chunks}</LegalLink>,
            })}
          </span>
        </div>
        <AuthCookieConsent />
      </div>
      <SignupTurnstile onToken={setTurnstileToken} resetKey={turnstileResetKey} />
      <FormError message={error} />
      {/* A refused Google signup comes back here (`?davet=1&googleError=…`) with its reason. */}
      <GoogleAuthFeedback />
      <SubmitButton busy={busy} disabled={Boolean(turnstileSiteKey && !turnstileToken)}>{translate("submit")}</SubmitButton>
      <GoogleAuthButton
        mode="signup"
        onBeforeStart={() => {
          if (!requireLegalAcknowledgements()) return false;
          applyAnalyticsChoice();
          return true;
        }}
      />
      <p className="text-center text-sm" style={{ color: "var(--color-secondary)" }}>
        {translate("login_prompt")}{" "}
        <AuthNavLink href={roomInviteCode ? { pathname: "/login", query: { next: `/join-room?kod=${roomInviteCode}` } } : "/login"}>
          {translate("login_link")}
        </AuthNavLink>
      </p>
      {/* Quiet, and below the fold of the form on purpose. Registration is open to anyone who wants
          it, but a loud second button would invite every new student to wonder if they should be a
          coach — the intake is self-service, not something to upsell. Hidden while the intake is shut,
          and while signup is invite-only: the invite, not this link, decides the role then. */}
      {!isCoach && !waitlist && coachOpen === true && (
        <p className="text-center text-sm" style={{ color: "var(--color-secondary)" }}>
          {/* Object form, not a string: `@/i18n/navigation` types hrefs against the route map, so
              the query has to travel beside the pathname rather than glued onto it. */}
          <AuthNavLink href={{ pathname: "/signup", query: { rol: "koc" } }}>
            {translate("coach_link")}
          </AuthNavLink>
        </p>
      )}
    </form>
  );
}
