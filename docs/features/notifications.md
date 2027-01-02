# Notifications & Config Registry (`modules/notifications` · W5b)

> Async Postgres job queue (`JobQueuePort`), transactional email pipeline (`Resend`), Web Push,
> real-time SSE in-app notification bell, team broadcasts, and the global runtime **Config Registry**.

---

## 1. Overview & Architecture

`NotificationsModule` is the asynchronous delivery and runtime configuration backbone:

- **Postgres Job Queue (`JobQueuePort`):**
  - Uses the `jobs` table with `FOR UPDATE SKIP LOCKED`, run by an in-process runner that sleeps until the next due job (woken by every `enqueue`; safety check every `notifications.jobs.poll_interval_seconds`, default 6 h) and backed by `POST /v1/internal/cron/process-jobs`.
  - **Heartbeats & Quarantine (`2026-10-29`):** Active workers refresh job heartbeats; abandoned `RUNNING` jobs older than `running_timeout_seconds` (`900s`) are quarantined to `DEAD` for operator inspection rather than replaying non-idempotent side effects.
- **Email Pipeline (`Resend` behind `EMAIL_PORT`):**
  - `RoutingEmailAdapter` routes transactional emails to **Resend** (`ResendEmailAdapter`, 10s bounded timeout, scrubbed error logs) or `LoggerEmailAdapter` in local dev tooling.
  - **Unified Branded HTML Renderer (`email-render.ts`, `2026-11-01`):** Renders 7 responsive 600px table-based templates on `#F3F8FD` wash with hosted PNG art (`apps/web/public/img/email/`) and localized `tr`/`en` copy (`verify-email`, `reset-password`, `signup-invitation`, `welcome`, `payment-dunning`, `daily-reminder`, `coach-risk-digest`).
- **In-App Inbox & Real-Time SSE (`/v1/notifications/*`):**
  - Stores categorized notifications (`SYSTEM`, `COACHING`, `FORUM`, `ACHIEVEMENT`) with `linkUrl` deep links.
  - Issues 60s single-use stream tokens (`POST /v1/notifications/stream-token`) for real-time bell updates (`GET /v1/notifications/stream`).
- **Hardened Web Push:** VAPID push subscriptions allowlist known browser push providers over HTTPS/443 with pre-registration and pre-send DNS/private-IP validation.
- **Global Config Registry (`common/config`, `@Global()`):**
  - Code-defined `CONFIG_CATALOG` (Zod schema, default, sensitivity, Turkish operator hints in `config-hints.ts`) + `config_overrides` table. Secrets never live in the registry.

---

## 2. API Surface

| Endpoint | Purpose |
|---|---|
| `GET /v1/notifications`, `PATCH .../{read-all,:id/read,:id/unread}`, `DELETE .../:id` | In-app notification inbox CRUD |
| `POST /v1/notifications/stream-token`, `GET /v1/notifications/stream?token=` | Real-time SSE notification stream |
| `GET\|PATCH /v1/notifications/preferences` | User email / push / reminder switches |
| `POST\|DELETE /v1/notifications/push-subscriptions` | Register or remove browser Web Push endpoint |
| `POST /v1/notifications/session-return-reminder` | Opt-in ~24h study return reminder |
| `POST /v1/internal/cron/{process-jobs,dispatch-daily-reminders,dispatch-notebook-reviews,dispatch-mentorship-risk-digest}` | `CRON_SECRET`-gated background dispatchers |
| `GET\|POST /v1/admin/announcements`, `POST .../:id/send`, `DELETE .../:id` | `SUPER_ADMIN` broadcast announcements (audited) |
| `GET /v1/admin/config`, `PATCH /v1/admin/config/:key` | `SUPER_ADMIN` runtime config & feature flag editor (audited) |

---

## 3. Geliştirmeler (Condensed Milestone Timeline)

- **2027-01-01 — Important mail waits out a used-up Resend quota.** The normal retries end within the same day, so mail that met an empty daily quota was lost.
  - **What was done:** `SIGNUP_INVITATION`, `PAYMENT_DUNNING` and `SUBSCRIPTION_WELCOME` are retried at 09:00 Turkey time the next day (the quota resets at 03:00), within the job's normal five attempts, so for up to four mornings. Failed-payment mail is never sent after `graceUntil` and is not held when the next morning is already past it.
  - **Usage:** add a template to `NEXT_DAY_TEMPLATES` only if the mail is still true a day later. Verification links and reminders are not. Any job handler can throw `RetryLaterError(message, retryAt)` to pick its own retry time.
  - **Gotchas:** a payment made on the day the quota ran out does not cancel the held failed-payment mail.
  - **Related files:** `application/handlers/send-email.handler.ts`, `application/job-runner.service.ts`, `domain/job-handler.ts`, `infrastructure/job.repository.ts`, `apps/api/src/shared/ports/email.port.ts`.

- **2026-12-23 — The queue and the bell let the database sleep.** Neon Free ran out on day 17 because the 10-second job poll, the health probe and open tabs never let it idle.
  - **What was done:** `JobRunnerService` checks every 2 s for 30 s after a job is added (3 min after startup), then sleeps until the earliest `run_at`. New mail starts within about 2 s (was up to 10 s); reminders, retries and push receipts keep their times. The stream heartbeat no longer queries: the login session is validated when an event is delivered, and a revoked one gets nothing and is closed. The web bell and the study-table polls stop while the tab is hidden and catch up on return.
  - **Usage:** `queue.enqueue(...)` is enough; it wakes the runner, also inside your transaction. A row written to `jobs` any other way waits for the next check (up to 6 h). For repeated web requests use `pollWhileVisible`. Do not add a timer that queries the database more often than every few hours.
  - **Gotchas:** setting `poll_interval_seconds` to 10 and restarting the API brings the old polling back, and its cost. The runner starts in `onApplicationBootstrap`, so register handlers in `onModuleInit`. A test that calls `processBatch` by hand should first call `runner.onModuleDestroy()`. An interrupted job is reported at the next activity or safety check.
  - **Verification:** the built API against local Postgres, probed every 5 s with one open stream: no query and no connection for 65 s after the startup window, and a sign-up from that state sent its mail 2 s later. Not yet measured on Neon.
  - **Related files:** `application/job-runner.service.ts`, `application/notification-stream.service.ts`, `infrastructure/{job.repository,postgres-job-queue.adapter}.ts`, `apps/web/src/lib/{notification-stream,poll-while-visible,public-cache}.ts`. Design: [`2026-12-23-neon-free-resource-use-design.md`](../superpowers/specs/2026-12-23-neon-free-resource-use-design.md); quota runbook: [`deployment.md`](../core/deployment.md#database-quota-neon-free).

- **2026-12-13 | Premium welcome email.** On subscription activation, the HTML and text variants list the five default student paywall benefits, including weekly planning and ad-free study. The main button opens the dashboard, and the footer links to subscription settings. The header uses `/mascot/puhu/puhu-premium-hero.png` from the web app. Keep the older `/img/email/puhu-welcome.png` URL available for delivered messages. See `apps/api/src/shared/adapters/email/email-render.ts` and the `email.paymentsWelcome` locale entries.

- **2026-12-11 — Inline mobile notification actions.** In **Bildirimler**, tap the three dots to show read status and delete actions below the row. Opening another row's actions or changing tabs closes the expanded row. The existing inbox mutations refresh the list and unread count. See [Notification row](../../apps/mobile/src/components/notifications/notification-row.tsx).

- **2026-12-11 — Mobile inbox header parity.** The notification screen uses the surface color through the whole inbox. The header displays the unread count in the same tinted pill as the web drawer. See [mobile notification chrome](../../apps/mobile/src/components/notifications/notifications-chrome.tsx).

- **2026-12-06 — Service-context notifications work under the production database role (`0147`).** The service inserts a notification with `RETURNING`, and Postgres checks a returned row against the SELECT policies. `user_notifications` had no SELECT policy for `SERVICE`/`ADMIN`, so with the production runtime role (no `BYPASSRLS`) every in-app notification written by the service failed with `42501`, and `dispatch-daily-reminders` answered 500 every day. Migration `0147` adds `user_notifications_service_read`, the same read policy every other service-written table has. Local and CI databases connect as a superuser and skip RLS, so `apps/api/test/daily-reminder-rls.e2e-spec.ts` runs the cron on a `NOSUPERUSER NOBYPASSRLS` role.

- **2026-12-01 — Mobile Notification Center cleanup.** Open Settings → Notification settings to manage email, push, and campaign preferences. The bell opens the inbox with a plain unread count next to the title and a load-more button when another page exists. See `apps/mobile/src/app/(app)/notifications.tsx`, `apps/mobile/src/components/notifications/notifications-chrome.tsx`, and `apps/mobile/src/app/(app)/(tabs)/settings.tsx`.

- **2026-12-01 — Landing wordmark in transactional emails.** The shared renderer uses `apps/web/public/img/email/puhukoc-wordmark.png` in every HTML template. Regenerate this transparent PNG from `packages/ui/src/components/logo.tsx` when the landing wordmark changes. Publish the web asset before the API renderer change and keep the original `logo.png` URL available for previously delivered messages. See `apps/api/src/shared/adapters/email/email-render.ts`.

- **2026-11-27 — Local dates in plan notifications.** Plan changes and reminders display a localized calendar date, such as “10 Eylül 2026”, and retain the scheduled local time. The inbox also refreshes existing entries that have stored template arguments. See `notifications-copy.service.ts`.

- **2026-11-21 — Native Expo Push backend pipeline & mobile integration (`0143`, `apps/api`, `apps/mobile`, `@mentor/*`):**
  - **What was done:** Added `MobilePushPlatform` / token DTOs in `@mentor/types` and strict `ExponentPushToken[...]` / `ExpoPushToken[...]` Zod validation in `@mentor/validation`. Added `mobile_push_tokens` table (`schema-mobile-push.ts`, migration `0143_mobile_push_tokens.sql` with `ENABLE` + `FORCE ROW LEVEL SECURITY`), optional `EXPO_ACCESS_TOKEN` env validation, `MOBILE_PUSH_PORT` + `ExpoPushAdapter` (pinned `https://exp.host/--/api/v2/push/send`, bounded timeout, `DeviceNotRegistered` -> `InvalidMobilePushTokenError`), `MobilePushTokenRepository` (advisory lock + `notifications.push.max_subscriptions`), `POST/DELETE /v1/notifications/mobile-push-tokens`, `NotificationsErasureService` KVKK hard deletion, and `SendPushHandler` Web Push + Expo Push fanout sharing `pushDeliveryClaims` (`sha256("expo:" + token)`). Installed `expo-notifications@~58.1.9` in `apps/mobile` (`app.config.ts` plugin + `EXPO_PUBLIC_EAS_PROJECT_ID` wiring), added `PushNotificationsProvider` for cold-start/warm tap deep-linking (`STUDENT_CORE_ONLY` guarded) and silent token sync, unregistered cached tokens on logout, and connected the Notification Center `"Push bildirimleri"` toggle to OS permissions + graceful Expo Go fallback (`pref_push_dev_build_required`).
  - **Verification & limits:** API unit tests (`16/16` across `expo-push.adapter.spec.ts`, `send-push.handler.spec.ts`, `notifications.service.spec.ts`), `nest build`, and live `/v1/notifications/mobile-push-tokens` POST (`201`), invalid token (`400`), and DELETE (`200`) checks passed locally. Mobile `push-routing.spec.ts` + Notification Center Android 13+ OS permission dialog (`Allow`) and crash-free Expo Go Android toggle passed on `Puhu_Pixel`. Remote FCM v1 / APNs push delivery on an installed dev/production build on a physical device remains unverified here (requires EAS project ID + Firebase `google-services.json` + Apple APNs credentials). Since APP-142 Faz 6 the build wiring is in place: `app.config.ts` takes Firebase's Android config from the EAS file variable `GOOGLE_SERVICES_JSON` (or a local, ignored `google-services.json`), and `expo-notifications` gets a white-silhouette `notification-icon.png` and `#2A4ECB` accent. The FCM V1 service account key and the APNs key go to EAS credentials. See `docs/standards/mobile.md` § Store release.
  - **Related files:** `packages/{types,validation}/src/notifications.ts`, `apps/api/drizzle/0143_mobile_push_tokens.sql`, `apps/api/src/database/{schema-mobile-push,schema-all}.ts`, `apps/api/src/shared/{ports/mobile-push.port,adapters/push/expo-push.adapter*}.ts`, `apps/api/src/modules/notifications/*`, `apps/mobile/{app.config,src/lib/push-*,src/providers/push-notifications-provider,src/providers/auth-provider,src/components/notifications/notification-channels-card}.ts*`.

- **2026-11-21 — Mobile Notification Center web parity & channel controls:**
  - **What was done:** Matched the web notification drawer hierarchy on mobile with `All` / `Unread` underline `SlidingTabs`, recency buckets (`Bugün` / `Bu hafta` / `Daha eski`), unread sky-tinted rows with blue indicator dot vs read rows, relative `< 7d` and Istanbul calendar `>= 7d` timestamps, bare Solar category icons, 44×44 row `ActionSheet` (`mark read` / `mark unread` / `delete`), `useInfiniteQuery` pagination, Puhu empty state, and inline `BİLDİRİM AYARLARI` Switch card with optimistic rollback.
  - **Usage & gotchas:** Reachable from the header bell icon and Settings -> `Bildirim Merkezi & Tercihler`. Under `STUDENT_CORE_ONLY`, `resolveMobileNotificationDestination` strips hidden community/human-coach paths while deep-linking `/bilgi/<slug>` directly into Exam Guide. Verified on Android (`Puhu_Pixel`) at 411 dp TR/light and 360 dp EN/dark (toggle switches, ActionSheet actions, empty unread state, deep links, and Android Back).
  - **Related files:** `apps/mobile/src/app/(app)/notifications.tsx`, `apps/mobile/src/components/notifications/*`, `apps/mobile/src/components/ui/sliding-tabs.tsx`, `apps/mobile/src/lib/{notifications-api,notifications-view,notifications-view.spec}.ts`.
- **2026-11-16 — Mobile student inbox filters and dates:** Open Notification Center to see inbox dates in the app language using the Istanbul calendar day. The first store release omits the Community and Human Coach filter chips. All still includes existing notifications from both categories, with the existing safe routing and channel controls. See `apps/mobile/src/app/(app)/notifications.tsx` and `apps/mobile/src/lib/display-date.spec.ts` for the midnight boundary check.
- **2026-11-16 — Mobile session reminder feedback:** Choose “Yarın bu saatte bana hatırlat” after finishing a session. The action displays its pending state and shows an inline retry message on failure. Already scheduled reminders still show confirmation. See `apps/mobile/src/components/session/session-done-card.tsx`.

- **2026-11-09 — Phase 2.5..2.6 Mobile Notification Center, Deep-Link Router & Session Return Reminder (`apps/mobile` & `@mentor/core`):** Added `resolveNotificationMobileRoute(linkUrl)` in `@mentor/core` (`packages/core/src/notifications.ts`) to translate server/web notification links (`/tr/panel`, `/koc/sohbet`, `/topluluk/oda/...`, `/plan`, `/analiz`, `/kocum`, `/bilgi/...`) into mobile Expo Router paths while blocking external URLs. Shipped `apps/mobile/src/lib/notifications-api.ts`, `apps/mobile/src/app/(app)/notifications.tsx` (`FlatList` inbox with category filters, mark-read/mark-all-read/delete, and channel toggles), and 1-tap ~24h session return reminder (`scheduleSessionReturnReminder` in `session-done-card.tsx`).

- **2026-11-01..05 — Branded `Resend` HTML Email Templates & Waitlist Invitation Mail (`APP-134`, `APP-138`):** Built `email-render.ts` responsive table templates with Puhu PNG headers, fixed multi-argument i18n interpolation on coach subjects, and added `identity.signup-invitation` waitlist emails + 6-month waitlist retention cleanup in `dispatch-daily-reminders`.
- **2026-10-28..30 — `Resend` Migration, Interrupted-Job Quarantine & Closed-Social Suppression:** Replaced Postmark with `Resend` (`puhukoc.com` SPF/DKIM/DMARC + Cloudflare Email Routing for `destek@puhukoc.com`), added heartbeat/DEAD-quarantine fencing in `JobRunnerService`, and suppressed social/room notifications when social flags are off.
- **2026-10-13..25 — Invite Notifications & Pilot Daily-Reminder Email Switch:** Added `InviteEventsListener` (`register: puhu`) and `notifications.daily_reminder.email_enabled` pilot cost switch.
- **2026-07-16..09-14 — W5 Foundation, SSE Inbox, Web Push & Coach Digest (`0018–0020`, `APP-054`, `APP-094`):** Shipped `JobQueuePort`, `ConfigRegistryModule`, SSE notification drawer, VAPID web push with SSRF DNS guards, and coach risk digest cron.

### 2026-12-08 · Bounded realtime connections

Notification stream admission reserves capacity before checking the login session. Configure `notifications.stream.max_per_session` (default 3), `max_per_user` (6) and `max_per_instance` (256) in the same namespace. Saturation rejects new connections with 429. Limits apply within each API process. Since 2026-12-23 the 25-second heartbeat only keeps the connection open; the session is validated on each delivered event. See `notification-stream.service.ts` and its admission/revocation tests.

### 2026-12-08 · Mobile prelaunch hardening

Apply migration 0148 before the API. Daily reminder mail defaults off. The worker checks the current verified address and saved preference, then reserves one attempt from a shared daily reminder budget (default 50 per UTC day). Legacy jobs without a user ID are skipped. Expo registrations are bound to a login session. Legacy tokens must register again; revoked sessions receive no new deliveries. Lock-screen previews use generic inbox copy to cover offline sign-out. See SendEmailHandler and SendPushHandler.

### 2026-12-09 · Shared Resend delivery budget

Apply migration 0149 before updating workers. All Resend calls reserve one attempt immediately before network dispatch. The daily UTC cap defaults to 100 and protects 20 attempts for password recovery. Recovery may also consume unused general capacity. Configure `notifications.email.resend_daily_limit` and `notifications.email.recovery_daily_reserve` against the deployment allowance. A zero total pauses Resend. Console delivery is unmetered. Network failures retain the charge because provider receipt can be uncertain. Exhaustion causes queued deliveries to follow the existing bounded retry and DEAD-job policy. Expired identity tokens are checked before dispatch. See ResendBudgetService and ResendEmailAdapter.
