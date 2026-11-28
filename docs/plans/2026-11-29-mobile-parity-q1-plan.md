# Q1 · Defter — Mobile Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the Q1 gaps that Q0 found. First, the weekly-recap screen must open without params, and the Hedef and Analiz screens must not go blank after a deep link. Second, the mistake notebook gets web's due-review entry point and its "ikinci kez takıldın → toplulukta sor" handoff, linked back to the card.

**Architecture:**
- Each behaviour gets a small pure helper in `src/lib/*` or `components/*/…-flow.ts`, so `node --test` can cover it.
- Screens only wire the helpers to the existing API calls.
- The community question is posted from a notebook-owned sheet, following `components/vision-board/board-share.tsx`. P's community files are not touched; the result opens in P's existing `/(app)/community-thread` route.

**Tech Stack:** Expo SDK 58 · expo-router · React Native · TanStack Query · `@mentor/api-client` `http` · `@mentor/types` · `node:test`.

**Spec:** `.superpowers/parity/2026-11-29-mobile-parity/prompts.md` (Agent Q · Q1) and `.superpowers/parity/2026-11-29-mobile-parity/ledger.md` (## Q · Q0, owner decisions: "Q1'in başında" fixes first).

## Global Constraints

- Work only on `feature/APP-142-mobile-parity`, in the main checkout. No worktree, no push.
- Q's files only. Do not touch `app/(app)/(tabs)/community.tsx`, `community-thread.tsx`, `components/community/**`, `lib/forum-api.ts` or `lib/forum-attachments.ts`. These are P's; reading and calling their exports is fine.
- Shared files (`app/_layout.tsx`, `app/(app)/_layout.tsx`, `packages/*`, `components/ui/**`, `navigation/**`) need a `KİLİT Q` line in the ledger first. This plan needs none.
- No new dependency.
- New copy goes in `src/i18n/notebooks-tr.ts` / `notebooks-en.ts` only. `tr.ts` and `en.ts` stay untouched. Reuse web wording verbatim where it exists (`apps/web/messages/tr.json` `notebook.stuck_*`, `notebook.due_strip`, `community.notebook_*`).
- Voice: the notebook is Companion register, calm. No "AI".
- Photo upload on mobile uses `putDevicePhoto` (`lib/device-photo.ts`), with one upload ticket per user, one at a time. Q1's share copies the stored photo server-side (`POST /v1/forum/attachments/copy`), so no upload happens here.
- Dev DB: write only to QA accounts (test1/test2). Log every write in the ledger.
- Gate per task: `pnpm --filter @mentor/mobile typecheck`, `lint` and `test` green. For a changed screen: Android light and dark, 360 dp, font scale 1.3, touch targets ≥ 44 dp, and an `accessibilityLabel` on icon-only controls.
- Commit only after owner approval. Use `git commit -- <paths> -m "fix(mobile): …"` / `feat(mobile): …` with the Co-Authored-By line, and never `git add -A`.

## Review Focus

1. **The answer lands, but the thread post fails.** The card is already reviewed. The stuck sheet must show the error and let the student retry or skip, and must not re-send the review. Test: `stuckOffer` is pure, and the sheet keeps the review result (Task 4 Step 1).
2. **The thread posts, but `community-thread` linking fails.** The question is public. Show `notebook_link_failed`, still open the thread, never re-post. Test: `linkOutcome` (Task 4).
3. **The user has joined no QA zone.** Show "önce bir soru alanına katıl" with a link to the community tab. Never show an empty picker with an enabled button. Test: `askZones([])` returns `[]` and the sheet renders the empty state (Task 4).
4. **Recap without params for a user with no exam or no taxonomy.** Show the existing `load_error` card and its retry, not a crash or a spinner that never ends. Test: `resolveRecapExam` (Task 1).
5. **Due count is 0, or the overview fails.** The chip is hidden and the screen still renders the book. Test: `dueChipCount` (Task 3).

---

### Task 1: Weekly recap opens without params (web parity)

Web `weekly-recap-entry.tsx` reads the user's exam (`me.examType` → calendar → `exam.id`) when the URL has no `examId`. Mobile throws `load_error`.

**Files:**
- Modify: `src/components/recap/recap-flow.ts` (add helper)
- Modify: `src/app/(app)/weekly-recap.tsx:81` (use it)
- Test: `src/lib/recap-flow.spec.ts`

**Interfaces:**
- Produces: `resolveRecapExam(param: string | undefined, fallback: () => Promise<string | null>): Promise<string>`. It returns `param` when it is a non-empty string. Otherwise it awaits `fallback()`. It throws `Error("no-exam")` when both are missing.

- [ ] **Step 1: Failing tests** in `recap-flow.spec.ts`, `describe("recap exam")`:
  - `resolveRecapExam("e1", fail)` → `"e1"`, and `fallback` is not called.
  - `resolveRecapExam(undefined, async () => "e2")` → `"e2"`.
  - `resolveRecapExam(undefined, async () => null)` rejects with `/no-exam/`.
- [ ] **Step 2:** Run `pnpm --filter @mentor/mobile test`. Expected: FAIL, `resolveRecapExam` is not exported.
- [ ] **Step 3: Implement** in `recap-flow.ts`. In `weekly-recap.tsx`, replace the `typeof examId !== "string"` guard:
  - Keep the guard only for `recovering && typeof weekStart !== "string"`.
  - Resolve the exam with fallback `async () => (await fetchExamTaxonomy(user?.examType ?? ExamType.YKS, user?.examVariant ?? null)).exam?.id ?? null`. This is the same source `analysis.tsx:64-71` uses.
  - Use the result wherever `examId` was used in this load effect.
  - The existing catch maps errors to `load_error`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run typecheck.
- [ ] **Step 5: Android check.** Open `exp://127.0.0.1:8081/--/weekly-recap` with no params as test1. Expected: the offer or story card, not "Hikâyeyi şimdilik açamadım". Screenshot `Q1-recap-noparam-android.png`.

Out of scope: the "Geçmiş raporlarım" archive list on the entry. Mobile already has `recapArchiveParams`; if Q0's pair shows it missing, it goes to Q3.

### Task 2: Hedef and Analiz go blank after a deep link

Q0 saw a white screen at 14 s on `vision-board` and `analysis` deep links, while in-app navigation renders. Cause unknown. Debug first, then fix.

**Files:** decided by the diagnosis, inside `app/(app)/vision-board/**`, `app/(app)/(tabs)/analysis.tsx` and their components. A cause in `app/(app)/_layout.tsx` (shared) needs a KİLİT line and an owner note before editing.

- [ ] **Step 1: Reproduce** with superpowers:systematic-debugging.
  - Take an `EMÜ Q` slot.
  - Open each deep link cold, after `force-stop` of Expo Go, and warm.
  - Capture `adb logcat -d | grep -i "ReactNativeJS\|Error"` and the Metro log.
  - Record in the ledger: cold or warm, and the error text.
- [ ] **Step 2: If it does not reproduce** (three tries each, cold and warm), log "Q0 boş ekran tekrarlanmadı, büyük olasılıkla bundle yükleme gecikmesi" with the screenshots, and close the task without a code change.
- [ ] **Step 3: If it reproduces,** write the smallest failing check that pins the cause.
  - Pure logic: a `*.spec.ts` test.
  - Render-only: a scripted adb repro saved as `scratchpad/q1-blank.sh`.
- [ ] **Step 4:** Apply the fix and re-run the repro. Expected: content within 14 s, cold and warm. Screenshots `Q1-hedef-deeplink-android.png` and `Q1-analiz-deeplink-android.png`.

### Task 3: Due-review entry point on Yanlış Defterim

Web shows a `due_strip` chip ("{count} soru tekrar zamanı") on the notebook when `overview.dueCount > 0`. Tapping it opens the review deck. Mobile already has the deck (`MistakeNotebookView` with `reviewing: true`, `NotebookFan`, and the due filter in `fetchNotebookEntries`), but `notebook.tsx` has no counter. `getBook()` drops `dueCount` from `GET /v1/coaching/notebook`.

**Files:**
- Modify: `src/lib/notebook-api.ts` (`getBook` also returns `dueCount`)
- Modify: `src/lib/notebooks-view.ts` (helper)
- Modify: `src/app/(app)/notebook.tsx` (chip above the İçindekiler list, mistake book only)
- Modify: `src/i18n/notebooks-tr.ts`, `notebooks-en.ts`: `"dueStrip": "{count} soru tekrar zamanı"` / `"{count} questions are due"`
- Test: `src/lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `getBook()` result gains `dueCount: number`. The field is optional on custom notebooks; default 0.
- Produces: `dueChipCount(book: { kind: string; dueCount?: number } | undefined): number | null`. It returns the count when `kind === "MISTAKE"` and the count is > 0, otherwise `null`.

- [ ] **Step 1: Failing tests:**
  - `dueChipCount(undefined)` → `null`.
  - `{ dueCount: 0 }` → `null`.
  - The mistake book with `dueCount: 3` → `3`.
  - A custom notebook with `dueCount: 3` → `null`.
  - The mistake book is `kind === "MISTAKE"` (`notebook.tsx:65`).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** The chip:
  - Uses `Chip` from `components/ui` with a history icon.
  - Has `accessibilityLabel` = the same text and a ≥ 44 dp hit area.
  - On press, opens the sheet with `{ scope: {}, reviewing: true }`, the same state `review=due` already sets.
  - After a review, `onRefresh` refetches the book so the count drops.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: PASS.
- [ ] **Step 5: Android check.** test1 with at least one due entry. If none, create one on test1 with a past `nextReviewAt` through the app and log it in the ledger.
  - Chip visible → tap → deck → answer → count −1.
  - Light, dark, 360 dp, font 1.3.
  - Save as `Q1-due-chip-*.png`.

### Task 4: "Bu soru seni ikinci kez yakaladı" → Toplulukta sor

**Web behaviour** (`notebook-review-panel.tsx:247-268`, `StuckPanel`, `use-notebook-handoff.ts`):
- After an unsolved answer on a card that was already reviewed (`reviewCount > 0` before the answer) and has no `communityThreadId`, the deck is replaced by a stuck screen. It shows the title, the subtitle, the card row, the copyright note, "Toplulukta sor" and "Şimdilik geç".
- The composer is prefilled with the label "Ders · Konu" as the title and offers the card photo. The photo is copied server-side.
- After the thread is created: `POST /v1/coaching/notebook/entries/{id}/community-thread { threadId }`, then a toast.

On mobile, all of this lives in a notebook-owned sheet.

**Files:**
- Create: `src/components/notebooks/notebook-ask-flow.ts` (pure)
- Create: `src/components/notebooks/notebook-ask-sheet.tsx` (stuck screen + compose step)
- Modify: `src/lib/notebook-api.ts`: add `linkNotebookThread(id, threadId)` and `copyNotebookPhoto(sourceKey)`. The latter posts to `/v1/forum/attachments/copy` and returns `AttachmentInput`. It lives here because `lib/forum-attachments.ts` is P's.
- Modify: `src/components/analysis/mistake-notebook-view.tsx` (`review.onSuccess` opens the sheet when `stuckOffer` says so; the entry detail screen gets "Toplulukta sor" when `!communityThreadId`, like web `MissedRow`)
- Modify: `src/i18n/notebooks-tr.ts`, `notebooks-en.ts`: `stuckTitle`, `stuckSubtitle`, `stuckCopyright`, `stuckAsk`, `stuckSkip`, `askZone`, `askNoZone`, `askTitle`, `askBody`, `askPhoto`, `askPost`, `linked`, `linkFailed`. The TR text is copied verbatim from web `notebook.stuck_*` and `community.notebook_*`. `askNoZone` is new: "Soru sormak için önce toplulukta bir soru alanına katıl."
- Test: `src/lib/notebooks-view.spec.ts` (imports from `../components/notebooks/notebook-ask-flow.ts`)

**Interfaces:**
- Consumes: `postZoneThread`, `listForumZones` (`lib/forum-api.ts`, read-only), `ZoneView`, `ThreadView`, `AttachmentInput`, `NotebookEntryDto` (`@mentor/types`).
- Produces:
  - `stuckOffer(before: NotebookEntryDto, after: NotebookEntryDto, solved: boolean): boolean`. True when `!solved && before.reviewCount > 0 && !after.communityThreadId`.
  - `askZones(zones: readonly ZoneView[]): ZoneView[]`. Returns zones with `type === "QA"` and `myStatus === "ACTIVE"`.
  - `askTitle(entry: NotebookEntryDto, unlabelled: string): string`. Returns `[subjectName, topicName].filter(Boolean).join(" · ") || unlabelled`.
  - `linkOutcome(result: "linked" | "failed"): { toast: "linked" | "linkFailed"; openThread: true }`.
  - `<NotebookAskSheet entry onClose />`. On success it pushes `{ pathname: "/(app)/community-thread", params: { id, kind: "question" } }`.

- [ ] **Step 1: Failing tests:**
  - `stuckOffer`:
    - first miss (`reviewCount 0`) → false
    - second miss → true
    - solved → false
    - already linked → false
  - `askZones` keeps only active QA zones; `[]` → `[]`.
  - `askTitle` cases: both names, only the subject, and none (returns `"Etiketsiz"`).
  - `linkOutcome("failed").openThread === true`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement the flow helpers and the API calls.** Run the tests. Expected: PASS.
- [ ] **Step 4: Implement the sheet** (`FormSheet` from `panel/primitives`, like `MistakeNotebookView`).
  - **Step A, stuck screen:** title, subtitle, card label and error type, copyright note, "Toplulukta sor", "Şimdilik geç".
  - **Step B, compose:**
    - QA zone chips; the empty state is `askNoZone` plus a link to `/(tabs)/community`.
    - Title `TextField` prefilled with `askTitle`.
    - Body `TextField`.
    - Photo toggle, shown only if `entry.storageKey && entry.url`, off by default like web's "Defterdeki fotoğrafı ekle". On post, it runs `copyNotebookPhoto(entry.storageKey)` first.
    - Post: `postZoneThread`, then `linkNotebookThread`, then a toast from `linkOutcome`, then invalidate `["notebook"]` and `["forum"]`, then close, then `router.push` to the thread.
    - A ref guard against double-post, as in `board-share.tsx`.
    - The post error is shown inline. The review is never re-sent: the sheet receives the already-reviewed entry.
  - The solution photo is never offered (web rule).
- [ ] **Step 5:** Typecheck, lint and test. Expected: green.
- [ ] **Step 6: Android check** on test1.
  - Miss a reviewed card twice → stuck screen → compose → post to a QA zone test1 has joined → thread opens in P's screen → the card no longer offers "Toplulukta sor".
  - Also check: "Şimdilik geç", and the no-zone empty state (on test2, if it has no QA zone).
  - Light, dark, 360 dp, font 1.3.
  - Save as `Q1-stuck-*.png` and `Q1-ask-*.png`.
  - Log the posted thread id and the entry id in the ledger as dev DB writes.

---

## After the tasks

- Ledger: add "## Q · Q1 Defter ✅" with files, evidence paths, gate output, dev DB writes and open items. Open items: archive list (Q3), web closed-book scene (Q3).
- Write the owner a short summary in Turkish and ask for commit approval. On approval, commit only the files listed above.
