# Staying inside Neon Free without slowing the app — design

Date: 2026-12-23 · Status: approved and built on 2026-12-23, not released ·
Supersedes: [`2026-11-21-neon-compute-optimization.md`](../plans/2026-11-21-neon-compute-optimization.md) (never implemented)

## Intent

Neon bills the hours the database is awake, and it sleeps after 5 minutes without a query. Ours never slept
between 3 and 22 December: 110 CU-hours against the Free allowance of 100, then the API went down until the
next month. The same thing happened on 26 November. Storage (46 MB of 1 GB) and egress (93 MB of 5 GB) are
nowhere near their limits, so awake time is the only problem.

**Success:** with today's traffic the database uses at most 70 CU-hours a month (expected: about 32), no email or reminder arrives
later than it does now, and moving to a paid plan needs no code change.

## Owner decisions (2026-12-23)

| Topic | Decision |
|---|---|
| Plan | Fix the waste and stay on Neon Free. No heavy traffic is expected at first |
| Growth | Move to Launch when usage calls for it, not before |

## What keeps the database awake

| # | Cause | Where |
|---|---|---|
| 1 | The API looks for due jobs every 10 s | `job-runner.service.ts` |
| 2 | Render's health probe runs `SELECT 1` every few seconds | `/v1/health/ready`, `render.yaml` |
| 3 | Every open web tab re-checks its session every 25 s, hidden tabs too | `notification-stream.service.ts`, `notification-drawer-shell.tsx` |
| 4 | Landing counter and blog list are refetched every 5 min, exactly the sleep window | `public-pulse.ts`, `blog-posts.ts` |
| 5 | Study-table and buddy cards poll every 30–60 s, hidden tabs too | `room-shell.tsx`, `session-room-list.tsx`, `session-buddy-card.tsx` |

1 and 2 each keep it awake around the clock on their own, so all of them have to go together.

## Approaches considered

| | What it is | Trade-off |
|---|---|---|
| **A (picked)** | Look for jobs often for 30 s after a job is added, then sleep until the next due job | One class changes. Works with jobs written inside a caller's transaction without touching those callers |
| B | The 21 November plan: wake exactly after each commit, behind a second mode | Precise, but changes auth and payments code and keeps two modes alive. Its 30-minute safety check alone costs ~31 CU-hours a month |
| C | Keep the code, poll every 15 min | One setting, but breaks signup: the verification link lives 180 s |
| D | Keep the code, pay for Launch | ~$19 a month for an idle database |

## Design

### 1. Job queue (`JobRunnerService`)

The fixed interval becomes a timer that sets itself again after every pass.

- `wake()` opens a **30 s window** in which the runner checks every **2 s**. `PostgresJobQueueAdapter.enqueue`
  calls it after every insert, including inserts inside a caller's transaction: the window outlasts the commit.
- Outside the window the runner asks once for the earliest `run_at` and sleeps until then, or until the **safety
  check**, whichever comes first. Reminders, retries and push receipts therefore fire on time by themselves.
- **At startup** the window is 3 minutes, so jobs left by the instance being replaced in a deploy are picked up.
- **If a pass fails** (database unreachable) it tries again after 60 s, or after 2 s while a window is open.
- The timer starts in `onApplicationBootstrap`. An earlier check could claim a job whose handler is not registered
  yet, and such a job is marked DEAD.
- The safety check reuses `notifications.jobs.poll_interval_seconds`: default 10 → **21600** (6 h), maximum
  3600 → 86400, read on every pass. Setting it back to 10 and restarting the API is the rollback.

Rules the implementation must keep:

- The "earliest job" query uses the same filter as `claimBatch` (`PENDING` and `attempts < max_attempts`). Without
  it, one exhausted row would make the runner spin.
- The delay is computed in SQL against `now()`, and never drops below 2 s.
- `wake()` can arrive while that query is running. The window is checked again just before the timer is set.
- After shutdown `wake()` does nothing. Passes never overlap.
- `POST /v1/internal/cron/process-jobs` calls `wake()` too, so retries it creates get a timer.

Accepted: an interrupted job is reported to Sentry at the next activity or safety check, not within 15 minutes.
The wake is in-process, so a job added by a second instance waits for that instance; we run one.

### 2. Health probe

Render's probe moves to `/v1/health`, which does not touch the database. `/v1/health/ready` stays for CI, the daily
GitHub job, deploy checks and incidents. A new release still cannot go live without a database, because the
production role check runs at boot. What we lose: Render no longer restarts the API when only the database is down.
With one instance that restart never helped.

Changes: `render.yaml`, the assertion in `scripts/check-deployment.mts`, `docs/core/deployment.md`, and the
Health Check Path in the Render dashboard (not inherited from the Blueprint).

### 3. Live notifications

- **API:** the 25 s heartbeat only keeps the connection open. The session is validated when an event is about to be
  sent; if it was revoked, the event is dropped and the stream closes. Opening a stream still validates.
- **Web:** the drawer closes the stream when the tab is hidden and does not reconnect until it is visible. Returning
  already refreshes the list and the celebrations; celebration events wait 5 minutes on the server.

Security note: a revoked session's idle connection now stays open until the next event instead of up to 25 s. It
receives nothing, and events carry names only, never notification content.

### 4. Public pages

One shared constant of **6 hours** replaces the 300 s and 3600 s values for the landing counter, blog lists,
articles, exam calendar card and sitemap. A new or corrected article can take up to 6 hours to appear; restarting
the web service shows it at once.

### 5. Study tables

The three polling effects skip their request while `document.hidden`, and refresh once on return if they skipped any.

## Expected use

From 17 days of API traffic (5–21 December), estimated:

| Case | CU-hours a month (limit 100) |
|---|---|
| Today's traffic | ~32; 71 if every request reaches the database |
| +10 daily active students, mixed use | ~80 |
| +20 | ~101, the practical limit |
| +50 | ~124, runs out around the 25th |

Awake time is shared: 500 students between 20:00 and 23:00 cost about 52, thirty spread over the day about 114.

## Moving to Launch

- **When:** 50 CU-hours used by the 15th, or a campaign that should bring more than 20 students a day. Neon's
  spending emails exist only on paid plans, so on Free the owner checks the Neon usage page on the 8th and the 15th.
- **How:** Neon Console → Billing → Change plan, add a card. Same project and data, no code change. Set a spending
  limit to **email only**: the default setting takes the database offline when the limit is reached.
- **Cost:** pay per use, no monthly minimum. About $3–13 at the traffic above; about $20 if awake all month at 0.25 CU.
- **Keep the compute fixed at 0.25 CU** on both plans until a measurement shows it is too small.
- If the quota already ran out, upgrading reopens the database at once. If Render has suspended the API by then
  (it did after 3 days in November), press Resume.

## Tests

- Runner: job added → handled within 2 s; job in a transaction that commits later in the window; future job fires on
  time; retry gets its timer; exhausted row does not spin; wake during the idle query is not lost; idle runner makes no
  query for hours; failure retries after 60 s; nothing runs after shutdown.
- Stream: heartbeats make no session query; a revoked session gets no event and is closed; other sessions unaffected.
- Web: hidden tab closes the stream, visible tab reopens it once; hidden table does not poll.
- Health: `/v1/health` answers with the database down, `/v1/health/ready` returns 503 (exists).
- E2E suites that call `processBatch` by hand stop the automatic timer first, so the two do not race. The suite that
  replaces `JobRunnerService` with a stub (`bounded-storage-provider`) gets a `wake()`.
- Signup, resend and password reset end to end. This touches auth and payment mail, so full CI before release.

## Rollout

The API cannot start without the database, so the release waits for the quota (1 January, or an earlier upgrade).

1. Check that Auto-Deploy is off for the live API in Render, then merge with green full CI. With Auto-Deploy on, merge
   only after the quota has reset.
2. Resume the API in Render if it is suspended. Deploy API and web, and confirm the released commit.
3. Check `notifications.jobs.poll_interval_seconds` in the admin panel and set it to `21600` if it differs; a saved 10
   would undo change 1. Deleting the row in the database only takes effect after an API restart.
4. Set the Health Check Path to `/v1/health`.
5. Sign up with a test account and check that the mail arrives. Leave the site alone and confirm Neon shows the
   compute as idle.
6. Compare with the table above after 24 hours and after 7 days. Above 2.3 CU-hours a day, look for the next cause.

Until step 2 is done the old code burns 6 CU-hours a day, so it should happen on 1 January.

## Not in this round

- **Web server memory** (restarts on 18 and 20 December): the cause is unproven, so it needs a measurement first.
- **Mobile table screen** polling under the timer screen: needs an app build and matters only with active tables.
- **Render and Resend:** already on the smallest suitable plans. Resend's 100 emails a day limits signup peaks, not cost.

## Docs to update with the code

`docs/features/notifications.md` (queue, stream, timeline), `docs/core/deployment.md` (probe, upgrade runbook), the
admin hint in `config-hints.ts`, the comment in `job-queue.port.ts`, and a superseded note on the 21 November plan.
