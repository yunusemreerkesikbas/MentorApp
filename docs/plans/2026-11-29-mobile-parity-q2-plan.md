# Q2 · Puhu ekleri — Mobile Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the Android app's remaining Puhu features to web parity. Puhu chat gets streamed replies, "Yanıtı yeniden üret", conversation delete, memory edit and clear-all, and the community-source flow. Two Premium-only notes are also added: the panel goal note and the analysis "Puhu'dan" ghost narration.

**Architecture:**
- Every decision is a pure helper with a `node:test` spec.
- Screens wire the helpers to the existing coach API.
- Streaming uses `expo/fetch`. It ships inside `expo` (no new dependency), and React Native's global `fetch` cannot read a response body as a stream.
- All Premium checks follow the existing pattern in `components/vision-board/panel-goal-card.tsx`: `availability.aiCoach && isPremiumFeatureAvailable(subscription, key)`.

**Tech Stack:** Expo SDK 58 · expo-router · React Native · TanStack Query · `@mentor/api-client` · `@mentor/core` · `expo/fetch` · `node:test`.

**Spec:** `.superpowers/parity/2026-11-29-mobile-parity/prompts.md` (Agent Q · Q2) and the ledger's "Q0 sahip kararları" line for Q2:
- vision-note and ghost-narration are visible only to Premium users. Free users get no lock and no Coin invite.
- Every Puhu chat gap is in scope.
- Room member remove is in scope; see owner decision D3.

## Owner decisions this plan needs before Task 1

| # | Decision | Recommendation | Why it is the owner's call |
|---|---|---|---|
| D1 | Streaming needs `httpRaw` to accept a fetch implementation. In `packages/api-client/src/http.ts`, `send` and `httpRaw` gain an optional `fetchImpl = fetch` parameter: 2 existing lines change and 2 parameters are added. Web and all other callers keep the default. | Yes, under KİLİT Q. Otherwise the stream code has to copy the auth header and 401-refresh logic into mobile. | Shared package. The rule only allows added lines, and this changes two existing ones. |
| D2 | Q2's new copy goes into a new namespace file pair, `src/i18n/puhu-tr.ts` / `puhu-en.ts`. Wiring it in needs one import line and one key line in each of `tr.ts` and `en.ts`. That is add-only, under KİLİT Q, the same way `notebooks`/`visionBoard` were added. | Yes. | The prompt says not to touch `tr.ts`/`en.ts`. A new namespace cannot be registered anywhere else. |
| D3 | Drop "masa üye çıkarma". The web has no screen for it: `removeStudyRoomMember` in `apps/web/src/lib/study-rooms.ts` has no caller, and `remove_member` copy is unused. | Drop. Add it to both platforms together if it is ever wanted. | It was in the owner's Q2 list. |

If D1 is declined, Task 5 ships regenerate and the stream parser on top of the blocking `sendCoachMessage`, and token-by-token display waits. If D2 is declined, the new strings go into `vision-tr.ts` under a `puhu*` key prefix.

## Global Constraints

- Branch `feature/APP-142-mobile-parity`, main checkout. No worktree, no push.
- Q's files only. Read-only: `lib/forum-api.ts` (`getForumCoachBridge`), `app/(app)/community-thread.tsx`, `components/community/**`. P adds the community-thread "Puhu'ya sor" entry button. Q writes the route contract into the ledger for P (Task 6).
- Shared files only with a KİLİT line (D1, D2), add-only otherwise, released when done.
- No new dependency. `expo/fetch` is part of `expo` ~58.0.24.
- Premium: show only to Premium users. Free users see nothing new: no `PremiumLockNudge`, no Coin offer, no paywall. Puhu calls stay off when `availability.aiCoach` is false.
- Copy:
  - Companion register for chat, errors and memory; Puhu register is not used here.
  - "yapay zekâ", never "AI".
  - Turkish text is copied verbatim from `apps/web/messages/tr.json` (`coach_chat.*`, `coach_chat.memory.*`, `conversations.*`, `vision_board.generating` / `coach_chip`, `analysis` `ai_label`).
- Real quota: AI calls cost money. Android verification uses at most 1 vision note, 1 ghost narration, 2 chat messages and 1 regenerate, all on test1, which must be Premium (ask the owner whether test1 or the premium web account is used on the phone). Log every call in the ledger.
- Gate per task:
  - `pnpm --filter @mentor/mobile typecheck`, `lint` and `test` green.
  - Android light, plus dark at 360 dp and font 1.3, for changed screens.
  - Touch targets ≥ 44 dp, `accessibilityLabel` on icon-only controls.
- Commit only after owner approval, `git commit -F msg -- <paths>`.

## Review Focus

1. **A stream frame split across two chunks**, or several frames in one chunk. The parser joins them; it never drops or doubles a delta. Test: `createSseParser` (Task 5).
2. **The stream ends without a `done` event, or sends an `error` event mid-reply.** The bubble shows `stream_error`, the draft is kept, and the user's message is not lost. Test: parser throws `CoachStreamError` (Task 5).
3. **Deleting the conversation that is open.** The chat resets to a new thread with no stale messages, and the history list refetches. Test: `afterConversationDelete` (Task 3).
4. **Ghost narration for a free user, with `aiCoach` off, or with the narration already cached.** No request is sent; the cached text still shows. Test: `ghostNarrationRequest` (Task 2).
5. **A community-origin conversation whose thread is gone** (`communitySource: null` with an `origin`). The source card shows "Bu tartışmaya artık erişilemiyor" and the plan task still uses the community endpoint. Test: `communityPlanTarget` (Task 6).

---

### Task 1: Puhu notu on the panel goal card (Premium only)

Web `dashboard/_components/vision-board-card.tsx`: when a goal exists, the user is entitled, and `vision.aiNote` is null, it calls `POST /v1/coach/vision-note` once. It shows "generating" and then the note under a "Puhu'dan" label. Mobile already shows a cached `aiNote` but never writes one.

**Files:**
- Modify: `src/lib/vision-board-view.ts` (helper)
- Modify: `src/lib/vision-board-api.ts` (`writeVisionNote`)
- Modify: `src/components/vision-board/panel-goal-card.tsx`
- Modify: `src/i18n/vision-tr.ts`, `vision-en.ts`: `noteWriting`, `noteLabel` (web `generating`, `coach_chip`)
- Test: `src/lib/vision-board-view.spec.ts`

**Interfaces:**
- Produces: `writeVisionNote(): Promise<VisionNoteDto>`, a POST to `/v1/coach/vision-note`.
- Produces: `visionNoteRequest(vision: { aiNote: string | null } | null, enabled: boolean, requested: boolean): boolean`. True only when `enabled && vision && vision.aiNote == null && !requested`.

- [ ] **Step 1: Failing tests:**
  - no vision → false
  - not enabled → false
  - `aiNote` present → false
  - already requested → false
  - enabled, goal, no note → true
- [ ] **Step 2:** Run `pnpm --filter @mentor/mobile test`. Expected: FAIL (`visionNoteRequest` not exported).
- [ ] **Step 3: Implement.**
  - A `useRef` guard plus `useMutation` call it once.
  - While pending, show `noteWriting` (caption, `accessibilityLiveRegion="polite"`).
  - On success, show the label and the note, and `setQueryData(["coaching","vision"])` with `aiNote` filled.
  - On error, stay silent and show the plain goal, as on web.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: green.
- [ ] **Step 5: Android check** on a Premium account with a goal and no note:
  - The note appears once. Ledger: 1 AI call.
  - A free account shows no new UI.

### Task 2: "Puhu'dan" ghost narration on Analiz (Premium only)

Web `analysis/_components/use-ghost-narration.ts`:
- For an entitled user whose latest attempt has no cached `ghost.aiNarration`, it calls `POST /v1/coach/ghost-narration {examId}` once per attempt.
- The text replaces the rule-based headline in the focus card and in the saved card.
- Mobile only reads the cached text in `analysis-focus-card.tsx:44`.

**Files:**
- Modify: `src/lib/coach-api.ts` (`fetchGhostNarration`)
- Create: `src/components/analysis/use-ghost-narration.ts` (hook + pure helper)
- Modify: `src/app/(app)/(tabs)/analysis.tsx` (call the hook once and pass the result down)
- Modify: `src/components/analysis/analysis-focus-card.tsx`, `analysis-saved-card.tsx`
- Test: `src/lib/coach-chat-state.spec.ts` (imports the helper)

**Interfaces:**
- Produces: `fetchGhostNarration(examId: string): Promise<GhostNarrationDto>`.
- Produces: `ghostNarrationRequest(input: { allowed: boolean; examId: string | null; latestId: string | null; cached: string | null; requestedId: string | null }): boolean`.
- Produces: `useGhostNarration(analysis: CoachingAnalysisDto | null, examId: string | null): { text: string | null; pending: boolean }`. There is no `locked` field: free users get nothing (owner decision).

- [ ] **Step 1: Failing tests:**
  - `allowed: false` → false
  - no `latestId` → false
  - `cached` set → false
  - `requestedId === latestId` → false
  - allowed, new attempt → true
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `allowed = availability.aiCoach && isPremiumFeatureAvailable(useSubscriptionView(), "ghost.narration")`.
  - Text is `cached ?? written-for-latest`.
  - The focus card bubble uses `narration.text ?? ghost.headline`. The saved card bubble uses it for the latest attempt.
  - While `pending`, the bubble keeps the headline. There is no spinner, so the screen never waits on the model.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: green.
- [ ] **Step 5: Android check:**
  - Premium account with a mock exam: the narration replaces the headline after one call. Ledger: 1 AI call.
  - Reload: the cached text shows and no second call is made (check the API log).

### Task 3: Delete a Puhu conversation

Web `coach-session-context.tsx:312` calls `DELETE /v1/coach/conversations/{id}` from the history list, with a confirm step.

**Files:**
- Modify: `src/lib/coach-api.ts` (`deleteCoachConversation`)
- Modify: `src/lib/coach-chat-state.ts` (helper)
- Modify: `src/components/coach/coach-chat-chrome.tsx` (`CoachHistorySheet` row gets a delete control)
- Modify: `src/app/(app)/(tabs)/coach.tsx`
- Modify: `src/i18n/puhu-tr.ts`, `puhu-en.ts` (D2): `deleteAria`, `deleteTitle`, `deleteMessage`, `deleteYes`, `deleteNo`
- Test: `src/lib/coach-chat-state.spec.ts`

**Interfaces:**
- Produces: `deleteCoachConversation(id: string): Promise<void>`.
- Produces: `afterConversationDelete(deletedId: string, openId: string | null): "reset" | "keep"`. Returns `"reset"` when the deleted conversation is the one on screen.

- [ ] **Step 1: Failing tests:** deleting the open conversation → `"reset"`; deleting another → `"keep"`; `openId` null → `"keep"`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The trash icon button is 44 dp, with `accessibilityLabel` = `deleteAria` with `{title}`.
  - The confirm uses RN `Alert.alert` with the web title, message and buttons; destructive style on "Sil".
  - On success, invalidate `["coach","conversations"]`. On `"reset"`, call `setChat(openCoachChat({}, null))` and remove `["coach","messages",id]`.
  - A delete in flight disables the row.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: green.
- [ ] **Step 5: Android check:**
  - Delete a non-open thread, then delete the open thread.
  - No AI call. Dev DB: test1 conversations deleted, logged.

### Task 4: Puhu memory: edit a fact and clear all

Web `coach-memory-dialog.tsx`:
- "Düzelt" opens a select of `MEMORY_OPTIONS[key]`, or a text input for keys without options. It saves with `PATCH /v1/coach/memories/{id} {value}`.
- "Tümünü temizle" asks to confirm, then calls `DELETE /v1/coach/memories`.

Mobile `coach-profile-memory-card.tsx` only has per-fact delete.

**Files:**
- Modify: `src/lib/coach-api.ts` (`updateCoachMemory`, `clearCoachMemories`)
- Modify: `src/lib/coach-chat-state.ts` (`MEMORY_OPTIONS`, `memoryEditValid`)
- Modify: `src/components/coach/coach-profile-memory-card.tsx`
- Modify: `src/i18n/puhu-tr.ts`, `puhu-en.ts`: `memoryEdit`, `memorySave`, `memoryClearAll`, `memoryClearConfirm`, `memoryError` (web `coach_chat.memory.*`)
- Test: `src/lib/coach-chat-state.spec.ts`

**Interfaces:**
- Produces:
  - `updateCoachMemory(id, { value }): Promise<CoachMemoryFactDto>`
  - `clearCoachMemories(): Promise<void>`
- Produces: `MEMORY_OPTIONS: Partial<Record<string, readonly string[]>>`. Same values as web:
  - `STUDY_TIME`: MORNING, AFTERNOON, EVENING, LATE_NIGHT
  - `RESPONSE_PREFERENCE`: SHORT, BALANCED, DETAILED
  - `CHALLENGE_CATEGORY`: FOCUS, PROCRASTINATION, ANXIETY, CONSISTENCY, PLANNING
- Produces: `memoryEditValid(key: string, value: string): boolean`.
  - Keys with options: the value must be one of them.
  - Other keys: trimmed length 1–80 (`coachMemoryFactPatchSchema`).

- [ ] **Step 1: Failing tests:**
  - `STUDY_TIME` + `EVENING` → true
  - `STUDY_TIME` + `NOON` → false
  - `PRIORITY_SUBJECT` + `"Matematik"` → true
  - `PRIORITY_SUBJECT` + `" "` → false
  - `PRIORITY_SUBJECT` + 81 characters → false
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Edit row: option `Chip`s, or a `TextField` with `maxLength={80}`.
  - Save is disabled unless `memoryEditValid`.
  - "Tümünü temizle" uses `Alert.alert` (confirm `memoryClearConfirm`).
  - Both mutations invalidate `["coach","memories"]` and reuse the card's existing error line.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: green.
- [ ] **Step 5: Android check:**
  - Edit one fact, then clear all, on test1 (needs at least 2 facts; seed through the app's calibration or log an SQL seed).
  - No AI call.

### Task 5: Streamed replies and "Yanıtı yeniden üret" (D1)

Web `lib/coach.ts:121-208`: SSE over POST to `/v1/coach/chat/stream` and `/v1/coach/conversations/{id}/regenerate/stream`. Events are `{delta}`, `{done: CoachChatReplyDto}` and `{error:{code}}`. A missing `done` is an error.

**Files:**
- KİLİT Q: `packages/api-client/src/http.ts` (D1: `fetchImpl` parameter on `send` / `httpRaw`)
- Create: `src/lib/coach-stream.ts` (parser + two stream calls, `expo/fetch`)
- Modify: `src/app/(app)/(tabs)/coach.tsx` (`handleSend` streams; live bubble; regenerate)
- Modify: `src/components/coach/coach-message-bubble.tsx` (`onRegenerate?` on the last coach message: icon button, 44 dp, label `regenerate`)
- Modify: `src/i18n/puhu-tr.ts`, `puhu-en.ts`: `regenerate`, `streamError`, `typing` (web `coach_chat.regenerate`, `chat.stream_error`, `coach_chat.typing`)
- Test: `src/lib/coach-stream.spec.ts` (new; add the glob `src/lib/*.spec.ts`, which already covers it)

**Interfaces:**
- Produces: `class CoachStreamError extends Error { code: string }`.
- Produces: `createSseParser(onDelta: (d: string) => void): { push(chunk: string): void; finish(): CoachChatReplyDto }`.
  - `push` splits on `"\n\n"`, keeps the partial tail, and joins the `data:` lines of a frame.
  - `{delta}` → `onDelta`.
  - `{done}` is stored.
  - `{error}` throws `CoachStreamError(code)`.
  - `finish` throws `CoachStreamError("AI_PROVIDER_ERROR")` if there was no `done`.
- Produces: `streamCoachMessage(input: Parameters<typeof sendCoachMessage>[0], onDelta): Promise<CoachChatReplyDto>`. The input is the same object `sendCoachMessage` takes, which Task 6 extends with `contextCommunityThreadId`.
  - Uses `httpRaw(url, init, expoFetch)`.
  - `!res.ok` → `throwApiClientError(res)`.
  - No `res.body` → falls back to `sendCoachMessage`.
- Produces: `streamRegenerate(conversationId: string, onDelta): Promise<CoachChatReplyDto>`.

- [ ] **Step 1: Failing parser tests:**
  - One chunk with two frames → two deltas, in order.
  - A frame split across 3 chunks → one delta, identical text.
  - `done` then end → `finish()` returns the reply.
  - No `done` → `finish()` throws `CoachStreamError` with code `AI_PROVIDER_ERROR`.
  - An `error` frame → `push` throws with that code.
  - A multi-line `data:` frame is joined.
- [ ] **Step 2:** Run the tests. Expected: FAIL (module missing).
- [ ] **Step 3: Implement the parser.** Run the tests. Expected: PASS.
- [ ] **Step 4: D1 change.** Write the KİLİT line in the ledger. Then in `http.ts`:
  - `function send(url, init, token, fetchImpl: typeof fetch = fetch)` and `return fetchImpl(...)`.
  - `httpRaw(url, init?, fetchImpl: typeof fetch = fetch)` passes it on both sends.
  - Run `pnpm --filter @mentor/api-client typecheck` and `pnpm --filter @mentor/web typecheck`. Expected: green.
  - Release the lock.
- [ ] **Step 5: Wire the chat.**
  - `handleSend` keeps the user's text in a pending user bubble and appends deltas to a pending Puhu bubble (`typing` label until the first delta).
  - On done, it does what it does today (`setChat`, follow-ups, `refreshCoach`).
  - On `CoachStreamError`, it shows `streamError`, keeps the draft and drops the pending bubbles.
  - Regenerate shows only on the newest coach message when not sending. It streams into that message's place, then `refreshCoach`.
  - It uses the same `sending` lock, so a double tap never sends twice.
- [ ] **Step 6:** Run the tests and typecheck, mobile and web. Expected: green.
- [ ] **Step 7: Android check.** One message streams visibly (screen recording or 2 screenshots ~1 s apart); one regenerate. Ledger: 2 AI calls.

### Task 6: Community-source conversations

Web:
- `/coach?contextCommunityThreadId=` loads `getForumCoachBridge(threadId)` and shows a "Topluluktan" source card with the thread title and "Tartışmaya dön".
- The first message sends `contextCommunityThreadId`.
- Existing threads read `communitySource` from the messages response (null with an `origin` → "Bu tartışmaya artık erişilemiyor").
- A suggested task in such a conversation is created with `POST /v1/coach/conversations/{id}/plan-tasks`.

**Files:**
- Modify: `src/lib/coach-chat-state.ts` (`openCoachChat` accepts `contextCommunityThreadId`; helper)
- Modify: `src/lib/coach-api.ts` (`createCommunityCoachPlanTask`; `sendCoachMessage` passes `contextCommunityThreadId`)
- Create: `src/components/coach/coach-community-source.tsx` (source card)
- Modify: `src/app/(app)/(tabs)/coach.tsx` (route param, bridge query, card above the transcript)
- Modify: `src/components/coach/coach-message-bubble.tsx` (`communityConversationId?` prop → community endpoint)
- Modify: `src/i18n/puhu-tr.ts`, `puhu-en.ts`: `communitySource`, `returnToDiscussion`, `sourceUnavailable`
- Test: `src/lib/coach-chat-state.spec.ts`

**Interfaces:**
- Consumes: `getForumCoachBridge(threadId)` from `lib/forum-api.ts` (read-only). `CoachConversationMessagesDto.origin` / `.communitySource`.
- Produces: `createCommunityCoachPlanTask(conversationId: string, input: { title: string; subject?: string | null }): Promise<PlanTaskDto>`.
- Produces: `communityPlanTarget(messages: Pick<CoachConversationMessagesDto, "origin"> | undefined, conversationId: string | null): string | null`. Returns the conversation id when the origin is a community thread, otherwise `null`.
- Produces route contract for P: `router.push({ pathname: "/(app)/(tabs)/coach", params: { contextCommunityThreadId: threadId } })`.

- [ ] **Step 1: Failing tests:**
  - `openCoachChat({ contextCommunityThreadId: "t1" })` → `conversationId: null` and `context.contextCommunityThreadId === "t1"`.
  - `communityPlanTarget({ origin: { type: "COMMUNITY_THREAD", … } }, "c1")` → `"c1"`.
  - No origin → `null`.
  - Null conversation → `null`.
  - The exact `origin` shape is read from `CoachConversationOriginDto` in `packages/types/src/ai.ts`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The source card shows the zone title, thread title (fallback: tag name) and a 44 dp "Tartışmaya dön" link to `/(app)/community-thread` with `kind` = `"question"` for QA, otherwise `"thread"`.
  - A failed bridge read hides the card and drops the context, as on web.
- [ ] **Step 4:** Run the tests, typecheck and lint. Expected: green.
- [ ] **Step 5: Android check.**
  - Deep link `exp://127.0.0.1:8081/--/coach?contextCommunityThreadId=f9c7db5f-b8e7-4f7b-ae2e-51b31ba156eb` (the thread from Q1) → the source card shows.
  - One message, counted in Task 5's budget if done together.
  - Add the suggested task → the plan shows it.
  - Ledger: route contract line for P, "P: community-thread'e 'Puhu'ya sor' girişi bu rotayla eklenebilir".

### Task 7 (dropped by D3): room member remove

There is no task unless the owner rejects D3. If rejected, the task is:
- `removeStudyRoomMember` in a new `src/lib/study-room-api.ts`.
- An owner-only "Masadan çıkar" on member seats in `study-room.tsx`, with an `Alert` confirm.
- Test `roomMemberRemovable(role, memberRole, isSelf)`.

---

## After the tasks

- Ledger: add "## Q · Q2 Puhu ekleri ✅" with files, evidence, gate, AI call count, dev DB writes, locks taken and released, and open items (legacy saved summary `GET/DELETE /v1/coach/memory` stays out: web shows it only for old accounts).
- Write the owner a short summary in Turkish and ask for commit approval.
