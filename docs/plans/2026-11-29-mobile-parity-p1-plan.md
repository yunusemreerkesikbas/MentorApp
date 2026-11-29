# APP-142 Native Auth Links Implementation Plan

**Goal** — Open the native password reset and email verification screens from the two Turkish email paths and match the web flow in TR and EN.

**References** — The P0 ledger, the web `reset-password` and `verify-email` pages, `docs/features/identity.md`, and the [Expo Router native link guide](https://docs.expo.dev/router/advanced/native-intent/).

## Constraints

- Work in the main checkout on `feature/APP-142-mobile-parity`. Reuse the generated API operations, shared Zod schemas, and mobile `AuthFormScreen` and UI components. Agent R owns operating-system link registration and the release configuration.
- Keep link and mutation tokens in memory. Use disposable QA accounts and the local console email sink. Record writes and session effects in the ledger with credentials and tokens omitted.
- Proposed copy decision for owner approval. Keep the web wording and replace the final exclamation mark in the email verification success message with a period in both languages to meet the Companion voice rule.

## 1. Route the two incoming links

- [x] Reserve `apps/mobile/src/app/+native-intent.tsx` in the shared ledger, check Q's reservations, and reread the file immediately before the additive edit. Add failing cases in `apps/mobile/src/lib/auth-link.spec.ts`, then add the smallest pure mapping logic in `apps/mobile/src/lib/auth-link.ts` while preserving the existing Google callback handling.
- [x] Route `/sifre-sifirla` to `/reset-password` and `/eposta-dogrula` to `/verify-email`. Cover the official HTTPS origin, app-relative paths, and Expo Go's `/--/` input during local QA. Pass through only a single token value as an encoded query parameter. Missing, empty or duplicate tokens reach the destination's invalid-link state. Keep the existing callback and unrelated-path return values for both cold and warm invocations. Test malformed URLs, off-origin HTTPS, path lookalikes and encoded token values.
- [x] In `apps/mobile/src/app/(auth)/_layout.tsx`, allow the two canonical screens through the authenticated redirect. Test the route condition and exercise a signed-in warm link on Android. Release the `+native-intent.tsx` reservation after the edit is verified.

## 2. Implement the native flows

- [x] Add `apps/mobile/src/app/(auth)/reset-password.tsx` and `verify-email.tsx`. Put their TR and EN copy in `apps/mobile/src/i18n/auth-tr.ts` and `auth-en.ts`, with matching keys. Read this screen-local catalog using the existing locale provider. Keep common messages on `useTranslations`.
- [x] Reset shows the web's new-password form, pending, localized API error and success states. Validate with `resetPasswordSchema` and call `authControllerResetPassword` on explicit submission. Guard duplicate submissions, clear the password on success, and ask the existing auth provider to reconcile an active session. Backend session revocation determines whether the signed-in user remains signed in.
- [x] Verify shows the web's missing-link, pending, success and localized API error states. Validate the token with `verifyEmailSchema` and call `authControllerVerifyEmail` once per mounted token. Use the web's in-flight request pattern across repeated effect setup, and ignore stale results on navigation or token change. Invalidate the existing current-user query after success so Settings reloads its verification badge. Leave the existing resend action in Settings as the entry point for a fresh verification email.
- [x] Start with failing tests for new link and request-state logic. Cover duplicate submissions, rejected request replay, the next token request, locale key parity, and missing link tokens. Use 44 dp targets, accessible labels, live announcements and the backend's localized messages.

## 3. Verify and hand off

- [x] Reserve Puhu_Pixel in the ledger. Verify both destinations with `adb shell am start -a android.intent.action.VIEW -d ...` on cold and warm delivery. Use synthetic values for route checks and disposable local QA tokens for success, expired or consumed links, and nonmatching signed-in accounts. Check that a password reset revokes the target's old session and that email verification updates Settings on return. Keep secrets out of captures and tool output.
- [x] Save Android light and dark evidence at 360 dp with 1.3 font scale in the round's QA directory. Restore the emulator settings and release it. Check keyboard submission and the labels exposed in the Android accessibility tree.
- [x] Run `pnpm --filter @mentor/mobile typecheck`, `lint`, and `test`. Append the usage, boundary cases and related files to `docs/features/identity.md`. Update the P1 ledger with evidence, gate results and QA writes.
- [x] Record the R handoff for `/sifre-sifirla` and `/eposta-dogrula` in Android intent filters and iOS AASA.
- [x] Obtain explicit approval to commit the P1 paths.
