# Study Rooms end-to-end QA

**Run date** 2026-12-12 · **Source** `9edc20f15` plus the current working tree

## Setup and acceptance criteria

Use the same isolated NestJS API and Postgres database for all clients. Enable `coaching.study_rooms.enabled` and provision distinct verified student accounts with completed profiles. Use independent browser contexts or two Android emulator instances. Use a third account for full-room and invitation tests. Start each run with no active sessions. Record client version, account role, timestamps and room/session identifiers. Redact invitation codes from shared evidence.

Open Seans on web or Study Session in the mobile app. The table is shared. Each participant owns their timer. Membership reserves a chair and persists after ending a session. Active presence follows that student's current session and selected table. An observer on the table detail screen should see presence change on the next 30-second refresh. Allow up to 35 seconds in a foreground client on a healthy local connection and record the actual latency. Observe both UIs and use the read-only API response as supporting evidence.

## Platform matrix

| Pair | Same table | Separate tables | Setup |
| --- | --- | --- | --- |
| Web → Web | WW-01 | WW-02 | Two independent Chromium contexts |
| Android → Android | AA-01 | AA-02 | Two emulator instances, one account each |
| Web → Android | WA-01 | WA-02 | Web owns the table and Android joins |
| Android → Web | AW-01 | AW-02 | Android owns the table and web joins |
| iOS → iOS, Android ↔ iOS, web ↔ iOS | Same-table flow | Separate-table flow | Repeat on an iOS build connected to the same QA API |

### Same table · P0

1. A creates a named table. B joins using the invitation link where supported and the code in the mobile join sheet. Both see the same membership. Neither seat indicates active study before a timer begins.
2. A starts a 5-minute session from that table. Wait for A's active indicator in B's table view. B starts a 10-minute session after A.
3. Pause and resume A. Verify B's countdown advances throughout. If both clients display a combined active count, compare it with the table's session state after refresh.
4. Let A complete the full focus interval. Verify A sees the completion view and has one completed session in history. B continues. A's seat stops showing active study and A remains a member. End B and verify each history reflects that account's own duration and table.
5. For mixed-platform runs, verify both invite directions and compare role labels, error copy and presence on each client.

### Separate tables · P0

1. Keep both A and B as members of table X. B creates table Y and starts a focus session there while A starts at X.
2. Observe X and Y in fresh foreground views. X shows A active and B idle. Y shows B active. Ending A's session leaves B running at Y.
3. B ends the Y session and starts a solo session. B's table memberships persist and no table shows B actively studying.
4. Open each student's session history and validate the session's table association and focus duration.

## Edge cases

| ID | Priority | Action | Expected outcome |
| --- | --- | --- | --- |
| ROOM-03 | P0 | A makes a two-seat table and B and C join close together | One join succeeds. The other gets the full-table message. No duplicate member or extra seat. |
| ROOM-04 | P1 | Try malformed and unknown codes, then rotate a valid code and retry both old and new links | Clear error for each invalid code. Existing members remain. The new code works. |
| ROOM-05 | P1 | B joins twice and then tries to join a fourth active table | Existing membership stays singular. The fourth join explains the three-table limit. |
| ROOM-06 | P0 | Start at a table, background Android or switch browser tabs for 45 seconds, then return | The same account resumes the same timer using elapsed time and the other participant retains an independent session. |
| ROOM-07 | P0 | Disconnect a client when it starts or ends a session. Reconnect and retry | The UI reports recoverable failure or reconciles successful writes. A successful retry leaves one result in history. |
| ROOM-08 | P1 | B leaves while A is online. Then A closes the table | Observer views converge after refresh. Old links become invalid on closure. Previous history survives closure. |
| ROOM-09 | P1 | Owner changes the theme while a member watches. Toggle between idle screen and room detail | Both clients converge on the saved theme. Owner controls and invitation code are visible to the owner. |
| ROOM-10 | P1 | Disable Study Rooms in the isolated QA environment. Open Seans and a saved table link | Study Rooms UI is hidden and the link shows the unavailable state. Solo Pomodoro remains usable. |
| ROOM-11 | P1 | Share a table invite from the native app. Open it signed out from WhatsApp on iOS, then repeat in standalone Safari and Chrome with registration open and with a waitlist | The recipient gets an actionable sign-in screen. After signing in, an existing student can join the intended table. A new student sees the applicable registration state. |
| ROOM-12 | P1 | Complete qualifying overlapping sessions, reopen the study buddy card, and send a request | Eligible peer appears once. A pending request replaces the suggestion. Private timer history remains account-scoped. |
| ROOM-13 | P1 | Reload web or restart the app during an active focus, then return to the table | Compare recovery with the supported keep-running flow. Record timer and seat behavior on both clients. |
| ROOM-14 | P1 | Open the native owner's invitation sheet on iOS and Android at default and increased system text sizes. Compare the rendered code with the code in the system share preview | All characters are legible, with no vertical clipping. The shared link contains the complete code. |

## Run results

The browser used Chrome with separate contexts. Android used the Puhu Pixel and Puhu Defter emulators with Metro serving the current workspace. Both connected to the same NestJS instance and disposable Postgres database with synthetic accounts.

| Check | Result |
| --- | --- |
| API Study Rooms service and migration unit tests | 24 passed |
| API Study Rooms E2E on Postgres | 16 passed, including capacity, quota, code rotation, ownership transfer, buddy suggestions and room isolation |
| Web Study Rooms helper unit tests | 4 passed |
| Mobile room view, session view and session cache unit tests | 23 passed |

| Scenario | Observed result |
| --- | --- |
| WW-01 | Two users joined one table via a web invite. Both seats became active. Pausing one timer left the other running. Finishing one removed its active seat. |
| WW-02 | Two users worked in separate tables while one held membership in both. Each table returned only its own active seat. Ending one session left the other running. A completed session could be followed by a new session at the other table. |
| AA-01 | One Android client created the table, and the other joined by code and saw the owner's active seat. Both timers ran at the same table. Pausing the owner left the owner's timer at 22:12 while the guest moved from 24:10 to 24:02. Finishing the owner left the guest running. |
| AA-02 | Two native Android sessions overlapped on different tables. Postgres confirmed distinct room associations and overlapping times. |
| WA-01 | Android joined a web-created table by code. Both users appeared at the same table, and the Android user's seat appeared in the browser. |
| AW-01 | Web joined an Android-created table by invite link and started focusing alongside the Android owner. |
| WA-02 / AW-02 | The native Android owner and web owner focused in separate tables. Each table returned only its own active participant. |
| ROOM-06, Android | The running client moved from 23:49 to 23:01 after 45 seconds in the background. The paused peer remained at 22:12. |
| ROOM-12, suggestion | An Android participant saw the web peer appear once with one shared study occurrence. Request behavior passed in the API suite. |

End-of-session checks used the explicit Finish action. The matrix exercised the core interaction and presence paths. Natural timer expiry, full history reconciliation on every client, browser backgrounding, and the remaining UI edge-case procedures are pending. Expo returned no finished iOS simulator build for this project, so iOS was outside this run. One Android emulator temporarily disconnected from ADB and recovered after restoring its local port mappings. A web harness timeout after switching tables was followed by a successful repeat of the same user flow.

## Confirmed defects

### ROOM-BUG-01 · P2 · Today card claims there are no sessions after a short completed session

- **Platforms** Web and native Android.
- **Steps** Use an account with no qualifying focus sessions today and no daily focus goal. Start a table session, let it accrue a displayed minute of focus, and finish before it qualifies as a focus session. Skip the break and inspect the Today card. Reopen Seans on web with the same account.
- **Observed** Android showed a saved short session of 00:48 and a Today total of 1 minute alongside “Bugün henüz seans yok.” The contradiction recurred on Android and appeared on web with 4 accumulated minutes on the same account. Postgres confirmed the original session was `COMPLETED`.
- **Expected** The Today card acknowledges recorded focus and explains when a short session falls below the qualifying threshold. Streak and focus qualification rules can keep their existing behavior.
- **Evidence** [Android screenshot](../../.artifacts/qa/study-rooms-20261212/android-short-session-today.png) · [Web screenshot](../../.artifacts/qa/study-rooms-20261212/web-short-session-today.png).
- **Relevant code** [Android Today card](../../apps/mobile/src/components/session/session-today-card.tsx) · [Web Today card](../../apps/web/src/app/%5Blocale%5D/%28app%29/study-session/_components/session-today-card.tsx).

### ROOM-BUG-02 · P1 · Invitation code glyphs are clipped in the native share sheet

- **Evidence** A user-provided native screenshot on 2026-12-13 shows many invitation-code glyphs cut across the bottom. The screenshot contains a live invite code and is kept out of the repository.
- **Steps** Sign in as the table owner. Open Seans, open the table, and tap an empty invitation seat or open Davet kodu from the table menu.
- **Expected** The full height of every code character is visible and the displayed text matches the complete share payload.
- **Source finding** The invitation text overrides font size to 24 while inheriting the default body line height of 21. Check this pairing first when reproducing on iOS. [Native invitation sheet](../../apps/mobile/src/components/session/room-sheets.tsx) · [AppText defaults](../../apps/mobile/src/components/ui/text.tsx).

### ROOM-BUG-03 · P1 · A signed-out recipient goes to the homepage before reaching invite-aware sign-in

- **Confirmed on 2026-12-13** In two fresh Chrome contexts at 390 × 844, open the production invite route with a synthetic, correctly formatted code. The route returned HTTP 200, then navigated from `/masaya-katil` to `/kayit` to the homepage. The homepage's visible sign-in link was plain `/giris`. The invite was still cached in that tab and was absent from the sign-in link. The test stopped before any authentication or table mutation. [Actual destination in Chrome](../../.artifacts/qa/study-rooms-20261212/signed-out-invite-production.png).
- **Expected** A returning recipient can reach sign-in directly and the sign-in flow preserves the intended table. For a new student the flow respects registration availability.
- **Source finding** The join page stores the invite in session storage and sends anonymous visitors to signup. The signup waitlist path replaces the current URL with the homepage and omits the invite destination. The pending-invite consumer currently runs at onboarding completion. [Join page](../../apps/web/src/app/%5Blocale%5D/join-room/_components/room-join-shell.tsx) · [Signup](../../apps/web/src/app/%5Blocale%5D/%28auth%29/signup/page.tsx).
- **iOS report** The user's WhatsApp screenshot shows the authentication sheet in its loading state. Its four placeholder rows match the signup skeleton in the current source. Persistent loading in the WhatsApp browser remains a separate reproduction step for ROOM-11.

### Fix verification · 2026-12-13

- **ROOM-BUG-01** A native Android user completed a 39-second session at a table and a Chrome user completed a 36-second table session. Both cards showed positive focus time, acknowledged the saved short session, and explained its streak status. The short-session browser regression passed at desktop and mobile Chrome widths. [Android verification](../../.artifacts/qa/study-rooms-20261212/android-short-session-today-fixed.png) · [Chrome verification](../../.artifacts/qa/study-rooms-20261212/web-short-session-today-fixed.png).
- **ROOM-BUG-02** The native sheet now uses the title type scale's paired font size and line height. Mobile typecheck, scoped lint, and the room view unit tests passed. The clipping check on an iPhone remains open.
- **ROOM-BUG-03** A signed-out visitor now reaches sign-in with the invite in `next`. Chrome tests passed at mobile and desktop widths for email sign-in and joining, Google request construction, and switching between login and open registration. API unit tests verified the validated Google return URL and the retry URL after a failed sign-in. A live Google account and WhatsApp on iOS were outside this verification run.

## Additional run evidence

- [Web shared table, paused participant](../../.artifacts/qa/study-rooms-20261212/web-alpha-paused.png) and [running participant](../../.artifacts/qa/study-rooms-20261212/web-bravo-running.png).
- [Web separate table, other participant still running](../../.artifacts/qa/study-rooms-20261212/web-separate-bravo-running.png).
- [Android shared table, paused participant](../../.artifacts/qa/study-rooms-20261212/android-charlie-paused.png) and [running participant](../../.artifacts/qa/study-rooms-20261212/android-delta-running.png).
- [Android timer still running after its peer finished](../../.artifacts/qa/study-rooms-20261212/android-after-peer-finished.png).
- [Browser table with native Android participant](../../.artifacts/qa/study-rooms-20261212/web-android-shared-web-room.png).
