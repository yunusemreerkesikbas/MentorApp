# Coaching (`modules/coaching` · W2)

> Core student study ritual: Onboarding, Daily Panel (`/panel`), Weekly Plan & `Puhu’yla planla`
> (`/plan`), Focus Sessions (`/seans`), Study Notebooks (`/defter`), Mock Exam Analysis (`/analiz`),
> Weekly Recap (`Wrapped`), and Vision Board (`/hedef`).

---

## 1. Overview & Architecture

`CoachingModule` owns the student's personal study loop and behavioral records. All tables enforce
`FORCE ROW LEVEL SECURITY` (`withUserContext`) and explicit `userId` repository predicates.

- **Boundary discipline:**
  - Imports `[ContentModule, IdentityModule]` for verified exam taxonomy/calendar and user profile context.
  - Exports public aggregate services (`CoachEvidenceService`, `StreakService`, `PlanService`, `StudentCoachingSummaryService`) consumed by `AIModule`, `PaymentsModule`/`PromotionsModule`, `EconomyModule`, `CommunityModule`, and `MentorshipModule`.
  - **Never calls the LLM directly:** AI narrations, greetings, and `Puhu’yla planla` previews live in [`AIModule`](./ai.md); Coaching owns the deterministic rule engine, net/streak math, and atomic state mutations.
- **Timezone rule:** Daily plans, past-date edit locks, mood check-in windows, and weekly review boundaries use **`Europe/Istanbul`** calendar dates (`YYYY-MM-DD`, Monday week start).

---

## 2. Core Subsystems & Current Rules

### 2.1 Daily Ritual & Mood (`/panel`, `GET /v1/coaching/today`)
- **Single-request dashboard payload:** Returns today's tasks, streak status, `focusGoal { goalMinutes, focusMinutesToday }`, anonymous `focusingNow` count (hidden below `coaching.public_pulse.min_people`), `weeklyRecapPeriod` (resolved independently of whether the exam date has passed), and `canLightenPlan` (true when today has `>=1` pending non-`MENTORSHIP` task).
- **Mood Check-in (`POST /v1/coaching/mood-checkins`):** 5 states (`GREAT`, `GOOD`, `OKAY`, `LOW`, `EXHAUSTED`) + optional struggle note. Rule engine returns an immediate Companion-register acknowledgement; Premium/unlocked students also receive an adaptive Puhu reflection (`POST /v1/coach/mood-reflection`) and, on `LOW`/`EXHAUSTED` with `canLightenPlan`, a one-tap `"Puhu’yla planı hafiflet"` action.
- **Public Pulse (`GET /v1/coaching/public/pulse`):** Anonymous, throttled count of distinct people who studied in the last 24h (`null` below threshold), powering the landing page's live companionship line.

### 2.2 Weekly Plan & `Puhu’yla planla` (`/plan`, `/v1/plan-tasks/*`)
- **Task lifecycle:** `PENDING` ↔ `DONE`. Tasks carry `taskDate` (`YYYY-MM-DD`), `title`, optional taxonomy-verified `subject`/`topic`, optional `durationMinutes` (`5–200`), and `origin` (`null` | `AI_ADAPTATION` | `MENTORSHIP` | `COMMUNITY_COACH` | `ANALYSIS` | `WEEKLY_RECAP`).
- **Human Coach Tasks (`origin: 'MENTORSHIP'`):** Carry `assignedByCoach: true` and `coachNote`. Protected from AI plan-adaptation moves/deletes; student deletions are recorded in `mentorship_dropped_assignments` so the human coach sees transparent feedback.
- **`Puhu’yla planla` (Adaptive Planning):**
  - Wizard seeded by `GET /v1/coach/plan-adaptation/brief` (or Coin-funded `/v1/coach/plan-previews/brief`), showing verified 28-day study evidence and suggested weekdays/minutes/subjects.
  - While the model builds the 7-day `MOVE`/`ADD` preview, the UI renders the **"Şehrin üstünde" (`.plan-coach-night`) waiting stage**: masked Puhu flying over the night city (`puhu-magic-loop.mp4`) as verified evidence items drop onto rooftops as taped Caveat paper notes.
  - Applying selected changes (`POST /v1/plan-tasks/adapt`) is **atomic** under an opaque `planRevision` optimistic-concurrency guard (`409 PLAN_REVISION_CONFLICT` if stale).

### 2.3 Focus Sessions (`/seans`, `/v1/study-sessions/*`)
- **Timer modes:** Pomodoro presets (`25/5`, `50/10`), custom duration (`5–200` min), and open-ended `stopwatch` (`focusMinutes: null`, records actual elapsed seconds on completion up to 24h ceiling).
- **Stage & Rooms ("Işıklar kısılır"):** Full-bleed `.room-stage` with top-down illustrated rooms (`LIBRARY`, `CAFE`, `HOME`), ambient audio tracks (`session_ambient`), optional shared study table (`MASA-` code from `CommunityModule`), and "Sade görünüm" distraction-free toggle.
- **Completion & Polaroid Share Card:** Finishing a qualifying session credits `daily_activity` + streak, opens the session reflection check-in (with masked Puhu for Premium AI reflection), and offers a downloadable **Polaroid share card**.

### 2.4 Study Notebooks (`/defter`, `/v1/coaching/notebooks/*`)
- **Two notebook kinds:**
  1. **System Mistake Notebook (`MISTAKE`):** Automatically provisioned per user for question photos, error types (`KNOWLEDGE_GAP`, `CARELESS`, `TIME_PRESSURE`, `MISREAD`), and spaced-repetition review.
  2. **Custom Notebooks (`CUSTOM`):** Free-form lined/grid/dotted/blank notebooks with ink strokes, stickers, and photo cards, optionally bound to an exam subject. Free tier includes a base slot count; permanent extra slots can be unlocked with Coin (`POST /v1/economy/notebook-slots`) or unlimited with Premium.
- **Desk ("Masa"), Table of Contents ("İçindekiler"), and Review Fan ("Yelpaze"):**
  - `/defter` displays notebooks as tactile bound covers on a wooden shelf.
  - Opening a notebook shows `GET /v1/coaching/notebooks/:id/contents` (one row per non-empty page with student-authored title, topic, entry/due/sticker/ink counts — 2 DB queries total regardless of size).
  - Mistake entries follow a **2 / 7 / 21-day spaced review ladder** (`POST /v1/coaching/notebook/entries/:id/review` with idempotent `reviewId` UUID) and fan out as interactive flashcards (`Yelpaze`).

### 2.5 Mock Exams, Net Engine & Deep Analysis (`/analiz`, `/v1/mock-exams/*`)
- **Server-only Net Calculation:** `correct - wrong / penaltyRatio` per exam family rule (`@mentor/core`), stored immutably with per-subject breakdowns and topic-level wrong maps.
- **Ghost ("Geçmiş-Ben") Comparison:** Compares the latest mock exam against the student's own historical baseline — **never** against other students.
- **Analysis → Plan Loop (`POST /v1/coaching/analysis/plan-task`):** Creates or reuses an `ANALYSIS`-origin study task pinned to the highest-impact focus subject, guarded against stale baselines (`409 ANALYSIS_FOCUS_CHANGED`).

### 2.6 Weekly Recap (`Wrapped` & Deep Analysis, `/v1/coaching/weekly-recaps/*`)
- **Status thresholds:** `EMPTY` → `PARTIAL` (returns `nextStorySignals[]` guiding how to unlock) → `READY`.
- **Owned Immutable Reports:** Acquired via Premium, earned quest right, or Coin (`POST /v1/coaching/weekly-recaps` with `Idempotency-Key`). Freezes the week's rhythm (`longestSessionMinutes`, `focusTimeBand`, `peakFocusDay`, `subjectBreakdown`, `highlights[]`), assigns an energetic **Puhu weekly nickname** (`weeklyTitle`), generates Puhu's narrative story, and includes `deepAnalysis` (completed-week deltas + taxonomy subject averages) and a one-click follow-up plan task (`POST /v1/coach/weekly-recaps/:id/plan-task`).

### 2.7 Vision Board (`/hedef`, `/v1/coaching/vision/*`)
- Stores the student's target university/department/score goal (`POST /v1/coaching/vision`) and a separate tactile collage board (`PUT /v1/coaching/vision/board` with presigned R2 photos, taped notes, and `HungBoard` physics). Updating the collage never invalidates the cached Premium Puhu vision note.

---

## 3. API Surface

| Method & Path | Purpose |
|---|---|
| `GET /v1/coaching/today` | Daily dashboard state, tasks, streak, focus goal, `weeklyRecapPeriod`, `canLightenPlan` |
| `GET /v1/coaching/public/pulse` | Public anonymous 24h active study count |
| `GET\|POST /v1/plan-tasks`, `PATCH\|DELETE /v1/plan-tasks/:id` | CRUD for daily/weekly plan tasks (`?date=` or `?from=&to=`) |
| `GET /v1/plan-tasks/calendar` | Distinct task dates in a range (calendar dots) |
| `POST /v1/plan-tasks/adapt` | Atomic application of `Puhu’yla planla` `MOVE`/`ADD` changes under `planRevision` |
| `POST\|GET /v1/study-sessions`, `PATCH /v1/study-sessions/:id` | Start, heartbeat, pause, complete, or abandon focus sessions |
| `GET\|POST /v1/mock-exams`, `PUT\|DELETE /v1/mock-exams/:id` | Log, recompute, or delete mock exam results |
| `GET /v1/coaching/analysis`, `POST /v1/coaching/analysis/plan-task` | Subject trends, Ghost comparison, mistake signals, and 1-click focus task |
| `GET\|POST /v1/coaching/notebooks`, `GET\|PATCH\|DELETE .../:id` | List/create/manage `MISTAKE` and `CUSTOM` notebooks |
| `GET /v1/coaching/notebooks/:id/contents`, `GET\|PUT .../:id/pages/:index` | Notebook table of contents and per-page ink/notes/stickers |
| `GET\|POST /v1/coaching/notebook/entries/*`, `.../review-summary`, `.../review-history` | Mistake card CRUD, 2/7/21d spaced review, and progress stats |
| `GET /v1/coaching/weekly-review` | Live completed-week rule summary & `Wrapped` highlights |
| `GET /v1/coach/weekly-recaps/access`, `GET\|POST /v1/coach/weekly-recaps/*` | Owned immutable Weekly Recap & Deep Analysis archive + follow-up task |
| `GET\|POST /v1/coaching/vision`, `PUT /v1/coaching/vision/board` | Target goal & Vision Board collage |

---

## 4. Gotchas & Invariants

1. **Never mutate `plan_tasks` outside `PlanService`:** AI, Mentorship, Analysis, and Weekly Recap all create tasks through `PlanService` seams so revision counters, Istanbul date validation, and `origin` provenance stay consistent.
2. **Collage vs. Goal separation:** `PUT /v1/coaching/vision/board` replaces only the visual collage JSON and must not touch the goal columns or bust the cached `vision-note` AI prompt.
3. **Expired exam calendar fail-safe:** When an official `examDate` passes, `countdown` becomes `null` (never negative), while `weeklyRecapPeriod` continues resolving the user's exam family so weekly reviews and study sessions keep working.
4. **Notebook upload capabilities:** Never pass raw R2 URLs from the client; every notebook or vision-board image goes through a single-use `/v1/storage/uploads/:ticket` capability.

---

## 5. Geliştirmeler (Condensed Milestone Timeline)

- **2026-12-15 Weekly recap audio in EAS builds.** The root `.easignore` now includes all six audio files imported by `apps/mobile/src/components/recap/recap-audio.tsx`. When changing a cue, update the archive list and check the archive with `eas build:inspect --stage archive` before submitting a build. The local source checkout can resolve files that are absent from the uploaded archive.

- **2026-12-15 Mobile notebooks.** Swipe empty paper to turn pages while the main dock stays mounted. Hold a sticker, note, camera or gallery control and drop it on the page. Drag an item onto the bottom delete target to remove it. Mistake cards retain their confirmation flow. Pull a tool header down to dismiss it. Drawing and pending uploads block page swipes. Removed the package hint. See `notebook.tsx`, `page-editor.tsx`, `page-drag.tsx` and `board-gestures.ts`.
- **2026-12-15 Photo uploads.** Notebook and avatar photos use shared on-device preparation and foreground PUTs. Rebuild the native client for ImageManipulator. A storage 503 can still prevent uploads. Look for allowlisted `storage.put.*` and `storage.list.*` events in the API logs after deployment. Failed attempts retain their reservations. See `device-photo.ts`, `storage-budget.service.ts` and `log-record.ts`.

- **2026-12-14 Mobile weekly recap audio.** Open a weekly story and use the speaker control to mute or resume the six bundled web tracks. Each slide follows the shared cue plus elapsed story time. Pausing, holding, opening the note or backgrounding stops playback. A late seek cannot restart a dismissed slide. See `recap-story.tsx`, `recap-audio.tsx` and `recap-track.ts`.

- **2026-12-13 Mobile notebooks match the web.** Open **Defterlerim** to see the web's desk: the mistake notebook and your own books on the wood, a lamp for the theme, and the next book's package. A book opens on its cover, then its contents, then one page at a time; swipe a page or use the buttons below it.
  - **Page.** The bottom dock holds the tools: **Ekle**, **Ara**, **Sticker**, **Kâğıt**, **Çiz** and **Not** in the mistake notebook. A custom book has **Fotoğraf** instead of the first two. Tap a layer to select it, then drag, pinch or rotate it, or use the bar that replaces the dock. Double-tap a note to write in the row above the keyboard. Every edit saves itself, and the name pill says when; leaving waits for the save and asks only when the server refused it.
  - **Yanlışlarım and review.** **Ara** opens the list with search and filters, and puts the chosen questions on the open page. A tap on a placed card, or the due chip on the desk, opens the review deck: turn the card over, answer with the buttons or a swipe, and see a summary. An unanswered save gives up after 20 seconds so the card can be sent again; the review id keeps it one answer.
  - **Limits.** A page takes 40 layers, 12 question cards and 200 strokes, and the free plan 50 questions. The app checks the same shared schema as the API, so a full page says so before the save.
  - **Related files:** `apps/mobile/src/components/notebooks/`, `apps/mobile/src/lib/{notebooks-view,notebook-saver,review-session,with-deadline}.ts`, `packages/core/src/notebook-{pen,layout,page-reducer,review-deck}.ts`. Standards: [mobile.md](../standards/mobile.md).

- **2026-12-13 Short sessions in Today.** Finish a short focus session, then check **Bugün** on web or Android. When the day has only short completed sessions, the card acknowledges the saved effort and explains the streak result. If the daily summary reports focus while no qualifying session is listed, the card acknowledges the recorded time. Goal progress and streak eligibility continue to use the API values. See both `session-today-card.tsx` components and the short-session Playwright case.

- **2026-12-13 Study Room invitations.** Open a table's **Davet kodu** sheet to read or share the code. The native sheet uses the title font size and line height together so the code fits vertically. A signed-out web recipient goes to sign-in and returns to the invited table after authentication. Recipients can still choose signup when it is open. See `room-sheets.tsx`, `room-join-shell.tsx`, and the web auth screens.

- **2026-12-11 — Mobile collage editor redesign.** Open **Kolajı düzenle** to see the board above a bottom dock (Görsel, Metin, Çıkartma, Şablon, Pano); each tab opens a half panel that leaves the board in view. Tap a layer to select it, then drag, pinch or rotate it; the layer bar offers edit, font, colour, frame, opacity, front/back, duplicate and delete. Double-tap a text, or add one from **Metin**, to type in a row above the keyboard while the board updates. A whole drag or edit is one undo step, and the board saves itself. **Paylaş** sends the board or a phone wallpaper as a PNG to any app, or posts it to a community room. See `apps/mobile/src/components/vision-board/editor/` and `packages/core/src/board-reducer.ts`.

- **2026-12-11 Study buddy visibility.** On the mobile and web session screens, an empty study buddy card with table suggestions appears only when Study Rooms is enabled. Existing pairings and pending requests remain available while social features are enabled. See both session screens and `SessionBuddyCard`.

- **2026-12-11 Mobile UI and web parity.** Open a running focus session to see the dial centered above the safe-area controls. The Theme sheet uses the same radio options as Appearance, and selecting a room from Plain view restores that room in one state update. Under Analysis, expand a past mock exam for correct, wrong, and blank counts with a per-subject bar and net. New and edited result fields use the neutral mobile surface. See `study-session.tsx` and `components/analysis/`.

- **2026-12-11 — Mobile plan setup and month view.** Open **Puhu’yla planla** for the web-style Puhu question bubble, progress indicator, choice cards, and footer. Open **Takvim** to see **Ay** by default when no view has been saved. The month board omits rows that fall entirely outside the displayed month. Tap a day's excess-task count to open **Gün** with all its tasks. See the [plan wizard](../../apps/mobile/src/components/plan/puhu/plan-puhu-wizard.tsx) and [month board](../../apps/mobile/src/components/plan/calendar/plan-month-board.tsx).

- **2026-12-11 — Mobile plan wizard canvas.** Open **Puhu’yla planla** to see the theme-aware onboarding canvas with a soft glow in opposite corners. The backdrop sits behind the controls and works with the keyboard and scrollable steps. See [plan wizard backdrop](../../apps/mobile/src/components/plan/puhu/plan-wizard-backdrop.tsx).

- **2026-12-07 — Analysis canvas matches web on mobile.** The mobile Analysis screen uses the web canvas tokens in both themes. Open Analysis to see the same background on the progress, mistakes, and result-entry views. See [mobile Analysis](../../apps/mobile/src/app/%28app%29/%28tabs%29/analysis.tsx) and [the shared color tokens](../../packages/ui/src/tokens.ts).

- **2026-12-03 — Android Plan form input and accessibility.** In Plan, open **Add task** or **Edit
  task** and use the numeric keyboard for **Study duration**. The fields are exposed to the native
  accessibility hierarchy, and durations outside 5–200 minutes still show the existing validation.
  The fix lives in the shared modal body in `apps/mobile/src/components/ui/draggable-sheet.tsx`.

- **2026-12-01 — Bare onboarding icons (web + mobile).** Exam, motivation, career fallback and completion-summary icons now render without decorative pastel circles. Continue through student or coach onboarding as before; selected-card fills and checkmarks still indicate choices. Removed unused icon color variants from callers. Related files: both apps’ `components/onboarding-play/play-choice.tsx` and onboarding step components.

- **2026-11-28 — Android notebook ink editing (QA-05).** Open a notebook page and select **Pen** or **Eraser**. A sweep erases every stroke it touches as one edit, including previously saved strokes. Use **Undo** and **Redo** before saving. Finish drawing to scroll the page again. History applies to ink edits in the current session, and a new edit clears the redo stack. Superseded on 2026-12-13; drawing now lives in `use-ink-draw.ts` and the shared `packages/core/src/notebook-ink.ts`.

- **2026-11-28 — Android first mock exam CTA (QA-01).** Open **Analiz → Gelişim** with no recorded results and tap **İlk denemeni gir** above the guidance steps. The Analysis scroll viewport ends above the floating navigation and expands when the keyboard hides the bar. The phone-width web tests now expect the Turkish net format, such as `42,00`. See the mobile Analysis screen and focus card and `apps/web/e2e/analysis.spec.ts`.

- **2026-11-28 — Notebook page photo preview (V-002).** Web notebook pages display signed photos without requiring storage CORS headers. Select a photo and choose **Enlarge photo**, or double-click it. The preview uses the existing signed URL and the notebook lightbox. Vision Board export still requests CORS so it can read canvas pixels. See `notebook-page-stage.tsx`, `notebook-image-lightbox.tsx` and `bounded-media.spec.ts`.

- **2026-11-27 — Mobile collage labels.** Goal text scales within its collage layer when there is little vertical space. Stored coordinates and typography settings are preserved. See `apps/mobile/src/components/vision-board/board-item.tsx`.

- **2026-11-27 — Analysis entry parity.** Android asks before discarding a new mock exam draft with the system Back button. The form explains a disabled save beside the button. Web and Android display scores with the shared `@mentor/core` `formatNet`, including `28,00` in Turkish. Android queues reward scenes while the notebook is open so its index sheet can be used uninterrupted. See the mobile analysis screen and celebration provider and the web analysis components.

- **2026-11-27 — Mistake entry field label.** When adding or editing a mistake, the optional reason is labeled “Hata türü” in Turkish. Existing entries retain their selected values. See the web message catalogs and mobile `src/i18n/{tr,en}.ts`.

- **2026-11-23 | APP-142 notebook navigation.** Android Back on a page returns to Contents; since 2026-12-13 it saves first and asks only when the save was refused. Localized notifications preserve the mistake-review window and revisit filter. Notebook page links use the shared zero-based page limit. See `use-page-saver.ts`, `notifications-view.ts` and `notebooks-view.ts` under `apps/mobile/src/`.

- **2026-11-23 | APP-142 Phase 3 mobile study surfaces.** Open My Notebooks from the dashboard to create or edit a cover, open Contents and edit a page, or review mistakes in the fan. Analysis and localized notification links carry the selected exam, topic, or entry. The dashboard's Vision Board card opens the goal and the collage. Use a template or edit layers directly, save a draft or publish it to the dashboard, and share a rendered image with a joined community room. Both editors accept camera or gallery photos. See `apps/mobile/src/components/notebooks/`, `apps/mobile/src/components/vision-board/` and `apps/mobile/src/lib/notifications-view.ts`.

- **2026-11-23 · Mobile private media.** Native notebook and vision-board views call `useAuth().mediaImageSource(url)`. For bounded grants, the helper sends a bearer to the configured API's `GET /v1/storage/media/mobile-private?grant=…`; HEAD uses the same session and grant checks. Browser image requests still use the private media cookie. Direct signed image URLs receive no bearer. See `media.controller.ts` and `apps/mobile/src/lib/media-image-source.ts`.

- **2026-11-23 · Notebook page photos.** Request the existing notebook image upload URL with `purpose: "page"`, upload the file, and save the returned key on an image layer with `frame: "none"`. Pages store geometry and private object keys. Responses resolve session-bound image URLs. Each saved image counts toward the notebook photo limit, and the notebook sweep preserves referenced page media. Bounded storage accepts page-prefixed filenames only for notebook images. Account erasure collects their keys before deleting page documents. Entry-photo clients keep their existing request format. See `packages/validation/src/coaching.ts` and `apps/api/src/modules/coaching/application/mistake-notebook.service.ts`.

- **2026-11-21 — Mobile Streak Rescue celebration deferral & Weekly Chest Android verification (`apps/mobile`):**
  - **What was done:** Gated `StreakRescueSheet` in `dashboard.tsx` (`offer={celebrations.active ? null : (rescueQuery.data ?? null)}`) so an active full-screen celebration (`AchievementScene`, `StreakScene`, etc.) finishes before any Streak Rescue offer opens, and added single-line `numberOfLines={1}` clamping on Panel/Chest CTAs to avoid Fabric fractional-density wrapping. Also wired `MistakeNotebookView` `Deftere dön` back action and intra-tab stack dismissal (`dismissAll()` before `router.replace`) so Analysis Android Back navigation leaves no stale routes.
  - **Verification (Android `Puhu_Pixel`, isolated QA student):** Verified `StreakRescueSheet` (`canAfford: false` `50/200 Coin` opening `QuestsSheet` -> `3/5` weekly progress), Ready Weekly Chest (`5/5` days -> `TodayPathCard` + `QuestsCard` -> `ChestScene` lamps + Android Back `Sonra` preserve -> `Sandığı aç` clip + Caveat note + `+100 Coin` balance update & `OPENED` revisit), and `StreakRescueSheet` (`canAfford: true` `260/200 Coin` waiting behind `AchievementScene`/`StreakScene`, `Günü dondur` freeze deduction `200 Coin` -> streak `7 -> 8` + `Şimdilik geç` dismissal); temporary DB fixtures restored to baseline afterward.
  - **Related files:** `apps/mobile/src/app/(app)/(tabs)/dashboard.tsx`, `apps/mobile/src/components/panel/{quests-card,streak-rescue-sheet,primitives}.tsx`, `apps/mobile/src/components/celebrations/chest-scene.tsx`, `apps/mobile/src/components/analysis/{analysis-progress-view,analysis-link,mistake-notebook-view}.tsx`, `apps/mobile/src/components/navigation/{role-tab-bar,app-header}.tsx`.

- **2026-11-19 — Mobile Analysis cards and mock exam entry.** Open Analysis for the weekly report, Puhu’s improvement path, net trend, subject averages and expandable exam history. Mistakes opens the notebook filtered by the selected reason, subject, topic or attempt. The exam form accepts a calendar date and shows the saved result before returning to Progress or opening its mistakes. Edit and delete are available from the history row menu. Only subject rows with recorded counts are sent to the API. Web and mobile share the focus presentation model in `packages/core/src/analysis-focus-path.ts`. See `apps/mobile/src/components/analysis/` and `apps/mobile/src/lib/analysis-api.ts`.

- **2026-11-19 — Analysis Back listener lifecycle:** The mock-entry hardware Back handler subscribes only while Analysis is focused and removes its subscription on blur. Related file: `apps/mobile/src/app/(app)/(tabs)/analysis.tsx`.

- **2026-11-18 — Mobile Analysis navigation parity, first slice:** The header now shows the exam caption, two sliding views (Gelişim / Yanlışlarım) and a separate Deneme ekle action. Entry remembers its originating view; Analize dön and Android Back return there. Same-account 411 dp Turkish/light Android checks passed for both views, entry and both return actions. Inner Analysis cards still need the phone-web visual pass. Related files: `apps/mobile/src/app/(app)/(tabs)/analysis.tsx`, `src/components/analysis/analysis-header.tsx`, `src/i18n/{tr,en}.ts`.

- **2026-11-16 — Partial mock exam results:** Enter the subjects you attempted in the mobile or web form. A section with recorded blanks still counts. Student analysis and weekly subject measurements skip legacy 0/0/0 placeholders at read time. Mobile uses the latest attempt for the recommended subject when adding a focus to Plan. See `packages/core/src/analysis.ts`, `apps/api/src/modules/coaching/infrastructure/mock-exam.repository.ts`, and the mobile and web Analysis components.

- **2026-11-16 — Mobile study session return:** Use “Panele dön” on the session screen to open the student dashboard from any entry point. The session screen is dismissed from the navigation stack. See `apps/mobile/src/app/(app)/study-session.tsx`.

- **2026-11-16. Mobile weekly recap archive.** Open *Geçmiş raporlarım* from Analysis or the recap access screen. The archive lists the student's saved reports by page and opens each report by its ID. An older purchase can use the original week and exam to recover its existing right at zero cost. Related files live under `apps/mobile/src/app/(app)/weekly-recap`.

- **2026-11-16. Mobile weekly deep analysis.** Open an owned report from the Analysis tab or switch to Deep Analysis from the story. Both views use the saved report. Deep Analysis shows the week's study rhythm, prior-week comparison, subject averages and sample counts, and the live follow-up task. Use the existing Plan task sheet to edit and save the recommendation against its report. Older reports show their original summary. Related files live under `apps/mobile/src/components/recap/`.

- **2026-11-16. Mobile Weekly Recap follow-up.** From the last slide, share the effort card as a PNG with the device share sheet, read the saved Puhu note or the week's closing message, or open a prefilled Plan task to review and save. The export captures the card view alone and uses the shared effort facts. Related files live in `apps/mobile/src/components/recap/` and the mobile Plan tab.

- **2026-11-09 — Phase 2.5 Mobile Vision Board & `Puhu’yla Planla` Adaptation (`apps/mobile`):** Added mobile Goal & Vision Board (`weekly-ritual-and-vision-card.tsx` calling `GET/POST /v1/coaching/vision`) and `Puhu’yla Haftalık Planı Uyarla` (`puhu-plan-adapt-card.tsx` calling `GET /v1/coach/plan-adaptation/brief`, `POST /v1/coach/plan-adaptation`, and `POST /v1/plan-tasks/adapt` with `planRevision` concurrency token).

- **2026-11-09 — Phase 2.3 Mobile Mock Exam Analysis & Mistake Notebook (`apps/mobile` & `@mentor/core`):** Extracted mock exam score row, validation, trend formatting, and taxonomy grouping helpers (`analysis.ts`) into `@mentor/core` (re-exported in `apps/web/src/app/[locale]/(app)/analysis/_components/analysis-types.ts` and `apps/web/src/lib/exam-taxonomy.ts`). Built the 3-tab mobile Analysis screen (`analysis.tsx` + `src/components/analysis/{analysis-progress-view,mock-exam-entry-view,mistake-notebook-view}.tsx`) supporting Ghost (`Geçmiş-Ben`) comparison, 1-click `POST /v1/coaching/analysis/plan-task` focus task creation, subject net averages, mock exam logging (`POST /v1/mock-exams`) with deep-link to Puhu evaluation, and the `2/7/21`-day Mistake Notebook card creation and spaced review loop (`POST /v1/coaching/notebook/entries/:id/review`).

- **2026-11-09 — Phase 2.2 Mobile Daily Ritual, Weekly Plan & Study Session (`apps/mobile` & `@mentor/core`):** Extracted `Europe/Istanbul` plan/date helpers (`plan-dates.ts`) and Pomodoro/stopwatch session helpers (`session.ts`) into `@mentor/core` (re-exported in `apps/web/src/lib/date-time.ts` and `plan-utils.ts`). Built the mobile Daily Panel (`dashboard.tsx` + `src/components/dashboard/*` covering 5-mood check-in, verbatim official exam countdown data card, 7-day streak band, Coin-based Streak Rescue, today's tasks, and daily quests), Weekly Plan (`plan.tsx` + `src/components/plan/*` with Monday–Sunday week strip, past-date read-only guard, origin badges, and task CRUD), and `AppState`-resilient Study Session (`study-session.tsx` + `src/components/session/*` supporting `25_5`, `50_10`, `custom`, and `stopwatch` modes plus post-session micro-reflection).

- **2026-11-07. Plan calendar regression fixtures.** Plan and mentorship tests now use Istanbul calendar dates or the API's default date. Browser duration and calendar cases pin the clock at 00:30 Istanbul while UTC is still on the previous day. The economy integration case restores its feature flag after failures and aligns its test clock for UTC quest progress. Run the affected API suites with a dedicated `TEST_DATABASE_URL` and `pnpm --filter @mentor/web test:e2e plan.spec.ts` for browser coverage. Related files include `apps/api/test/{coaching,mentorship,economy-quests,account-erasure,core-trial-social-boundary}.e2e-spec.ts`, `plan-mentorship.service.spec.ts`, and `apps/web/e2e/plan.spec.ts`.
- **2026-11-04 — Weekly Deep Analysis & Recommendation Follow-Up (`APP-135`):** Extended owned `weekly-recaps` snapshots with `deepAnalysis` (week-over-week study deltas, taxonomy subject averages, sample counts) and added `GET .../follow-up` + `POST .../plan-task` so students can turn a recap recommendation into a tracked plan task and see next week's outcome. Named AI coach **Puhu** (`Puhu’yla planla`) across all coaching surfaces and updatedweekly nicknames (`weekly-nickname.ts`) and achievements to the energetic Puhu register.
- **2026-11-03 — `canLightenPlan` & Istanbul Midnight Alignment:** Server-computed `today.canLightenPlan` gates the low-mood plan-lightening CTA; aligned plan defaults, past-date locks, mood, and adaptation on `Europe/Istanbul` midnight.
- **2026-11-01 — Owned Weekly Recap (`Wrapped`) Archive & Coin Access:** Added immutable `weekly_recap_reports` ownership (`GET/POST /v1/coach/weekly-recaps`), separating durable report ownership from rolling AI generation quotas.
- **2026-10-31 — `Puhu’yla planla` Night Waiting Stage ("Şehrin üstünde"):** Replaced the block loader with `.plan-coach-night` (`puhu-magic-loop.mp4` over the 3-layer night skyline + falling Caveat evidence notes).
- **2026-10-03 — Notebook Table of Contents ("İçindekiler") & Stopwatch Sessions:** Added `GET /v1/coaching/notebooks/:id/contents` (2-query summary of non-empty pages), task `durationMinutes` (`5–200`), and `preset: 'stopwatch'` open-ended study sessions.
- **2026-09-23..30 — Adaptive Planning Wizard & Brief:** Added `GET /v1/coach/plan-adaptation/brief` with 28-day weekday habits, custom `studyWeekdays`, and `source: 'PLAN'` capacity rules.
- **2026-09-08 — Notebook Review Progress & Analysis → Plan Loop:** Added `/v1/coaching/notebook/review-summary` & `review-history`, idempotent `reviewId` on card reviews, and `POST /v1/coaching/analysis/plan-task`.
- **2026-08-25..28 — Multi-Notebook Shelf ("Masa"), Review Fan ("Yelpaze") & Study Room Stage:** Shipped `CUSTOM` + `MISTAKE` notebook collection, spiral page editor (ink/stickers/notes), and top-down illustrated `/seans` room themes (`LIBRARY`/`CAFE`/`HOME`) with Polaroid share card.
- **2026-07-26..29 — Mentor Wrapped V1–V1.3:** Shipped weekly story deck (`recap`, `rhythm`, `highlights[]`, `focusTimeBand`, `peakFocusDay`, `nextStorySignals[]`).
- **2026-07-15..22 — W2 MVP Foundation (`0009–0042`):** Shipped onboarding, `/panel` daily loop, `/plan` calendar, `/seans` Pomodoro timer, `/analiz` net calculator + Ghost comparison, `/hedef` Vision Board, and `/defter` 2/7/21d mistake ladder.
