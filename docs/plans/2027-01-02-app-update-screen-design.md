# "Update the app" screen (mobile): design and plan

Approved by the owner on 2027-01-02.

## Why

`MOBILE_ATTESTATION_MODE=enforced` will refuse e-mail sign-in, sign-up, password reset, waitlist and phone verification on
every build without Firebase App Check. Those phones only see a general security error. This screen tells them to update.
Order of the whole move: `2027-01-02-app-check-rollout.md` (arrives with PR 272).

## What each person sees

| State | Screen |
|---|---|
| Build older than the minimum, signed out | The update screen, no way around it (Apple and Google sign-in too) |
| Build older than the minimum, signed in | The update screen once per app start; "Şimdi değil" closes it. It never covers an app that is already in use |
| Same person signs out after closing it | The signed-out screen |
| Current build, minimum 0, no connection, API error, unreadable build number | Nothing |

## Approaches

1. **A minimum build number per platform in the config registry (picked).** Known before the person types anything, and
   useful for any later break. Somebody has to set the number.
2. React when the API refuses a request. Needs no setting, but the person has already filled in the form.
3. Play in-app updates or a similar native module. Changes the native layer, so an OTA update could not carry it.

Closing the screen was the owner's call: an open session keeps working under `enforced`, so nobody signed in is stopped.

## Parts

- **Config:** `mobile.min_build.ios` and `mobile.min_build.android`, integer, default 0 (off), sensitive (the admin asks again).
- **API:** `GET /v1/app/availability` also returns `minimumBuild: { ios, android }`. Additive; the web drops unknown fields.
- **App:** `expo-application` gives the native build number. It is already in every installed build through
  `expo-notifications`, so naming it in `package.json` does not change the runtime version.
- **Not built:** a version name check, release notes, "update available" hints, a per-number message.

## Constraints

- JavaScript only: `npx expo-updates runtimeversion:resolve` gives the same value before and after, on both platforms.
- Fail open: whatever cannot be read means "supported".
- Copy follows `voice.md`, companion register (no `!`).
- Setting the numbers, deploys and OTA publishes each need the owner's OK.

## Tasks

- [x] **1. Config and API.** `packages/types/src/app-availability.ts` (`MinimumBuildDto`, `PublicAppAvailabilityDto`),
  `config.catalog.ts` (under identity: it gates sign-in), `app-availability.service.ts`, admin hints. Tests in
  `app-availability.service.spec.ts`: defaults are `{ ios: 0, android: 0 }`, overrides pass through per platform, wrong
  values are refused. The web already has a test that it drops unknown fields.
- [x] **2. Rule.** `apps/mobile/src/lib/app-update.ts`: `isBuildSupported(build, minimum)` and
  `updateScreenFor({ supported, status, inside })` → `"locked" | "dismissible" | null`. Tests: older, equal, newer, 0,
  missing field, `null` and non-numeric build; signed out, signed in, loading and unreachable session; signed in and already inside.
- [x] **3. Screen.** `apps/mobile/src/components/update-app-screen.tsx`, wired in `app/_layout.tsx`; copy in `i18n/{tr,en}.ts`.
- [x] **4. Docs and checks.** `mobile.md`, `api.md`, `identity.md`; runtime version; emulator in both states.
