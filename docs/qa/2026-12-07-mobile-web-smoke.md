# Mobile and web smoke QA · 2026-12-07

Reference surfaces are the Android `Puhu_Pixel` emulator and Chromium at phone width. Compare hierarchy, legibility, scroll position, touch targets, keyboard and system insets, light/dark contrast, and TR/EN presentation. A native navigation pattern may differ from web if it preserves the action and information.

## Release scenario matrix

| ID | Priority | User steps | Pass criteria |
|---|---|---|---|
| AUTH-01 | P0 | Open either client signed out. Start signup, leave one required consent unchecked, accept all required consents, and create a fresh student with a unique email. | Before launch the closed signup gate remains effective. With launch flags, both accept signup with all consents, without phone OTP, and continue to the expected verify/onboarding step. |
| AUTH-02 | P0 | Sign in with the same test student on web and Android. Background and reopen Android, then sign out and tap Back. | Account and exam agree. A normal restart preserves the session. Logout returns to auth and Back cannot reopen private screens. |
| ONB-01 | P0 | Finish onboarding for one exam, leave a second account midway, and reopen each account. | Selected exam and progress persist across platforms. No duplicated onboarding or blank dashboard. |
| UI-01 | P1 | Compare signup, dashboard, Puhu, plan, focus, analysis, notebook and profile at 360/375 and ~411 dp. Repeat representative screens in TR/light and EN/dark. | Primary controls are visible, text wraps, contrast remains legible, and the keyboard or tab bar does not hide or intercept a primary action. |
| DASH-01 | P1 | Open dashboard, navigate to the suggested action, and return after completing a plan task. | The destination and completion state agree. Loading, empty and read errors have distinct states. |
| PUHU-01 | P0 | Open a saved multi-page conversation. Load older messages. Switch threads while history is loading, then return to latest. | Messages appear once and in order. Old-page load preserves the reading anchor and an out-of-order response does not replace the selected thread. |
| PUHU-02 | P0 | Open the keyboard, send a message, observe streaming, wait for completion, then reopen the conversation. | User text appears once; streaming becomes a single stored answer without a blank flash; composer remains reachable. |
| PUHU-03 | P1 | Force a stream error and an older-page error in QA. Retry each. Regenerate the last reply and submit feedback. | Draft returns after send failure, older history remains readable, retry recovers, and feedback and regeneration persist once. |
| PUHU-04 | P0 | Compare Free, Premium, and exhausted-budget accounts. Open Puhu from a mock result and a community question. | Each entitlement is enforced; unavailable generation preserves history. Existing links carry the right context, with source visibility enforced. |
| PLAN-01 | P1 | Add and complete a manual task. Open the Puhu plan preview and accept or dismiss Coin confirmation. | Task state is shared. Coin preview quotes 200, successful explicit use charges once, and dismissal leaves balance intact. |
| FOCUS-01 | P0 | Enter Focus on a small screen. Start, pause, resume, background, and finish a timer or stopwatch. | Start is reachable above bottom chrome. Pause is excluded, stored duration and plan linkage match, and accidental short sessions do not earn rewards. |
| ANALYSIS-01 | P1 | Open empty Analysis and tap its initial add action. Enter a mock, revisit the result, and edit it. | The actual target opens without tapping Puhu through the tab bar. Inputs, calculated net, and persisted result agree. |
| NOTE-01 | P1 | Create a custom notebook, add a note/photo, and open it on the other client. Try buying an extra slot at quota. | Note and photo persist. Access is scoped to the owner. Slot offer is 200 Coin and expands only custom notebook capacity. |
| SOCIAL-01 | P1 | Open discovery, participate in a QA forum topic, then review economy, rankings, and achievements. | The four enabled feature surfaces load, authorized interaction persists, and role-gated actions are appropriately hidden. |
| BILL-01 | P0 | Open Premium on web, then test sandbox purchase and restore on installed mobile builds. | Web offers the published store link and no checkout. Verified store subscription and restore converge on the same account entitlement. |
| ADS-01 | P0 | With eligible Free accounts, open approved display slots on both clients. Earn a mobile reward; repeat after close and with Premium. | Web exposes no production rewarded offer. Test AdMob reward is granted once, quota is honored, and Premium is ad-free. |
| RELEASE-01 | P0 | Check phone verification, coach signup, coach surface and sponsorship flags as a normal student. | Those four launch surfaces stay closed. Their local availability can differ when explicit development overrides are present. |
| BUDGET-01 | P0 | Inspect the effective runtime setting and simulate capacity below and above the cap. Increase cap in an isolated test. | Total monthly cap is 1,000 USD cents. Active reservations prevent concurrent admissions over available capacity. Exhausted budget rejects new generation, and a raised cap does not reset recorded spending. |
| RESILIENCE-01 | P1 | Drop the network mid-screen, retry after restore, and reopen from a deep link. | No blank crash, duplicate mutation, silent data loss, or navigation into unavailable features. |

## Evidence from this run

- Mobile Node test suite: 297 passed.
- Android app TypeScript check: passed.
- Backend: 72 passed across catalog, registry, budget guard and provider-path tests. The default-budget regression failed with the previous 0 and passed after the change to 1,000.
- Backend auth-origin and app-availability checks: 31 passed. Web auth destination and store-routing unit checks: 29 passed.
- The local Postgres configuration has no budget override. It has explicit forum, economy and mentorship overrides set to true, so the release-coaching-off policy must be verified separately.
- The public production availability endpoint returned signup, Puhu, purchase and coach surfaces off. Forum and economy were on. The public endpoint does not report spend caps. The owner chose to apply 10 USD with the release.

### Android emulator

- **AUTH-01 passed on Android.** At 1080 × 2400 with 420 dpi (~411 dp), the signup form showed separate inline errors for unchecked KVKK and terms. Terms opened in Chrome and returning left the draft intact. Once both consents were checked, a disposable local student reached onboarding without an SMS prompt.
- **ONB-01 completed on Android.** Selected ALES, a motivation, Software & IT, a 60-minute daily goal and a username, then declined Android notifications. The summary reflected the selections and the dashboard opened with `0 / 60 dk`. This run did not cover resuming a second account halfway through onboarding.
- **DASH-01 partially covered on Android.** The new dashboard displayed the plan entry, weekly chest, streak, goal and daily quests. The first level celebration was dismissible with its visible action.
- **PUHU-02 passed with the local fake provider.** Opened the composer with the keyboard shown, submitted a math study question, and saw one question and one stored response. Visible allowance changed from 5 to 4. The feedback submission returned HTTP 204 and the same thread reopened from history. This validates local behavior and persistence, with real-provider costs outside the run.
- **ANALYSIS-01 partially covered on Android.** After a deliberate local API restart, the analysis request recovered. At 360 dp with no mock exams, the header add button was visible and the empty-state action came into view on scroll, above the tab bar. Tapping the empty-state action opened the ALES result form, reproducing the older touch test with the expected outcome. Result submission and net calculation were not part of this executed check.
- **FOCUS-01 partially passed on Android.** The focus deep link opened the timer and the initial Start button fit at roughly 411 dp. The stopwatch ran, paused at 26 seconds and showed the resume action. It finished at 28 seconds after another short running interval. The end summary said the session did not count toward streak and the daily goal stayed at `0 / 60 dk`. Background and long-session persistence remain open.
- **UI-01 partially covered.** At comparable width in Turkish/light, both signup screens presented the same three fields, mascot and ordered consent hierarchy without observed horizontal overflow. Web disables submit before the required consents. Android keeps it actionable and explains both missing consents inline. On Android the first-visit Puhu preference card's lower controls became reachable by scrolling. The composer and send action remained exposed above the keyboard.

### Web automation findings

- The 412 px Chromium signup screen rendered the three fields, required consents and disabled submit. It additionally included optional analytics consent. Layout measurement was 397 CSS px of document width in a 412 px viewport.
- Eight existing phone-width Playwright cases for Analysis, Puhu and Focus had no passes in this run. The initial sandbox attempt was blocked by loopback access. With loopback access restored, these tests timed out waiting for route content or a control. Analysis traces showed repeated auth refreshes and fixture responses of HTTP 501 on economy and achievement reads, while the local API's release-independent overrides exposed those features. These tests provide evidence of a baseline/fixture gap, with the cause of the repeated refresh still open.
- The first real-account comparison on the isolated web port was blocked by local CORS. A preflight returned the allowed origin for port 3000 and omitted it for port 3100. On the already-running 3000 instance, a fresh browser showed repeated `/giris` navigations and refresh 401s before the login POST. The isolated port also needs an exact match with the API's `APP_URL` so browser auth mutations pass the origin guard.
- With both `CORS_ORIGINS` and `APP_URL` pointing to the isolated web origin, the real signup-created account successfully logged in from web (HTTP 200) and reached the same student dashboard. No source-level authentication change was required.
- The same student opened Puhu history from web at 412 CSS px, selected the conversation created on Android, and saw the same ALES message and saved answer. The conversation messages request returned HTTP 200. Both surfaces showed four remaining messages. This covers cross-client readback of the conversation with the local fake provider.
- **SOCIAL-01 is blocked against this local database.** The real web dashboard's forum request returned HTTP 500 with PostgreSQL `42P01`. The local migration journal stops at 0143. The `user_blocks` relation used by the current forum feed query is missing, and is created by [0146](../../apps/api/drizzle/0146_user_blocks.sql). Apply pending migrations to an isolated, current QA database before the release forum retest. This evidence is local and does not establish the production database state.

### Release findings and outstanding checks

| Priority | Finding | Evidence |
|---|---|---|
| Release blocker | Web shows the Coin balance on the Puhu chat route with economy enabled. Android hides that balance on the same chat. This violates the repository rule for the chat area. | Matched screenshots of the same thread show 50 Coin in web chrome and no Coin chip on Android. [Web balance and pills](../../apps/web/src/components/app-nav.tsx#L203) · [Android visibility policy](../../apps/mobile/src/lib/celebration-policy.ts) |
| P2 | Web has a copy action on a Puhu reply. The Android reply presents helpful, needs improvement and regenerate actions with no equivalent copy control in the observed reply. | Same-thread UI comparison. [Web transcript](../../apps/web/src/app/%5Blocale%5D/%28app%29/coach/_components/coach-transcript.tsx#L449) · [Android reply](../../apps/mobile/src/components/coach/coach-message-bubble.tsx#L261) |
| Environment blocker | Local forum verification requires missing migrations. | `/v1/forum/feed` returned 500, `user_blocks` absent, migration journal last recorded 0143. |
| Pending release evidence | Store purchase/restore, AdMob reward and real AI billing require a release-like environment. Full dark/EN comparison, long history pagination, background focus continuity, and notebook media/analysis mutation cases remain unchecked. | The executed local emulator run used a development client and fake providers. The eight fixture-based web scenarios need a separate passing rerun. |

## Fix verification

- **Web Coin guardrail.** Chromium showed Coin on the dashboard and hid it in Puhu chat at both 412 and 1280 CSS pixels. XP remained visible in the chat header. Route unit tests cover the Turkish and English paths.
- **Forum.** Applied pending migrations through 0147 to a separate local copy. Authenticated `GET /v1/forum/feed` and `GET /v1/forum/hub` returned HTTP 200. The feed returned seven items. The original DB and production were outside this operation.
- **Web history.** On an isolated rerun, seven of the prior eight scenarios passed. The remaining one reproduced a 72 px shift when loading older messages. Restoring the position relative to the first existing bubble after React commits fixed that case. Older-page retry, switching threads during a history load and out-of-order history cases also passed in the focused rerun.
- **Web smoke completion.** All eleven selected browser scenarios passed across the final run and the warm retry. The combined run passed ten of eleven. Its first Analysis case timed out during cold Next.js compilation and passed when repeated after compilation.
- **Static checks.** The focused web unit suites and the mobile test suite passed. Web and mobile TypeScript and ESLint checks for the touched files passed.
- **Android Copy reply.** Built and installed a development APK with `expo-clipboard`. In the saved ALES conversation, tapping `Yanıtı kopyala` showed `Yanıt kopyalandı.`. Pasting into the chat composer reproduced all 138 characters of the saved reply without sending a message. At 360 dp, copy, feedback and regenerate controls remained visible without overlap. Automated tests also covered empty text and failed writes. The device run covered Android.
