# Web and Android parity QA · 2026-11-28

Branch `feature/APP-142-mobile-polish`, commit `91d88b8a`. The reference is the student web experience at phone width, with desktop checks for selected workflows. Android runtime checks used the existing signed-in QA student on an Android 15 emulator running Expo Go at approximately 411 dp, Turkish, dark theme. Playwright used local Next.js development, Chrome at 375 × 812 and 1280 × 800, and repository API fixtures. Fixture data and the Android QA student's data differ. The user scoped device QA to Android for this round. No application source or test expectations were changed.

## Findings

| ID | Priority | Evidence | Finding |
| --- | --- | --- | --- |
| QA-01 | P2 | Reproduced on Android, with a matching web assertion | With zero mock exams, open **Analiz → Gelişim** at its initial scroll position. The floating tab bar covers the lower part of **İlk denemeni gir**. Tapping the center of the button label at emulator coordinates `(540, 2205)` opens Puhu. Scroll the card above the bar and tap the same button to open the mock exam form. The top **Deneme ekle** button also works. The phone-width web test opened the form from the empty-state button before failing on a later net-format assertion. |
| QA-02 | P2 | Web Playwright passed on phone width and on desktop rerun. Android source gap | Web retains a human-coach invitation code through account creation and onboarding, then returns the student to the invitation with a separate acceptance step. Android's coach share action sends the code as text, and mobile signup and onboarding have no equivalent pending-invite handoff. The signed-in manual code-entry flow exists. A code sent to a new student therefore requires a manual return to the coach screen and re-entry. |
| QA-03 | P2 | Web Playwright passed at phone width. Android source gap | Web room owners and moderators have a management screen for join requests, member removal and report resolution. The Android room view has member actions such as join and leave and content actions such as reporting and deletion, with no room-management screen in the native route tree. The moderator role was covered by the web fixture only. |
| QA-04 | P2 | Android and web source comparison | Web offers Google sign-in and sign-up when enabled. Mobile auth screens offer email and password. The documented decision to open web settings for **linking** a Google account covers settings. Whether Google sign-in and sign-up belong in the Android release scope is open, particularly for Google-only users. Provider-backed auth was outside this run. |
| QA-05 | P3 | Android and web source comparison | Web notebook drawing supports erasing selected ink and redoing a stroke. The Android editor has a pen mode and removes the last stroke through Undo. It exposes neither an eraser nor Redo, so users cannot correct an earlier stroke in place. The Android account's notebook had zero pages. The editing difference was established from the toolbars and document handlers. |

### Evidence pointers

- QA-01. [Android analysis screen](<../../apps/mobile/src/app/(app)/(tabs)/analysis.tsx#L125>), [floating tab bar](../../apps/mobile/src/components/navigation/role-tab-bar.tsx#L60), [web empty-state click](../../apps/web/e2e/analysis.spec.ts#L153).
- QA-02. [Web invite-through-onboarding test](../../apps/web/e2e/onboarding-redesign.spec.ts#L251), [Android coach share](../../apps/mobile/src/components/mentorship/coach/coach-invite-seats-card.tsx#L59), [Android signup](<../../apps/mobile/src/app/(auth)/signup.tsx>), [Android onboarding](<../../apps/mobile/src/app/(onboarding)/index.tsx>).
- QA-03. [Web room management test](../../apps/web/e2e/community-management.spec.ts#L29), [Android room detail](../../apps/mobile/src/components/community/forum-zones-view.tsx#L168), [forum role and moderation contract](../features/forum.md#24-moderation--public-seo-qa-qapage).
- QA-04. [Web Google button](<../../apps/web/src/app/[locale]/(auth)/_components/google-auth-button.tsx#L44>), [Android login](<../../apps/mobile/src/app/(auth)/login.tsx>), [Android settings decision](../../apps/mobile/src/components/settings/settings-cards.tsx#L82).
- QA-05. [Web notebook scenarios](../../apps/web/e2e/notebook.spec.ts#L896), [Android editor controls](../../apps/mobile/src/components/notebooks/notebook-page-editor.tsx#L87).

## Execution results

| Check | Outcome | Coverage |
| --- | --- | --- |
| Android unit tests | **174 passed** | Current mobile test script via Node's TypeScript stripping. Includes welcome, session resume, photo MIME, route mapping, plan, community, notebooks, and TR/EN catalog checks. |
| Android TypeScript | **Passed** | `tsc -p tsconfig.json --noEmit` in `apps/mobile`. |
| Android smoke | **Passed with one reproduced issue** | Panel, Plan, Analiz, Puhu and Topluluk opened. In Plan, Liste, Timeline and Takvim were displayed. Analiz opened the mock exam form through the top action and the scrolled empty-state action. Puhu displayed an existing transcript and message composer. Topluluk displayed five views. The notebook desk loaded an empty notebook and the study-session entry displayed the timer and **Başla**. |
| Web Playwright, main run | **11 passed, 2 failed, 1 skipped** | Welcome and student onboarding, human-coach invite continuity, plan duration editing, weekly report attribution, notebook photo preview and the phone-width session layout. The session layout case is phone-only and skipped on desktop. |
| Web Playwright, follow-up runs | **3 passed, 1 failed** | Phone-width welcome navigation and desktop invite continuity passed on isolated reruns after first-run route timeouts. Phone-width room management passed. The phone-width Analysis case reached and opened the form from the empty-state button, then failed on the Turkish numeric expectation. |

The two first-run onboarding timeouts remain intermittent test observations. Their cause is unconfirmed. The Analysis assertion at [line 163](../../apps/web/e2e/analysis.spec.ts#L163) expects `Son net: 42.00`, while the current [locale formatter](../../packages/core/src/analysis.ts#L13) renders `Son net: 42,00` for Turkish. Treat this as a stale reference-test expectation. The initial run against an older production build was stopped when its build timestamp was identified. Its partial results are excluded from these totals.

Documented exceptions include native purchase while in-app purchase is unavailable, the web-only 3D campus tour, and community file upload on mobile. Using the web settings flow for Google account linking is also documented. [Mobile standards](../standards/mobile.md#design-parity-with-the-web)

Current Android runtime evidence is limited to the Turkish dark-theme QA student at approximately 411 dp. The 360 dp attempt did not yield a valid accessibility snapshot. Native signup through an invitation, owner/moderator flows, notebook photo persistence, full timer completion/resume, outbound Puhu requests, English/light theme, remote push on an installed build, production, and iOS remain unverified in this pass.

## Remediation verification

All five findings have implementation changes. The Analysis action precedes the guidance steps and the scroll viewport clears the floating navigation. The coach invitation carries the code to the signed-in My Coach form. Room management uses the existing forum APIs. Google sign-in and student signup use the existing provider policies with a one-time native handoff. Notebook ink editing supports an eraser and redo.

- **Passed:** 178 mobile tests, 51 focused API tests, 25 web ink tests, three shared invitation tests, and mobile, API and web TypeScript checks. The Android Expo bundle exported successfully. Six phone-width browser scenarios passed across the focused runs, with the final invite scenario also checking the localized **Uygulamada aç** link.
- **Local test database:** Migration `0144_google_mobile_attempts` enabled and forced RLS. Inside a rolled-back test transaction, the verifier check consumed zero rows for the wrong verifier, one on the first valid redeem, and zero on replay.
- **Pending runtime evidence:** The emulator loaded the new bundle, but the QA login did not reach Analysis for the final touch check. The full identity E2E suite timed out during setup. A real Google account round trip requires an installed build with the registered callback scheme and a configured backend. The migration was applied to the local test database only.
