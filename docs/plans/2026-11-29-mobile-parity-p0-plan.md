# APP-142 Mobile Parity P0 Inventory Plan

**Goal** — Compare Agent P’s Android screens with the 390 px web experience and produce a prioritized, evidence-backed inventory for the owner’s P1–P3 scope decision.

**Approach** — Trace current route and API ownership, then compare the two clients locally with matched QA roles and states. P0 is read-only QA and documentation.

**Stack** — Chrome, Expo SDK 58, Expo Router, React Native, `Puhu_Pixel`, NestJS `/v1`.

**References** — `.superpowers/parity/2026-11-29-mobile-parity/prompts.md`, `AGENTS.md`, `DESIGN.md` §§1, 6 and 11, `docs/copy/voice.md`, and the forum, community, identity and mentorship feature docs. The 24 November route and API tables provide starting points for verification against the current branch.

## Scope and setup

- [ ] After owner approval, reread the shared ledger. If absent, initialize it without replacing any concurrent Q entries. Check Postgres `5433`, API `3001`, web `3000`, Metro `8081` and the `Puhu_Pixel` emulator. If the shared stack is down, start it per `mobile-emulator-run-recipe` and record the process owners in `SÜREÇLER`. Record and announce any API restart before acting.
- [ ] Capture the web reference first if Q has the emulator. Record `EMÜ P: hh:mm–hh:mm` before operating Android and release the reservation after capture. Use existing QA sessions. If a login, password, usable token, role or fixture is missing, continue the reachable screens and record the blocked state. Log every QA data write in the ledger. Exclude credentials, token values and personal data from artifacts and reports.
- [ ] Work in the main checkout on `feature/APP-142-mobile-parity`. Leave Q’s study table contents and R’s store, subscription, `/davet`, App Links and push work outside the inventory. P0 changes only this plan, the P ledger entry and local evidence.

## Compare live screens

| Area | Screen coverage |
| --- | --- |
| Auth | Welcome, login, student and coach signup, waitlist, forgot password, web reset password and email verification. Capture the actual Android destination for any route without an equivalent screen. |
| Community | Discovery, feed tabs, rooms and room detail, league, grouped search, saved items, member profile, message and question details, comment detail, compose sheets and room management. Record Community’s Masalar entry under P and leave its content to Q. |
| Mentorship | My Coach with and without a link, student weekly report and coach invitation, coach roster, student detail tabs, and the coach profile via both mobile entry points. |
| Settings and profile | Student and coach settings, web `/ayarlar` and `/profil`, profile edit, email verification resend, appearance, account actions and relevant sheets. |

- [ ] Open each in-scope screen in 390 CSS px Chrome and Android with the same locale, role, theme and comparable QA data. Compare content order, spacing, Nunito hierarchy, colors, cards, sheets, icons, interaction and copy. Record observable loading, empty and error states plus keyboard, Android Back, 44 dp touch areas and accessibility labels. Record when data, role or feature flags prevent a check.
- [ ] Save and open each pair under `apps/mobile/.expo/qa/2026-11-29-parity/` as `P0-<screen>-web.png` and `P0-<screen>-android.png`. Use state or role in `<screen>` where it disambiguates a pair. If a surface cannot be reached, link to the genuine fallback capture if available and document what could be observed.
- [ ] Verify the candidate calls in the live UI and current client/controller sources. Cover following feed, trends, follow suggestions, tag suggestions, post and thread edits, thread pin, thread and answer restore, password reset, email verification and resend. Check equivalent paths, such as `GET /v1/forum/feed?scope=following`, and distinguish existing capability from a UI gap. Verify permission-gated actions where an existing QA role allows it. Use source evidence for mutation paths whose live test would require credentials or unavailable QA fixtures.

## Evidence and approval

- [ ] Run `pnpm --filter @mentor/mobile typecheck`, `pnpm --filter @mentor/mobile lint` and `pnpm --filter @mentor/mobile test`. Record each result and any failure attributable to a parallel change. For P0 the paired captures are the baseline. For later screen changes, the Android gate also requires both themes at 360 dp and 1.3 font scale.
- [ ] Update `## P · P0 ✅/⏳` in the shared ledger with one table containing screen, missing function, visual difference and P1/P2/P3 priority. Include source and capture paths, files, gate results, QA DB writes and open items. Clear any remaining emulator reservation.
- [ ] Report the P0 evidence and remaining gaps in Turkish. Obtain the owner’s P1–P3 scope and order decision, and separate approval to commit the P0 plan. Commit only explicitly approved P-owned paths. The branch stays local.
