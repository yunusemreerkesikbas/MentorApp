# Coach Chat History and "Puhu'nun ayarları" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the "Sohbetlerin" sheet with a dated chat list and move Puhu's settings into their own window, in the mobile app and on the web.

**Architecture:** Date grouping and the "undo a failed choice" rule live once in `packages/core`. The app reads the list through one infinite query shared by the chat screen and the sheet. The web keeps its session context, which learns to load older chats. Both settings windows save each choice at once and roll back on failure.

**Tech Stack:** TypeScript, Expo SDK 58 / React Native, TanStack Query v5, Next.js 16, React 19, next-intl, Playwright, `node --test`, Vitest. No new dependency, no API change.

**Spec:** [`../specs/2027-01-02-coach-chat-history-redesign-design.md`](../specs/2027-01-02-coach-chat-history-redesign-design.md) · Canvas: https://claude.ai/artifact/2kpqaGMQWp48vMKRwiU9cC

## Global Constraints

- **Commit nothing.** The owner commits. Stay on `fix/app-review-readiness`, no worktree. Do not touch `marketing/social/*` or `docs/plans/2027-01-01-tek-cumle-series-*`. Another session works in this folder on `apps/api/src/modules/ai` and `docs/features/ai.md`: leave the API alone, and in that document add only your own lines.
- Companion voice: *sen*, no "!", no em dash in copy, no "lütfen", no "AI" in Turkish. Write the apostrophe as `’`, as the string files do.
- Colours from tokens only, light and dark. Touch targets of at least 44 px. Reduced motion follows the shared sheet components.
- Turkish and English keys stay in step. The app has no plural rules: use the `_one` key pattern (`t(n === 1 ? "x_one" : "x", { count: n })`).
- No component over about 300 lines (`docs/standards/frontend.md`).
- Page size 20, on both sides. Group days follow Europe/Istanbul.
- `calibrationStatus` is never sent by the settings window.

Paths below: `WEB` = `apps/web/src/app/[locale]/(app)/coach/_components`, `APP` = `apps/mobile/src`.

## Review Focus

1. The profile request fails → the chat still opens, and opening the settings sheet (which asks again) does not throw the chat behind it back to the skeleton (Task 2, emulator step in Task 7).
2. A chat started on another device shifts every page by one → no duplicate rows, and "Daha eskileri göster" still brings older chats instead of doing nothing (Task 2, Task 4, Task 5).
3. Two quick taps on a setting, the first save fails → the second choice stays (Task 1, Task 3, Task 6).
4. Escape in the "Sohbet silinsin mi?" question → only the question closes, the sheet stays (Task 5).
5. A tablet in landscape gets the desktop rail but cannot hover → ⋯ is visible there (Task 5).

## Strings

New or changed. "App" keys are in `APP/i18n/{tr,en}.ts` under `coach`, or `puhu:` in `APP/i18n/puhu-{tr,en}.ts`. "Web" keys are in `apps/web/messages/{tr,en}.json`; `c.` = `coach.conversations`, `m.` = `coach_chat.memory`.

| App | Web | Turkish | English |
|---|---|---|---|
| `settings_title` | `m.settings_title` | Puhu’nun ayarları | Puhu’s settings |
| `threads_today` | `c.group_today` | Bugün | Today |
| `threads_yesterday` | `c.group_yesterday` | Dün | Yesterday |
| `threads_week` | `c.group_week` | Son 7 gün | Last 7 days |
| `threads_messages`, `_one` | `c.messages` (ICU plural) | {count} mesaj | {count} messages · {count} message |
| `threads_open` | `c.open_now` | Şu an açık | Open now |
| `threads_community` | `c.from_community` | Topluluktan | From the community |
| `threads_older` | `c.older` | Daha eskileri göster | Show older chats |
| `threads_error` | `c.load_error` (exists) | Sohbetlerin şimdi yüklenemedi. | Your chats could not be loaded right now. |
| `threads_older_error` | `c.older_error` | Daha eski sohbetler yüklenemedi. | Older chats could not be loaded. |
| `threads_empty` (changed) | `c.empty_title` | Henüz sohbetin yok | No chats yet |
| `threads_empty_body` | `c.empty_body` | İlk mesajını yazınca burada görürsün. | Write your first message and you will see it here. |
| `puhu:menuAria` | `c.menu_aria` (exists) | "{title}" sohbet seçenekleri | Options for chat "{title}" |
| `puhu:menuDelete` | `c.delete` | Sohbeti sil | Delete chat |
| `puhu:deleteFailed` | `c.delete_failed` | Sohbet silinemedi. Biraz sonra bir daha deneyelim. | The chat could not be deleted. Let’s try again in a moment. |
| `memory_question` | `m.remembering` (changed) | Tercihlerini hatırlayayım mı? | May I remember your preferences? |
| `memory_on` | `m.on` (changed) | Yalnız çalışma tercihlerini saklarım. Mesajların hafızama kopyalanmaz. | I only keep your study preferences. Your messages are not copied into my memory. |
| `memory_off` | `m.off` (changed) | Yeni bir şey öğrenmem, kayıtlı olanları da cevaplarımda kullanmam. | I do not learn anything new, and I do not use what is saved in my answers. |
| `memories_title` (changed) | `m.title` (exists) | Puhu’nun bildikleri | What Puhu knows |
| `memories_empty` (changed) | `m.empty` (exists) | Puhu henüz bir çalışma tercihi kaydetmedi. | Puhu has not saved a study preference yet. |
| `memory_key_STUDY_TIME` (changed) | `m.keys.STUDY_TIME` (changed) | Çalışma zamanı | Study time |
| `puhu:memoryForget` | `m.forget` (exists) | Unut | Forget |
| `puhu:memoryClearTitle` | `m.clear_title` | Bildiklerimin hepsi silinsin mi? | Delete everything I know? |
| `puhu:memoryClearText` | `m.clear_text` | Kayıtlı tüm çalışma tercihlerin silinir. Sohbetlerin durur. | All your saved study preferences are deleted. Your chats stay. |
| `settings_error` | `m.settings_error` | Puhu’nun ayarları şimdi yüklenemedi. | Puhu’s settings could not be loaded right now. |
| `memories_error` | `m.facts_error` | Puhu’nun bildikleri şimdi yüklenemedi. | What Puhu knows could not be loaded right now. |

The last two are this plan's own wording; the spec asks for "a calm sentence" there.

**Which error is said:** a failed choice or fact edit → the existing calibration sentence "Tercihlerin şimdi kaydolmadı. Biraz sonra bir daha deneyelim." (`calibration_error`, `coach_chat.calibration.error`). A failed "Unut" or "Tümünü temizle" → the existing "Puhu’nun hafızası şu anda güncellenemedi." (`puhu:memoryError`, `m.error`). Both as a toast.

**The grey line**, in this order, joined with ` · `: `when`, or "Şu an açık" for the open chat; "Topluluktan" when `origin?.type === "COMMUNITY_THREAD"` and the chat is not the open one; the message count.

---

### Task 1: Shared grouping and undo rule

**Files:**
- Create: `packages/core/src/chat-history.ts`, `packages/core/src/coach-settings.ts`
- Modify: `packages/core/src/index.ts` (export both)
- Test: `packages/core/src/chat-history.spec.ts` (imports from `../dist/index.js`, like `plan-access.spec.ts`)

**Interfaces — Produces:**

```ts
export type ChatHistoryGroup<T> = {
  id: "today" | "yesterday" | "week" | "month";
  /** Unique in the list: the id, or "2026-12" for a month. */
  key: string;
  /** "Ekim" / "Aralık 2026"; null for the three fixed groups, whose names are the app's strings. */
  label: string | null;
  /** `when` is the sheet's text ("30 Ara Çar"), `shortWhen` the rail's ("30 Ara"). */
  rows: { chat: T; when: string; shortWhen: string }[];
};
export function groupChatsByDay<T extends { lastMessageAt: string }>(
  chats: readonly T[], now: Date, locale: string): ChatHistoryGroup<T>[];

/** Puts a failed patch back, but only the fields that still show the failed value. */
export function revertFailedChoice<T extends object>(current: T, patch: Partial<T>, before: T): T;
```

- [ ] **Step 1: Write the failing spec.** `NOW = new Date("2027-01-02T11:00:00Z")` (14:00 in Istanbul). Each row is one chat, locale `tr`:

| `lastMessageAt` | group `id` / `key` / `label` | `when` / `shortWhen` |
|---|---|---|
| `2027-01-02T10:42:00Z` | today | 13:42 / 13:42 |
| `2027-01-01T21:05:00Z` | today (00:05 in Istanbul) | 00:05 |
| `2027-01-01T20:59:00Z` | yesterday | 23:59 |
| `2026-12-31T20:59:00Z` | week (2 days ago) | 31 Ara Per / 31 Ara |
| `2026-12-27T12:00:00Z` | week (day 6) | 27 Ara Paz / 27 Ara |
| `2026-12-26T12:00:00Z` | month / `2026-12` / Aralık 2026 (day 7) | 26 Ara / 26 Ara |
| `2027-01-02T21:30:00Z` | today (phone clock behind the server) | 00:30 |

  Further cases: `NOW = 2026-11-20T09:00:00Z` with a chat of `2026-10-05T12:00:00Z` → label `Ekim`; the same table's day 6 and day 7 rows in `en` → `Sun 27 Dec`, `December 2026`; two chats of one month share one group and keep their order; `[]` → `[]`.

  `revertFailedChoice`: `before {a:1,b:1}`, patch `{a:2}`, current `{a:2,b:5}` → `{a:1,b:5}`; current `{a:3,b:1}` → unchanged `{a:3,b:1}`.

- [ ] **Step 2:** `pnpm --filter @mentor/core build && pnpm --filter @mentor/core test` → FAIL, `groupChatsByDay` is not exported.
- [ ] **Step 3: Implement.** Compare `todayInIstanbul(new Date(lastMessageAt))` with today, `shiftDate(today, -1)` and `shiftDate(today, -6)`; a day at or after today is "today". Time: `Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })`. Dates: `tr-TR` or `en-GB`, `timeZone: "Europe/Istanbul"`.
- [ ] **Step 4:** Same command → PASS. `pnpm --filter @mentor/core typecheck && pnpm --filter @mentor/core lint` → clean.

---

### Task 2: App, chat list data and the history sheet

**Files:**
- Create: `APP/components/coach/coach-history-sheet.tsx`
- Modify: `APP/lib/coach-api.ts:32-39`, `:127-133`, `:144-154`, `APP/lib/coach-chat-state.ts:1-16`, `APP/lib/coach-message-history.ts`, `APP/app/(app)/(tabs)/coach.tsx`, `APP/components/coach/coach-chat-chrome.tsx:60-113` (remove `CoachHistorySheet`), `APP/i18n/{tr,en,puhu-tr,puhu-en}.ts`
- Test: `APP/lib/coach-chat-state.spec.ts`

**Interfaces — Consumes:** `groupChatsByDay` (Task 1). **Produces:**

```ts
// coach-chat-state.ts: the two message helpers become generic and are renamed; update their callers and spec
nextCoachPage(page: { page: number; pageSize: number; total: number }): number | undefined
mergeCoachPages<T extends { id: string }>(pages: readonly { items: T[] }[]): T[]
// coach-api.ts
listCoachConversations(page?: number, pageSize?: number): Promise<Paginated<CoachConversationDto>>  // 1, 20
fetchCoachProfile(): Promise<CoachProfileDto>        // throws now
listCoachMemories(): Promise<CoachMemoryFactDto[]>   // throws now
// coach-message-history.ts
coachConversationList()   // infiniteQueryOptions, key ["coach", "conversations"], 20 per page
// coach-history-sheet.tsx
CoachHistorySheet(props: { selectedId: string | null; onSelect(id: string | null): void;
  onDeleted(id: string): void; onClose(): void })
```

The sheet owns `settingsOpen` and renders the settings sheet, the action sheet and the confirm dialog inside itself: on iOS a modal opened from another one must be its child.

- [ ] **Step 1: Failing test** in `coach-chat-state.spec.ts`: "a chat that slid onto the next page is listed once" → pages `[c3, c2]` and `[c2, c1]` give `["c3","c2","c1"]` through `mergeCoachPages`; `nextCoachPage({ page: 1, pageSize: 20, total: 21 })` is 2 and with `total: 20` is `undefined`. Rename the old helper names in the existing tests.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → FAIL on the missing exports.
- [ ] **Step 3: Data layer.** As in Produces. In `coach.tsx`:
  - `conversationsQuery = useInfiniteQuery(coachConversationList())`; the newest chat is `data?.pages[0]?.items[0]?.id`.
  - `isInitialLoading` uses `!profileQuery.isFetched` instead of `profileQuery.isPending`. After a failure, `isPending` turns true again when the settings sheet refetches; `isFetched` does not (Review Focus 1).
  - The sheet no longer gets the list as a prop; it reads the same query.
- [ ] **Step 4: The sheet**, on `DraggableSheet` (`visible scrollable`, `closeLabel` = `common.close`), from top to bottom:
  - `header`: a wrapping row. Title `threads_title` as a header; the pill with `art.puhuDefault` and `settings_title`, at least 44 high, opens the settings.
  - Body, first match wins: no data and fetching → five row-shaped `Skeleton`s; no data → `SheetError` with `threads_error` and `refetch`; no rows → Puhu, `threads_empty`, `threads_empty_body`; else the groups.
  - Row: a `Pressable` (`accessibilityRole="button"`, label `"{title}, {grey line}"`, `accessibilityState.selected` for the open chat) with the title on one line and the grey line under it, and a 44 dp `MenuDotsIcon` button (`menuAria`). The open chat sits on `playSelected` with `playSelectedInk`. A tap calls `onSelect(id)` and `onClose()`.
  - After the groups, while `hasNextPage`: `threads_older_error` when `isFetchNextPageError`, then the `threads_older` button → `fetchNextPage()`, disabled and busy while `isFetchingNextPage`.
  - `footer`: `LedgeButton` with `new_chat_cta` → `onSelect(null)`, `onClose()`; bottom padding `insets.bottom + 12`.
- [ ] **Step 5: Delete.** ⋯ → `ActionSheet` titled with the chat's title, one `danger` action `menuDelete` → the existing `ConfirmDialog` copy → `useMutation(deleteCoachConversation)`. While it runs the row is at 0.4 opacity, busy and not pressable. `onSuccess`: `onDeleted(id)`, drop the row from the cached pages with `setQueryData`, then invalidate the key (otherwise the row comes back to full colour until the refetch lands). `onError`: toast `ApiClientError` → `err.body.message`, else `deleteFailed`.
- [ ] **Step 6:** `pnpm --filter @mentor/mobile test && pnpm --filter @mentor/mobile typecheck && pnpm --filter @mentor/mobile lint` → PASS. Until Task 3 the pill opens the old `CoachProfileMemoryCard` in a `FormSheet`, so no setting becomes unreachable between tasks.

---

### Task 3: App, Puhu'nun ayarları

**Files:**
- Create: `APP/components/coach/coach-settings-sheet.tsx`, `APP/components/coach/coach-memory-facts.tsx`
- Rename and cut: `APP/components/coach/coach-profile-memory-card.tsx` → `coach-welcome-calibration.tsx`, keeping only the `calibrationOnly` branch as `CoachWelcomeCalibration({ children })`
- Modify: `coach-chat-chrome.tsx` (`CoachWelcome` uses the new name), `coach-history-sheet.tsx`, `APP/i18n/*`

**Interfaces — Consumes:** `revertFailedChoice` (Task 1), `settingsOpen` in `CoachHistorySheet` (Task 2), `MEMORY_OPTIONS`, `memoryEditValid`. **Produces:** `CoachSettingsSheet({ onClose })`, `CoachMemoryFacts()`.

- [ ] **Step 1: The sheet.** `FormSheet` titled `settings_title`: `CompanionBubble` with `calibration_title`; the two questions, each a label and a `SlidingTabs compact` (`calibration_support` with `_emotional/_balanced/_action`; `calibration_directness` with `directness_GENTLE/BALANCED/DIRECT`); `memory_question` with a React Native `Switch` coloured like `notification-channels-card.tsx:185` and `memory_on` / `memory_off` under it; `<CoachMemoryFacts />`.
  - `null` support or directness shows as `BALANCED`. The switch is on only for `GRANTED`; it sends `GRANTED` or `DECLINED`.
  - When `useWindowDimensions().fontScale > 1.1`, draw the options as wrapping `Chip`s instead of `SlidingTabs`: "Önce sakinleştir" does not fit a third of 360 dp at larger text.
  - Profile loading → shapes; profile failed → `SheetError` with `settings_error`, no segments and no switch.
- [ ] **Step 2: Saving.** `useMutation({ mutationKey: ["coach", "profile", "save"], scope: { id: "coach-profile" }, mutationFn: updateCoachProfilePreferences })`; the scope sends quick taps one after another.
  - `onMutate`: cancel the profile query, keep `before`, write the patch into the cache.
  - `onError`: write `revertFailedChoice(current, patch, before)`, toast.
  - `onSettled`: invalidate the profile only when this is the last running save (`isMutating({ mutationKey }) === 1`), so an early answer cannot overwrite a later tap.
- [ ] **Step 3: Facts.** Key `["coach", "memories"]`. Header `memories_title` with "Tümünü temizle" (`puhu:memoryClearAll`) only when there are facts → `ConfirmDialog` (`memoryClearTitle`, `memoryClearText`, `memoryClearConfirm`, `deleteNo`). Row: name left, value right, `accessibilityState.expanded`; one open at a time.
  - Open, options: `Chip`s, a tap saves at once and shows at once; on failure it goes back. Open, free text: `TextField maxLength={80}` and "Kaydet", enabled by `memoryEditValid` and a changed value. Both: "Unut", no question asked.
  - Keep the existing fallback to the raw text for an unknown key or value. Failed load → `SheetError` with `memories_error`, in this section only.
- [ ] **Step 4: Swap and remove.** The pill opens `CoachSettingsSheet`. Remove the temporary `FormSheet` from Task 2 and the strings with no reader left: `prefs_*`, `support_label`, `support_*`, `directness_label`, `memory_consent_*`, `memory_delete_cta`, `puhu:deleteAria`, `puhu:memoryEdit`. Check each with a search in `APP` first: only the `coach` namespace loses them. `prefs_title` in notifications and `support_*` in settings are other strings with the same names and stay.
- [ ] **Step 5:** `pnpm --filter @mentor/mobile test && pnpm --filter @mentor/mobile typecheck && pnpm --filter @mentor/mobile lint` → PASS (the i18n spec checks that both languages have the same keys).

---

### Task 4: Web, older chats in the session

**Files:**
- Create: `WEB/coach-conversation-pages.ts`; Test: `WEB/coach-conversation-pages.spec.ts` (Vitest)
- Modify: `WEB/coach-session-context.tsx` (`:31-60` type, `:137-176` refresh and first load, `:310-319` delete, `:321` value)

**Interfaces — Produces:**

```ts
// coach-conversation-pages.ts
/** Page 1 on top of what is loaded. A row newer than page 1's last row but missing from it was deleted elsewhere. */
mergeLatestChats(current: CoachConversationDto[], latest: CoachConversationDto[], total: number): CoachConversationDto[]
/** The next page that holds something new, by the number of loaded rows. */
loadOlderChats(current: CoachConversationDto[], total: number,
  fetchPage: (page: number) => Promise<{ items: CoachConversationDto[]; total: number }>,
  pageSize?: number): Promise<{ items: CoachConversationDto[]; total: number }>   // items = only the new ones
// session context, added
hasOlderConversations: boolean; loadingOlderConversations: boolean;
olderConversationsFailed: boolean; loadOlderConversations(): Promise<void>;
```

- [ ] **Step 1: Failing spec**, page size 2, rows named by age (`c1` newest):
  - `mergeLatestChats([c2,c3,c4], [c1,c2], 4)` → `c1,c2,c3,c4`.
  - `mergeLatestChats([c1,c2,c3,c4], [c1,c3], 3)` → `c1,c3,c4` (`c2` was deleted elsewhere).
  - `mergeLatestChats([c1,c2], [c1], 1)` → `c1`.
  - `loadOlderChats([c1,c2], 4, …)` asks for page 2 and returns `c3,c4`.
  - After a delete, `loadOlderChats([c2], 3, …)` asks for page 1 (`c2,c3`) and returns `c3`: nothing is skipped.
  - Shifted pages: loaded `[c1,c2,c3]`, total 5, page 2 answers `[c2,c3]`, page 3 answers `[c4]` → returns `c4` after asking for pages 2 and 3.
- [ ] **Step 2:** `pnpm --filter @mentor/web exec vitest run coach-conversation-pages` → FAIL, module not found.
- [ ] **Step 3: Implement.** `loadOlderChats` starts at `Math.floor(current.length / pageSize) + 1` and moves to the next page while an answer holds no new id and `page * pageSize < total`.
- [ ] **Step 4: Context.**
  - A `conversationTotal` state; `hasOlderConversations = conversations.length < conversationTotal`.
  - `refreshConversations` turns the status to "loading" or "error" only when it is not already "ready": a refresh behind visible rows, or one that fails, leaves them alone.
  - `deleteConversation`: filter the row, lower the total by one, start a new chat if it was open, then `void refreshConversations()`, which also voids an older refresh that could bring the row back.
  - Keep `CoachSessionPortal` until Task 5.
- [ ] **Step 5:** The Vitest command → PASS. `pnpm --filter @mentor/web typecheck && pnpm --filter @mentor/web lint` → clean.

---

### Task 5: Web, the list, the rail and the bottom sheet

**Files:**
- Create: `WEB/coach-history-sheet.tsx`, `WEB/coach-conversation-row.tsx`
- Modify: `WEB/coach-conversation-list.tsx`, `WEB/coach-history-panel.tsx` (rail only from here), `WEB/coach-chat-shell.tsx`, `WEB/coach-session-context.tsx` (drop `CoachSessionPortal`), `apps/web/src/components/coach-overlay.tsx:70-74`, `apps/web/messages/{tr,en}.json`
- Delete: `WEB/coach-history-drawer.tsx`
- Test: `apps/web/e2e/coach.spec.ts`

**Interfaces — Consumes:** Task 1 and Task 4. **Produces:**

```tsx
CoachConversationList({ layout: "sheet" | "rail", onSelectConversation?: () => void })
CoachConversationRow({ chat, when, active, layout, pending, onSelect, onDelete })
CoachHistoryPanel({ onCollapse, onNewChat, onOpenSettings })                    // rail
CoachHistorySheet({ onClose, onNewChat, onOpenSettings })                       // below 1024 px
```

The shell owns `historyOpen` and a new `settingsOpen`, and its one `handleNewChat` serves every button (`handleRailNewChat` goes). Both overlays render as children of the shell's root element, inside `AnimatePresence`: the rail has a backdrop filter and the sheet a transform, and either would trap a fixed child.

- [ ] **Step 1: Extend `mockCoachApi`** with `conversationPages?: Record<number, CoachConversationDto[]>`, `conversationTotal?`, `olderConversationFailures?`, `deleteFailures?`, and answer `GET /conversations?page=N&pageSize=20` for every N and `DELETE /conversations/:id`. In `openHistory`, `coach-history-drawer` becomes `coach-history-sheet`.
- [ ] **Step 2: Failing tests**, in both Playwright projects (375 and 1280 px), times fixed with `page.clock.setFixedTime("2027-01-02T11:00:00Z")`:
  - `geçmiş, sohbetleri güne göre gruplar`: headings `Bugün`, `Dün`, `Son 7 gün`, `Aralık 2026` in order. On the phone the rows read `13:42 · 6 mesaj`, `30 Ara Çar · 8 mesaj`, `18 Ara · Topluluktan · 6 mesaj`, and the open chat `Şu an açık · 4 mesaj` with `aria-current="true"`. In the rail they show `13:42`, `30 Ara`, `18 Ara`.
  - `daha eski sohbetler yüklenemezse satırlar kalır, sonra gelir`: page 2 fails once → "Daha eski sohbetler yüklenemedi." with the first rows still visible; the same button again → the older row shows and the button is gone.
  - `sayfalar kaydığında daha eski sohbet yine gelir`: page 2 repeats page 1, page 3 holds the new row, total 41 → one click shows it, and no title is listed twice.
  - `silinemeyen sohbet listede kalır`: ⋯ → "Sohbeti sil" → confirm, the API answers 503 with a message → the toast shows it, the row stays.
  - `silme sorusunda Escape yalnız soruyu kapatır` (phone): the question closes, `coach-history-sheet` stays.
  - `boş geçmiş`: "Henüz sohbetin yok", and "Yeni sohbet" can be clicked (on the phone this also proves the sheet covers the bottom tabs).
  - `yatay tablette sohbet seçenekleri görünür`: a context with `hasTouch`, `isMobile`, 1180×820 → ⋯ has opacity 1.
- [ ] **Step 3:** `pnpm --filter @mentor/core build && pnpm --filter @mentor/web build && pnpm --filter @mentor/web test:e2e e2e/coach.spec.ts` → the new tests FAIL, the old ones that do not open the phone history still pass.
- [ ] **Step 4: List and row.** No rows while idle or loading → five row shapes (`SkeletonGroup`, `c.loading`). Error → as today. Groups: `<h3>` and `<ul>`. The row stays a `Link` to `/coach/chat?c=`.
  - `sheet`: two lines, ⋯ always visible, at least 44 px. `rail`: one line with `shortWhen` on the right; ⋯ takes its place on `group-hover`, `group-focus-within`, while its menu is open, and always under `[@media(hover:none)]`.
  - Menu: `PopoverMenu` with one `PopoverMenuItem danger` (`c.delete`). The confirm copy stays. `remove()` gets a `catch`: `toast.error({ title: ApiClientError ? err.body.message : t("delete_failed") })`. A pending row fades, is `aria-busy` and cannot be opened.
  - Older: error line, then the button, only while `hasOlderConversations`.
- [ ] **Step 5: Rail and sheet.**
  - Rail: title and collapse, "Yeni sohbet" as the primary `Button` (`coach-history-new-chat`), the list, then the pinned "Puhu’nun ayarları" row with Puhu's face. The collapsed strip does not change.
  - Sheet: `CoachOverlay variant="drawer" layer="detail"`, content wrapper `data-testid="coach-history-sheet"`. Title and settings pill in a wrapping row, the list, pinned "Yeni sohbet". First in the sheet, a close button that is `sr-only focus-visible:not-sr-only` and takes focus on mount. Choosing a chat or "Yeni sohbet" closes it.
  - Until Task 6, "Puhu’nun ayarları" opens the current memory dialog (make it controlled: `open`, `onClose`).
- [ ] **Step 6: Escape.** In `CoachOverlay`'s `onKey`, return early while `document.querySelector("[data-mentor-dialog-panel]")` exists. The overlay's listener was added before the dialog's, so today one Escape closes both. This fixes the same thing on the coach's own screens.
- [ ] **Step 7:** Remove `c.title`, `c.delete_aria` and `coach.landing.history_empty` after a search shows no reader. Run the Step 3 command → all PASS. Typecheck and lint → clean.

---

### Task 6: Web, Puhu'nun ayarları

**Files:**
- Create: `WEB/coach-settings-window.tsx`, `WEB/coach-settings-facts.tsx`
- Modify: `WEB/coach-chat-shell.tsx`, `WEB/coach-empty-landing.tsx`, `WEB/coach-calibration-card.tsx:25-45`, `apps/web/src/components/coach-overlay.tsx` (a `tall` prop), `apps/web/messages/{tr,en}.json`
- Delete: `WEB/coach-memory-dialog.tsx`
- Test: `apps/web/e2e/coach.spec.ts`

**Interfaces — Consumes:** `revertFailedChoice` (Task 1), `settingsOpen` in the shell (Task 5). **Produces:** `CoachSettingsWindow({ onClose, onProfileSaved })`, `CoachSettingsFacts()`, `CoachOverlay` `tall?: boolean`, `CoachEmptyLanding({ profileVersion })`, `CoachCalibrationCard({ profileVersion, children })`.

- [ ] **Step 1: Extend `mockCoachApi`** with `profile?: CoachProfileDto`, `profileFailures?`, `profileSaveFailures?`, `memories?: CoachMemoryFactDto[]`, and record each PATCH body in `profilePatches`.
- [ ] **Step 2: Failing tests**, both widths:
  - `Puhu’nun ayarları seçimi hemen kaydeder`: profile with `supportPreference: null` → tab "Dengele" is selected; click "Aksiyona geçir" → selected, and `profilePatches` equals `[{ supportPreference: "ACTION" }]` (no `calibrationStatus`).
  - `kaydolmayan ayar geri döner`: the save fails → "Dengele" is selected again and the calibration sentence shows.
  - `hızlı iki seçimde son seçim kalır`: the first save fails, the second works → the second tab stays selected. Both fail → "Dengele" is selected again.
  - `ayarlar yüklenemezse bilinenler yine görünür`: profile 503, one fact → "Puhu’nun ayarları şimdi yüklenemedi.", no `switch`, no `tablist`, the fact is visible; "Tekrar dene" brings both.
  - `bir bilgi tek dokunuşla düzelir`: open "Çalışma zamanı", choose "Akşam" → the row reads "Akşam".
  - `tercih kartı ayarlardaki seçimi gösterir`: `NOT_STARTED` profile, choose "Net" in the window, close → the card is still there and its "Net" has `aria-pressed="true"`.
  - `ayar penceresi ekrana sığar`: at 360×640 and 1280×600 the dialog is inside the viewport and each `tablist` has `scrollWidth <= clientWidth`. On the phone, closing it returns to `coach-history-sheet`.
- [ ] **Step 3:** The Task 5 Step 3 command → the new tests FAIL.
- [ ] **Step 4: The window.** `CoachOverlay variant="inspector" layer="form" tall`. `tall` gives `max-h-[90dvh]` on phones and `max-h-full` on desktop; without it nothing changes for the other users. Header with the title and an X (`m.close`) that takes focus on mount. Body: `CompanionBubble` (`puhu="default"`) with `coach_chat.calibration.title`, the two questions with `SlidingTabs equalWidth className="max-sm:[&_.t-tab]:px-1.5 max-sm:[&_.t-tab]:text-[13px]"`, the `Toggle` labelled by its question, the facts.
  - Profile and facts load separately, each with its own shapes, error and "Tekrar dene".
  - Saving: update the state first, send through one promise chain in a ref so the order on the server is the order of the taps, on failure `revertFailedChoice` and a toast. Its `before` is the last answer from the server, kept in a ref, so two failures in a row end on the saved value. Do not write the answer of an early save into the state. On success call `onProfileSaved()`, and for the switch also `trackCoachEvent("coach_v2_memory_management", { operation: "ENABLE" | "PAUSE" })`.
- [ ] **Step 5: Facts.** Same behaviour as Task 3 Step 3. "Tümünü temizle" asks through `useMentorDialog().confirm` with `m.clear_title`, `m.clear_text`, `m.clear_confirm`, `c.delete_confirm_no`. The events `EDIT`, `FORGET`, `CLEAR_ALL` stay, after success only.
- [ ] **Step 6: The calibration card follows.** The shell counts `profileVersion` up in `onProfileSaved`; the card's effect depends on it. A refetch fills in saved values and keeps an unsaved pick where the saved one is null: `setSupport((now) => profile.supportPreference ?? now)`, the same for the other two.
- [ ] **Step 7:** Remove `m.trigger`, `m.description`, `m.edit` after a search. The full e2e command → PASS. `pnpm --filter @mentor/web test && pnpm --filter @mentor/web typecheck && pnpm --filter @mentor/web lint` → clean.

---

### Task 7: Look at it, then write it down

**Files:** Modify `docs/standards/mobile.md` (timeline entry), `docs/features/ai.md` (the file names and the settings window), the spec's status line.

- [ ] **Step 1: Android emulator**, against the local API, every state of the spec's two tables in light and dark at 411 dp, then list and settings at 360 dp with font scale 1.3: nothing cut except long titles, the settings pill wraps under "Sohbetlerin", TalkBack reads a row as title plus grey line. Save the screenshots under `apps/mobile/.expo/qa/2027-01-02-coach-history/`.
- [ ] **Step 2: Failures on the emulator.** Point `fetchCoachProfile`, then `listCoachConversations`, at a wrong path for a moment: the chat opens without a profile, opening and retrying the settings sheet leaves the chat behind it in place, and the list shows its error with "Yeni sohbet" still working. Put the paths back and check with `git diff`.
- [ ] **Step 3: Web by eye** at 375, 768, 1024 and 1440 px, both themes, keyboard only once: open, move, delete, settings, close, focus returns.
- [ ] **Step 4:** `pnpm typecheck && pnpm lint && pnpm test` → clean. For a failure outside these files, check whether `master`'s last CI run has it too and say so; do not fix it here.
- [ ] **Step 5: Docs**, then report to the owner what was checked and what was not. Left for the owner: the iPhone check (three sheets on top of each other: list, settings, "Tümünü temizle" question) and VoiceOver.
