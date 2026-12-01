# APP-142 Android Visual Parity Implementation Plan

**Goal** — Close the visual gaps from the P0 inventory on the Android auth, community, mentorship, and settings surfaces.

**References** — The P0 ledger, matching 390 px web captures, P1 and P2 Android evidence, `DESIGN.md` §§1, 6, 9–11, `docs/standards/mobile.md`, and `docs/copy/voice.md`.

Reuse mobile theme tokens, Nunito, the existing sheets and cards, and Puhu art. Keep the established API behavior and the P1 and P2 flows. Compare Empty, Loading, Error, and populated screens with matched roles and data. Keep Q's study table content and R's store and link registration work outside the visual pass.

## 1. Auth screens

- [x] Compare the four welcome slides, login, student and coach signup, recovery, waitlist and the P1 link screens. Match spacing, art placement, title hierarchy, field and button styling, and the Google and password visibility controls with the 390 px web states. Use the existing authentication and consent payloads. Verify keyboard, Android Back, focus, and dynamic type.
- [x] Check the local waitlist flag before comparing its web modal with the native sheet. Record the reached state with the same flag on both clients.

## 2. Community screens

- [x] Match discovery, feed, rooms and room detail, the study table tab entry, league, saved content, and the member profile. Use the web order for actions, cards, text hierarchy, empty states, and content filters. Preserve the P2 ranking, trends, and actions.
- [x] Match search, both composers, thread/question and comment detail, and the room management queue. Check the web and mobile sheets, result and status labels, icons, and transitions at 360 dp and 1.3 font scale. Use populated QA content and a scoped moderator fixture as needed.
- [x] Explain the existing minimum title length when an edit sheet disables Save for a short title.

## 3. Mentorship and settings

- [x] Match My Coach, coach invitation, weekly report, coach roster, student detail and coach profile. Compare linked and unlinked states where a verified local QA fixture can reach them. Coach report PDF export is pending a separate scope decision.
- [x] Match the student and coach settings, profile identity, email verification badge, appearance and account sheets. Match order, text, state, touch target and navigation. Keep private data out of evidence.

## 4. Verification and approval

- [x] Reserve Puhu_Pixel in the shared ledger. Compare changed screens in light and dark at 360 dp and 1.3 font scale, using the 390 px web baseline. Save paired evidence. Confirm 44 dp actions, accessible names and reduced-motion behavior. Run mobile typecheck, lint and tests, and scoped API checks only if the API changes.
- [x] Restore the emulator, record QA writes and remaining gaps, and add short entries to the affected feature timelines. Request explicit approval for a P3-only local commit.

## Verification notes

- Local API availability returned `signupWaitlist=false`. The signed-out welcome opened signup. The waitlist sheet was exercised through its native preview route without submitting an email.
- All four welcome slides were exercised on Android. The presentation lives in `components/welcome`, outside the assigned edit paths. The shared notification card lives in `components/notifications`.
- The linked student fixture had no published weekly review. The coach could open the corresponding weekly draft. The published student view still needs a finalized local fixture for an end-to-end comparison.
- The 390 px P0 references include loading-only screenshots for some Premium and coach states. Use populated P0 references where available and account for the native navigation and larger Android font scale when comparing.

- Device QA confirmed the warning and disabled Save for a three-character title in both themes. The QA room membership returned to MEMBER and both temporary posts were removed. The existing invitation was previewed in dark mode. The invitation form without a code was checked in both themes.
- The mobile typecheck, lint, 225 package tests, and focused coach week test passed. The emulator returned to the Test 1 dashboard in dark mode at 1080×2400, density 420 and font scale 1.0.
