# Identity — Auth, Sessions, OAuth, Phone OTP & Waitlist (`modules/identity` · W1)

> Foundation bounded context: `users`, JWT + refresh rotation, Google OAuth, Turkey SMS OTP,
> profile & onboarding (`examType`), one-way follow graph, KVKK erasure, and pilot waitlist gate.

---

## 1. Overview & Architecture

`IdentityModule` is the foundation of the monorepo. Every authenticated request resolves through
its global `JwtAuthGuard` and `RolesGuard`, and every tenant-scoped DB query runs inside its RLS
context helpers (`withUserContext` / `withServiceContext`).

- **Own JWT + Session-Bound Opaque Refresh:**
  - Short-lived access JWT (~15m, includes `sid`) + 256-bit SHA-256 refresh token in an `httpOnly` cookie (`/v1/auth/refresh` for B2C web, separate `mentor_admin_refresh` at `/v1/auth/admin/refresh` for `apps/admin`), plus additive `X-Client-Platform: mobile` / `X-Refresh-Token` header rotation for native mobile (`expo-secure-store`).
  - Every protected request reloads the active account, session, and roles. Refresh rotation is transactional; replay of a rotated token revokes the entire token family. One exception covers a lost answer: for 24 hours the rotated token still works while no token issued after it has been used. Admin panel and `STAFF` accounts have no exception.
  - Password hashing uses **argon2id** with dummy-hash timing equalization on login.
- **Google OAuth (`/v1/auth/google/*`):**
  - OpenID Connect authorization code flow keyed on Google `sub` (`user_auth_accounts`).
  - **Automatic linking only with two proofs (owner decision, 2027-01-02):** Google and Apple sign-in link to an existing account with the same email when that account verified its email and the provider verified it too. For Google, the provider must also host the mailbox (`@gmail.com`, or a Workspace domain in the `hd` claim), as Google's own guidance asks. Every other match answers `AUTH_GOOGLE_LINK_REQUIRED` / `AUTH_APPLE_LINK_REQUIRED`; the student then verifies the email, or links Google on the web with an authenticated session and the current password (`POST /v1/users/me/auth-accounts/google/start`).
- **Turkey Mobile OTP (`/v1/users/me/phone/*`):**
  - Application-owned OTP challenges over `SmsPort` (`Netgsm` in prod or `disabled`), Turnstile-verified (`phone-verification`), with keyed HMAC phone fingerprints (`PHONE_FINGERPRINT_SECRET`) so raw phone numbers are never used as cross-module lookup keys.
  - Transport (`SMS_PROVIDER=disabled`, `identity.phone.enabled=false`) is decoupled from downstream policy requirements (`payments.trial.phone_verification_required`, `mentorship.phone_verification_required`).
- **Pilot Waitlist & Invite-Only Admission (`signup_invitations`, `APP-138`):**
  - When `signup.enabled=true` and `signup.pilot.enabled=true`, public signup admits only emails with an `invited` row in `signup_invitations`; visitors without an invite join the waitlist (`POST /v1/auth/waitlist`, `WaitlistModal` in energetic **Puhu** register).
  - Admin approval (`/v1/admin/waitlist`, serialized under `pg_advisory_xact_lock`) sends the `identity.signup-invitation` email (`/kayit?davet=1`). Invitations expire after 6 months (`invited_at` window enforced at read time and purged by daily cron).
- **Full-Scope KVKK Erasure (`DELETE /v1/account`):**
  - Anonymizes `users` (`deleted+<id>@anonymized.local`, `"Silinmiş Kullanıcı"`, status `DELETED` for self-service), deletes `signup_invitations` and mutable personal records across Coaching/AI/Notifications/Economy, and redacts Forum posts in place while retaining immutable financial/ledger audit trails. App Store and Google Play subscribers manage renewal in their store.

---

## 2. API Surface

| Method & Path | Purpose |
|---|---|
| `POST /v1/auth/{signup,login,refresh,logout,verify-email,forgot-password,reset-password}` | Student/coach auth lifecycle (Turnstile + enumeration-safe; supports `X-Client-Platform: mobile`) |
| `POST /v1/auth/admin/{login,refresh,logout}` | Separate admin session & `mentor_admin_refresh` cookie |
| `GET /v1/auth/google/{status,start,callback}` | Google OAuth sign-in / sign-up |
| `POST /v1/auth/google/mobile/{start,redeem}`, `GET /v1/auth/google/mobile/{browser,return}` | App-initiated Google OAuth and one-time browser handoff |
| `GET\|POST /v1/users/me/auth-accounts/google{,/start}` | Inspect or initiate password-confirmed Google linking |
| `POST /v1/auth/waitlist` | Join public invite-only pilot waitlist |
| `GET\|PATCH /v1/users/me` | Profile & onboarding (`displayName`, `username`, `examType` across `KPSS · YKS · LGS · ALES · DGS`, `avatarStorageKey`) |
| `POST /v1/users/me/verification-email` | Resend verification email (serialized under user lock) |
| `POST /v1/users/me/avatar-upload-url` | Single-use presigned R2 avatar upload ticket |
| `GET /v1/users/me/phone`, `POST .../verifications{,/:id/confirm}` | Masked phone status, OTP send, and one-use code confirmation |
| `PUT\|DELETE /v1/users/:username/follow`, `GET .../{followers,following}` | One-way public follow graph (`community.social.enabled`) |
| `DELETE /v1/account` | Irreversible self-service KVKK account erasure |

---

## 3. Geliştirmeler (Condensed Milestone Timeline)

- **2027-01-02 Google links to an existing account by itself.** A student who signed up with a password can sign in with Google without the linking step, on the web and in the app, when our account's email is verified and Google both verified the address and hosts the mailbox (`@gmail.com`, or a Workspace domain in `hd`). Any other match still answers `AUTH_GOOGLE_LINK_REQUIRED`: the student verifies the email first, or links Google on the web with the current password. An account that already has another Google profile answers `AUTH_GOOGLE_LINK_CONFLICT`. Apple keeps its own verified-email rule. See `google-auth.service.ts` and `google-oauth.ts`.

- **2027-01-02 Update screen for old app builds.** An app build below `mobile.min_build.ios` or `mobile.min_build.android` (admin config, default 0 = off) asks for an update before sign-in. It is meant for the move to `MOBILE_ATTESTATION_MODE=enforced`, which refuses e-mail sign-in, sign-up, password reset, waitlist and phone verification on builds without App Check. Signed out there is no way around it, Apple and Google sign-in included. Signed in it can be closed and returns on the next app start, because an open session keeps working.
  - **How to use:** follow "Retiring old builds" in [`mobile.md`](../standards/mobile.md). Set the numbers before `enforced`.
  - **Gotchas:** no connection, an API error or an unreadable build number never shows the screen. It cannot reach a phone whose build predates it until that phone takes the OTA update.
  - See `app-availability.service.ts`, `config.catalog.ts`, `apps/mobile/src/lib/app-update.ts`, `update-app-screen.tsx`, `_layout.tsx` and the [design](../plans/2027-01-02-app-update-screen-design.md).

- **2027-01-01 Mobile signup entries.** In invite-only mode the waitlist shows "I have an invite" only when Apple or Google sign-in is available on the phone, because an invite is redeemed with one of them. The coach entry on the welcome screen and in the signup form follows `availability.coachSignup`, as on the web. A coach form that is already open keeps its link back to student sign-up. Until the four `APPLE_*` variables are set on Render, iPhone offers neither provider. See `useSocialProviders` in `social-auth-buttons.tsx`, `waitlist.tsx`, `welcome.tsx` and `signup.tsx`.

- **2026-12-15 Mobile startup.** On app launch, one centered, labeled loading indicator appears while the entry route restores the session and checks availability. A failed session restore still offers a retry. See `apps/mobile/src/app/index.tsx` and `apps/mobile/src/app/_layout.tsx`.

- **2026-12-13 Study Room authentication return.** Open a table invitation while signed out and sign in with email or Google to resume the invite. Google sign-in accepts the localized invitation path with a valid room code and carries it back to sign-in if authentication fails. Registration availability and onboarding still apply. See `google-auth.service.ts`, `auth.controller.ts`, and `post-auth-destination.ts`.

- **2026-12-13 Refresh survives a lost answer.** If the connection drops or the app closes after the server rotated the refresh token, the student stays signed in on the next try within 24 hours. No client change or migration is needed. `rotate()` issues another token for the old one while nothing issued after it has been used. The first answer used retires the others, so if two holders both refresh, the second one ends the session for both.
  - **Gotchas:** `refresh_tokens.revoked_at` means "used" inside a live session; an unused sibling is retired through `expires_at`. Parallel refreshes now all return 200. Admin panel and `STAFF` accounts keep the strict rule (`canRecoverLostRefresh`). A stolen token replayed before its successor is used is caught at the second holder's next refresh instead of at once.
  - See `auth-session.repository.ts`, `identity.constants.ts` and `test/auth-refresh-recovery.e2e-spec.ts`.

- **2026-12-13 Failed secure storage reads on mobile.** When the phone cannot read its secure storage at startup, the app shows the retry screen and keeps the stored session. After three failed reads in one app run it opens Welcome, so an unreadable token never blocks sign-in. See `apps/mobile/src/lib/secure-token.ts`.

- **2026-12-11 Mobile UI and web parity.** Open Settings → App → Legal documents to access the six localized documents in the in-app browser. The TR/EN control uses a compact tab rail with a 44-point touch area. Mobile light-theme surfaces use the neutral tokens from the sheet and Appearance design. See `settings-cards.tsx` and `theme-provider.tsx`.
- **2026-11-23. APP-142 Phase 4 student profile on mobile.** Open Settings → Profile → Edit profile to update the display name, username, bio, website, email address, or photo. The form validates changed fields with the shared profile schema, uploads photos with the API's signed URL, and refreshes the visible identity after a successful save. A failed save keeps the editor open for retry. Email changes and recent-authentication prompts lead back to sign-in. Unverified students can request the verification link.
  - Mobile lint and TypeScript checks passed. Profile cases cover unchanged values on reopening, email normalization, field clearing, and avatar removal. The catalog check passed for TR/EN. On-device profile save, reopen, and Back are pending at 411 dp TR/light and 360 dp EN/dark because ADB could not open its local connection on `Puhu_Pixel`.
  - See `apps/mobile/src/app/(app)/profile.tsx`, `apps/mobile/src/components/profile/`, and `apps/mobile/src/lib/profile-{api,view}.ts`.

- **2026-11-28 — Google sign-in on Android (QA-04).** In an installed PuhuKoç build, select **Continue with Google** on sign-in or student sign-up after accepting the required terms. Complete Google in the system browser and tap **Return to PuhuKoç**. The flow uses the existing Google OAuth flag, callback, account linking and admission rules. The browser hands off without a token and the app exchanges its verifier once against a temporary RLS-protected attempt. Install migration `0144_google_mobile_attempts` before serving the new API. Expo Go lacks the registered callback scheme. See `google-mobile-auth.service.ts`, `google-mobile.controller.ts`, and the mobile `google-auth-button.tsx`.

- **2026-11-27 — Android username validation.** Enter an invalid username in the onboarding profile or profile editor to see the rule beside the field, in Turkish or English. Both forms use the existing shared username schema. See `profile-step.tsx` and `profile-edit-sheet.tsx`.

- **2026-11-27 — Revoked Android sessions.** After an account is deleted on web, the next rejected Android request checks the refresh token. If it has been revoked, Android clears the local session and returns to Welcome. The original rejected operation is sent once. See `packages/api-client/src/http.ts` and the mobile auth provider.

- **2026-11-27 — Android keyboard login.** Press the keyboard action in the password field to submit the same validated form as the sign-in button. See `apps/mobile/src/app/(auth)/login.tsx`.

- **2026-11-20. Mobile Settings and auth layout.** Settings presents the student identity, email verification state, and grouped account actions. Open Theme or Language to choose a preference in a native sheet. Login, signup, and password recovery share the phone-sized auth panel and use the existing auth handlers. Puhu looks toward text fields and covers his eyes when the password field has focus. Signup’s consent checkboxes and legal links are still separate touch targets. See `apps/mobile/src/components/{auth,settings}/` and `apps/mobile/src/app/(auth)/`.

- **2026-11-17 — Android password recovery QA:** Verified login → forgot password, empty/invalid email feedback, identical success copy for registered and unknown addresses, and an offline retry retaining the exact email. Local emails opened the existing `/sifre-sifirla` and `/en/reset-password` pages in Android Chrome; both languages completed password changes. The old password was rejected in the native login, the new password signed in, used links returned 400, and two earlier access/refresh sessions returned 401 after each reset. A native session opened before the second reset returned to Welcome on cold start. At 360 dp, both actions remain reachable above the keyboard; Android back closes the keyboard, then returns to login. The dedicated, gitignored recovery account record holds the current password for subsequent QA. Returning to the native app is manual; the browser's back-to-login link opens web login. Related files: `apps/mobile/src/app/(auth)/{login,forgot-password}.tsx`, `apps/web/src/app/[locale]/(auth)/reset-password/page.tsx`, `apps/api/src/modules/identity/infrastructure/auth-session.repository.ts`.

- **2026-11-16 — Mobile onboarding username feedback:** Leave the username field to see an inline message if the value fails the shared username rules. A valid edit clears the message and enables Continue. See `apps/mobile/src/components/onboarding/goal-profile-steps.tsx`.

- **2026-11-16. Legal links in mobile signup.** Open the KVKK notice and terms of use from their respective signup checkboxes. The links use the official public documents in the app's language and open the device browser. Returning keeps the filled form and each checkbox choice. Related files include `apps/mobile/src/app/(auth)/signup.tsx` and `apps/mobile/src/lib/signup-legal.ts`.
- **2026-11-19 — Sprint 7 waitlist conversion analytics & KVKK metadata/redirect:** Separated waitlist CTA clicks (`waitlist_cta_click`) from server-verified waitlist joins (`waitlist_signup`) in `SignupCta` and `WaitlistModal`, preserving anti-enumeration on `POST /v1/auth/waitlist` while deduplicating repeated same-session submissions via a non-reversible FNV-1a hash (`claimWaitlistSignupConversion`). Added page-specific meta and OpenGraph/Twitter descriptions to all `/yasal/[slug]` documents (including `/yasal/kvkk-aydinlatma`) and a permanent 308 redirect from `/yasal/kvkk` (and `/en/legal/kvkk`) to the canonical notice. Related files: `apps/web/src/components/waitlist/{signup-cta,waitlist-modal}.tsx`, `apps/web/src/lib/{analytics,lp-attribution,legal}.ts`, `apps/web/src/app/[locale]/legal/[slug]/page.tsx`, `apps/web/next.config.ts`.

- **2026-11-18 — Web identity form hydration guard:** Login, signup and password recovery/reset submit buttons stay disabled until their client handlers are ready. All password forms, including Google account linking, explicitly use POST; phone verification forms do too. This prevents native GET submission from putting private fields in the URL before hydration. JavaScript remains required for authentication. Added `e2e/auth-hydration.spec.ts`: 18 TR/EN browser checks cover disabled JavaScript, delayed hydration, click/Enter, native POST fallback and normal API submission with dummy data. Related files: `src/components/form.tsx`, `(auth)/*/page.tsx`, `profile/_components/google-account-card.tsx`, `components/phone-verification-card.tsx` under `apps/web`.

- **2026-11-11 — Direct signup waitlist backdrop:** In pilot or closed mode, direct signup links that lead to the waitlist open the existing modal over the localized public landing. Visit /kayit (or /en/signup) to open the student modal and add rol=koc for the coach variant. Dismissing the modal clears the waitlist query. Pilot invitation links still open the signup form when signup is enabled. Related files: apps/web/src/app/[locale]/(auth)/signup/page.tsx, landing/landing-waitlist.tsx, apps/web/e2e/waitlist.spec.ts.

- **2026-11-09 — Mobile Auth, Waitlist, 5-Exam Onboarding & SMS OTP (`apps/mobile`, Phase 2.1):** Extracted shared auth/waitlist helpers (`hasCompletedOnboarding`, `postAuthDestination`, `isWaitlistOn`, `opensWaitlist`, `isWaitlistEmail`) and the student/coach onboarding step machine (`nextOnboardingStep`, `previousOnboardingStep`, `onboardingProgress`) into `@mentor/core` (shared by `apps/web` and `apps/mobile`). Shipped mobile `welcome`, `login`, `signup` (`STUDENT` & `COACH` intent + KVKK/Terms), `forgot-password`, `waitlist` (`POST /v1/auth/waitlist`), multi-step 5-exam onboarding (`PATCH /v1/users/me`, `PUT /v1/coaching/vision`, `POST /v1/mentorship/coach-registration`), and Settings live exam switcher + Turkey SMS OTP phone verification (`/v1/users/me/phone/*`). Related files: `packages/core/src/{onboarding,auth-flow}.ts`, `apps/mobile/src/app/(auth)/*`, `apps/mobile/src/app/(onboarding)/index.tsx`, `apps/mobile/src/components/{onboarding,settings}/*`.

- **2026-11-09 — Mobile Refresh Token Rotation (`X-Client-Platform: mobile`):** Added additive mobile client support on `POST /v1/auth/{login,signup,verify-email,refresh,logout}` and `GET /v1/auth/google/callback`. When `X-Client-Platform: mobile` is sent, `AuthController` includes `refreshToken` in the `AuthSession` JSON response so the Expo app can persist it in hardware-backed `expo-secure-store` (`Keychain` / `EncryptedSharedPreferences`), and `/v1/auth/refresh` + `/v1/auth/logout` accept `X-Refresh-Token` when the `httpOnly` cookie is absent. Web B2C and Admin `httpOnly` cookie flows remain unchanged. Related files: `apps/api/src/modules/identity/presentation/auth.controller{,.spec}.ts`, `packages/types/src/auth.ts`, `packages/api-client/src/http.ts`, `apps/mobile/src/lib/secure-token.ts`.

- **2026-11-08 — Waitlist opening and closing motion:** The native backdrop now fades with the existing card motion: 250ms on mobile, 200ms on desktop, and 150ms on dismissal. The shared Modal exposes its existing open/closing state so waitlist-only styles can synchronize without timers or a second animation library. Reduced motion disables the backdrop transition; X, Escape, backdrop dismissal and success completion keep the existing close lifecycle and focus restoration. Modern browsers use `@starting-style` for the entry fade; older browsers retain the card motion and may show the scrim immediately. Related files: `packages/ui/src/components/modal.tsx`, `apps/web/src/components/waitlist/waitlist.css`, `apps/web/e2e/waitlist.spec.ts`.

- **2026-11-08 — Centered Desktop Auth:** Login, signup, password recovery/reset and email verification share a centered desktop card with the existing rim-gripping Puhu and focus reactions. Removed the desktop narrative column and its unused TR/EN copy; form titles are now primary headings. Mobile sheet placement and mascot visibility remain unchanged, desktop keeps the handle hidden, and long forms scroll with the page. Related files: `(auth)/_components/auth-shell.tsx`, `(auth)/*/page.tsx`, `globals.css`, `e2e/auth-layout.spec.ts`, `e2e/onboarding-redesign.spec.ts`.
- **2026-11-08 — Landing Login Waitlist Entry:** Student and coach landing navigation now uses the existing `SignupCta` for login: when `signupWaitlist` is on (or availability is unknown), it opens the waitlist modal. Invited pilot users continue through the modal's existing login link; open signup restores direct login navigation. No new route or admission policy. Related files: `apps/web/src/app/[locale]/_components/landing/landing-nav.tsx`, `apps/web/e2e/waitlist.spec.ts`.
- **2026-11-05 — Pilot Waitlist Admission (`APP-138`), Resend Lock & 29-Table RLS Force Hardening (`0141`, `0142`):** Shipped `signup_invitations` waitlist flow (`POST /v1/auth/waitlist`, admin `/waitlist`, `WaitlistModal` in energetic Puhu voice), added advisory locks on waitlist capacity and user locks on verification-email resends, cleaned up waitlist PII on KVKK erasure, and enforced `ENABLE + FORCE ROW LEVEL SECURITY` across all 29 user/behavioral/queue tables (`0142_rls_force_hardening.sql`).
- **2026-11-03 — Shared 5-Exam Onboarding (`ALES` & `DGS`, `APP-132`):** Connected student and coach onboarding and settings to `EXAM_CATALOG` (`KPSS · YKS · LGS · ALES · DGS`).
- **2026-10-28..31 — Localized Auth Emails (`Resend`), Turnstile Preflight & Strict-Mode Verify Guard:** Preserved `Accept-Language` (`tr`/`en`) in queued auth emails via `Resend`, verified Cloudflare Turnstile replay protection, and deduplicated Strict-Mode email verification POSTs.
- **2026-10-02..15 — Turkey Mobile SMS OTP (`Netgsm`) & Phone-Optional Rollout Switches (`APP-114`):** Shipped `/v1/users/me/phone/*` OTP challenges, HMAC phone fingerprints, and independent requirement switches.
- **2026-09-05..23 — Session-Bound JWT (`sid`), Separate Admin Refresh Cookie & Google Account Linking (`0102`):** Hardened server-side sessions, isolated `/v1/auth/admin/*` cookies, and shipped password-confirmed Google OAuth linking.
- **2026-07-15..25 — W1 Foundation, Follow Graph & Full KVKK Erasure (`0006–0008`, `APP-022`, `WP-K`):** Built JWT + argon2 auth, RLS helpers, one-way follow graph, and cross-module KVKK anonymization.

- **2026-11-29 — APP-142 native auth email links.** Open `/sifre-sifirla` from the reset email to enter a new password, or open
  `/eposta-dogrula` to verify the email and refresh the verification badge in Settings. Both mobile screens accept signed-in
  and signed-out entry. The API enforces expiry, single use, and session revocation. Email handoff from the operating system
  depends on the release App Links and AASA registrations for the two Turkish paths. See `apps/mobile/src/app/+native-intent.tsx`,
  `apps/mobile/src/app/(auth)/{reset-password,verify-email,_layout}.tsx`, and `apps/mobile/src/lib/auth-link.ts`.

- **2026-11-30 — APP-142 Android auth sheets.** Sign-in and registration use the web-style field spacing, Puhu rim art,
  and a circular Google action where native Google is enabled. Use the eye button to reveal or hide the password.
  On signup, select the required KVKK and terms checkboxes beside the legal links and use the footer to switch roles.
  Recovery and email-link screens share the compact sheet with a back button. With `signupWaitlist` on, registration
  opens an illustrated sheet and sends the selected role and current locale with the email. Waitlist submission in an
  environment with Turnstile still requires a challenge token. See `apps/mobile/src/app/(auth)/*` and
  `apps/mobile/src/components/auth/*`.

- **2026-11-30 — APP-142 Android settings and profile parity.** Student and coach Settings use the phone web's identity hierarchy,
  framed avatar, email status and grouped cards. The Premium student mark and coach data-scope notice follow their role.
  Use the pencil to edit a profile, Appearance to choose a theme, and the account exam row to choose the exam and KPSS level.
  Account deletion uses a separate confirmation sheet. See the mobile Settings route and `apps/mobile/src/components/settings/`.

- **2026-12-03 · APP-142 account deletion and iOS sign-in.** Open `/hesap-silme` or `/en/account-deletion`
  from a browser to read the deletion instructions and continue to **Delete my account** after sign-in.
  The action still requires explicit confirmation and recent authentication. In mobile Settings, store subscribers
  can open their store's subscription management from the confirmation sheet and delete their account immediately.
  Google is offered on iOS only while the device and API can also offer Apple sign-in.
  See the web account deletion route, mobile `account-card.tsx` and `social-auth-buttons.tsx`.

- **2026-12-03 · APP-142 mobile session refresh and sign-out.** Sign out from Settings before handing
  off a device. The app discards earlier refresh results after sign-out or account replacement,
  orders SecureStore token writes and deletes, and retries expired requests only within the same
  session. See `apps/mobile/src/providers/auth-provider.tsx`, `apps/mobile/src/lib/secure-token.ts`,
  and `packages/api-client/src/http.ts`.

### 2026-12-08 · Mobile prelaunch hardening

The mobile rate-limit-only flow uses shared hourly PostgreSQL ceilings for password signup (50), waitlist (100) and recovery (50) after the IP check. Tune identity.auth_rate.mobile_* for rollout. Keep signup.pilot.enabled=true during the invitation-only pilot. Verify a native challenge before opening signup. Production store builds and OTA updates require the release HTTPS API origin. See MobileClientShieldService and apps/mobile/app.config.ts.

### 2026-12-09 · Mobile intake after device verification

Password signup, waitlist and recovery share their respective PostgreSQL hourly limits across all API instances in both mobile shield modes. An accepted device proof still consumes the applicable intake quota. Rejected proofs stop before that quota. Configure the existing identity.auth_rate.mobile_* limits. See MobileClientShieldService and its regression tests.

### 2026-12-09 · Firebase App Check for native authentication

Set EXPO_PUBLIC_APP_CHECK_ENABLED=true in the matching EAS build and update environments. Configure the Android GOOGLE_SERVICES_JSON and iOS GOOGLE_SERVICES_PLIST file variables for the exact application identifiers. Register Play Integrity (Play signing certificate SHA-256) and App Attest (Apple Team ID, signed distribution entitlement) in Firebase. Use a separate Firebase project for staging and keep debug providers out of the release project. Build fresh binaries. The mobile API client requests a limited-use token for each password login, signup, waitlist, recovery and phone-verification POST, including HTTP retries.

The API uses Application Default Credentials. On Render, mount a secret file, set GOOGLE_APPLICATION_CREDENTIALS to its path and grant the service account the Firebase App Check Token Verifier role. Configure FIREBASE_APP_CHECK_PROJECT_ID, FIREBASE_APP_CHECK_IOS_APP_ID and FIREBASE_APP_CHECK_ANDROID_APP_ID. On the staging API set MOBILE_ATTESTATION_MODE=enforced and check fresh proofs, rejection of replay and wrong-app proofs, sign-in and signup on signed devices. Keep the public API on rate_limit_only until compatible builds are distributed and verified. Old clients cannot use the guarded routes in enforced mode. Roll back the API mode if needed. The installed app ID and consumed-token result are checked server-side. See FirebaseAppCheckVerifier and firebase-app-check.ts.

### 2026-12-10 · Android staging via Play internal testing

The EAS pilot-play profile extends preview and generates a store AAB for com.puhukoc.app.staging with App Check enabled and its own update channel. Its submission profile targets the internal track as a draft. Supply the puhukoc-staging Firebase client file and staging API origin before building. Link the staging Play app to the staging Cloud project and register the Play app signing certificate SHA-256 with Firebase. Install from the internal test invitation for the signed-device check.

### 2026-12-10 · iOS staging via TestFlight

Use the pilot-testflight build profile for the com.puhukoc.app.staging bundle. Configure the preview environment with the staging HTTPS API and the puhukoc-staging GoogleService-Info.plist file before building. Use the pilot-testflight submission profile to target the PuhuKoç Staging App Store Connect record (Apple ID 6845422059). Check registration and login on a physical iPhone using the TestFlight build before enforcing App Check.

The pilot-testflight profile checks EXPO_PUBLIC_API_URL before generating native configuration. It requires a staging HTTPS origin and rejects the production API hostname.

### 2026-12-10 · App Check dependency patch

Pin the Firebase Firestore dependency on grpc-js to 1.14.7 through the pnpm workspace override for GHSA-m9gg-hp2v-232j. Frozen installs pick up the patched dependency through pnpm-lock.yaml.
The Expo config imports the Node URL implementation so the pilot origin check also passes React Native TypeScript validation.

### 2026-12-15 · Mobile avatar and notebook photos

Choose a photo in Settings, onboarding or a notebook as usual. The app converts unsupported and oversized images on-device before requesting a single-use ticket. It keeps small compatible originals and uploads raw bytes in the foreground. Avatar and notebook limits stay at 2 MiB and 5 MiB respectively. The new native Expo ImageManipulator dependency requires a fresh TestFlight build. See `apps/mobile/src/lib/device-photo.ts`, `photo-preparation.ts`, `avatar-upload.ts` and `notebook-api.ts`.
