# Neon Free Resource Use Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let the production database sleep whenever nobody uses the app, without delaying any email or reminder.

**Architecture:** The job runner swaps its fixed interval for one self-rescheduling timer that the queue adapter
wakes. Everything else removes a query nobody needs: health probe, stream heartbeat, hidden tabs, 5-minute refetches.

**Tech Stack:** NestJS, Drizzle, RxJS, Next.js 16, Vitest (fake timers).

**Spec:** [`2026-12-23-neon-free-resource-use-design.md`](../specs/2026-12-23-neon-free-resource-use-design.md)

## Global Constraints

- Wake window 30 s, check every 2 s, startup window 3 min, retry after a failed pass 60 s.
- `notifications.jobs.poll_interval_seconds`: default 21600, maximum 86400, read on every pass.
- Public pages refresh every 6 hours (21600 s).
- No change in auth or payments code. No new dependency. No new config key.
- The owner commits; leave the work uncommitted. Run scoped checks only (AGENTS.md); full CI before release.

## Review Focus

1. A job is added while the runner is reading the next due time: it must still run within 2 s (Task 1).
2. Jobs arrive faster than one per 2 s: checks must not be pushed back forever (Task 1).
3. The tab is hidden while the stream token is on its way: no stream may open afterwards (Task 3).
4. Two events arrive while the session check is running: both delivered, in order (Task 3).
5. The student returns to a study table after an hour: presence refreshes at once, not up to 30 s later (Task 3).

---

### Task 1: Job runner that sleeps

**Files:**
- Modify: `apps/api/src/modules/notifications/application/job-runner.service.ts`
- Modify: `apps/api/src/modules/notifications/infrastructure/job.repository.ts`, `postgres-job-queue.adapter.ts`
- Modify: `apps/api/src/modules/notifications/presentation/cron.controller.ts`
- Modify: `apps/api/src/common/config/config.catalog.ts`, `apps/admin/src/app/(general)/config/config-hints.ts`
- Test: `job-runner.service.spec.ts` (the four polling tests move out), new `job-runner-wake.spec.ts`,
  new `postgres-job-queue.adapter.spec.ts`
- Test: `apps/api/test/economy-invite.e2e-spec.ts`, `bounded-storage-provider.e2e-spec.ts`, new
  `job-next-due.e2e-spec.ts`

**Interfaces:**
- `JobRunnerService.wake(windowMs?: number): void` — opens or extends the window; no-op before init and after shutdown.
- `JobRepository.nextDueInMs(tx: DatabaseTx): Promise<number | null>` — milliseconds until the earliest claimable job,
  negative when overdue, `null` when there is none. Same filter as `claimBatch`, minus `run_at <= now()`.
- `PostgresJobQueueAdapter` gains `JobRunnerService` as its second constructor argument.

- [x] **Step 1:** Write `job-runner-wake.spec.ts` with fake timers and a fake repository:
  - `runs an added job within two seconds`
  - `keeps checking for 30 seconds, so a job committed late in its transaction still runs`
  - `stays silent until the safety check when nothing is due` (0 claims between window end and 6 h)
  - `wakes itself for a scheduled job and for a retry`
  - `does not spin when an overdue job cannot be claimed` (at least 2 s between passes)
  - `does not lose a wake that arrives while the next due time is being read`
  - `is not pushed back by a steady stream of jobs`
  - `tries again 60 seconds after a failed pass`, `picks up leftovers after startup`
  - `does not overlap passes`, `does nothing after shutdown`, `follows the configured interval as rollback` (10 s)
- [x] **Step 2:** Run `pnpm --filter @mentor/api exec vitest run --config vitest.unit.config.ts job-runner`. Expected: FAIL,
  `wake is not a function`.
- [x] **Step 3:** Implement `wake`, the pass loop and `nextDueInMs`. The next delay is chosen after the pass, in this
  order: window open → 2 s; pass failed → 60 s; otherwise `min(max(due, 2 s), interval)`. The window is read last,
  just before the timer is set. `wake()` only moves the timer when it is due later than 2 s from now.
- [x] **Step 4:** Adapter calls `wake()` after the insert, in both transaction modes. The cron endpoint calls it after
  its batch. Test: `wakes the runner after inserting`, `does not wake it when the insert fails`.
- [x] **Step 5:** Config default and maximum, admin hint, port comment.
- [x] **Step 6:** E2E: `economy-invite` stops the timer after `app.init()` as `reminder-email-policy` does; the runner
  stub gains `wake`; `job-next-due` checks the SQL against Postgres (future job, exhausted job ignored, none → `null`).
- [x] **Step 7:** Rerun Step 2 and `job-heartbeat`. Expected: PASS.

### Task 2: Health probe without the database

**Files:** `render.yaml`, `scripts/check-deployment.mts`, `docs/core/deployment.md`

- [x] **Step 1:** Change the assertion to `/v1/health`; run `pnpm check:deployment`. Expected: FAIL on `healthCheckPath`.
- [x] **Step 2:** Change `render.yaml`; rerun. Expected: PASS.
- [x] **Step 3:** `deployment.md`: probe text, and the short "Database quota" runbook from the design (when to check, when
  and how to move to Launch, Resume in Render, the 1 January steps).

### Task 3: Live notifications and hidden tabs

**Files:**
- Modify: `apps/api/src/modules/notifications/application/notification-stream.service.ts` and its spec
- Create: `apps/web/src/lib/notification-stream.ts`, `notification-stream.spec.ts`
- Create: `apps/web/src/lib/poll-while-visible.ts`, `poll-while-visible.spec.ts`
- Modify: `apps/web/src/lib/notification-drawer-shell.tsx`, `room-shell.tsx`, `session-room-list.tsx`,
  `session-buddy-card.tsx`

**Interfaces:**
- `openNotificationStream(handlers: { onEvent(event: string): void; onReturn(): void }): () => void` — owns the token,
  the `EventSource`, the 5 s reconnect and the visibility listener; returns the cleanup.
- `pollWhileVisible(run: () => void, intervalMs: number): () => void` — skips ticks while the tab is hidden and runs once
  on return if it skipped any; returns the cleanup.

- [x] **Step 1:** API spec, rewritten: `heartbeats never query the session`, `drops the event and closes a revoked stream
  while another session stays active`, `delivers events in order while the session check is running`. Expected: FAIL.
- [x] **Step 2:** Implement: plain 25 s interval per connection; events go through `concatMap(validateSession)`; an error
  completes the stream. Remove the shared heartbeat map. Expected: PASS, with `realtime-queue.spec.ts`.
- [x] **Step 3:** Web specs with a fake `EventSource` and `document`: `closes when hidden and opens once on return`, `does
  not open when hidden while the token is on its way`, `does not open in a background tab until it is shown`,
  `reconnects after 5 seconds, but not while hidden`, `ignores heartbeats`, `cleanup stops everything`; for polling
  `skips hidden ticks and catches up once on return`, `cleanup stops polling`. Expected: FAIL.
- [x] **Step 4:** Implement both files, then replace the drawer effect and the three intervals. Expected: PASS.

### Task 4: Public pages refresh every 6 hours

**Files:** create `apps/web/src/lib/public-cache.ts`; modify `public-pulse.ts` and spec, `content-api.ts`, `blog-posts.ts`,
`landing-blog.tsx`, `knowledge/[slug]/page.tsx`, `exam-day-card.tsx`, `sitemap.ts`

**Interfaces:** `export const PUBLIC_REVALIDATE_SECONDS = 21_600;`

- [x] **Step 1:** Spec `public-pulse.spec.ts`: `is cached for six hours` expects `revalidate: 21_600`. Expected: FAIL.
- [x] **Step 2:** Use the constant at every site. `export const revalidate` in the article page stays a literal, because
  Next reads it statically. Expected: PASS; no `revalidate: 300` or `3600` left in `apps/web/src`.

### Task 5: Docs and checks

- [x] **Step 1:** `docs/features/notifications.md` (queue, stream, timeline), superseded note on the 21 November plan.
- [x] **Step 2:** Scoped lint, typecheck and unit tests for API, web and admin; the touched API e2e suites against local
  Postgres; the notification and study-table browser specs.
- [x] **Step 3:** Run the built API against local Postgres and count its queries while idle. Expected: none after the
  startup window.
