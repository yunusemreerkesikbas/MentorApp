# Mobile Topluluk redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (the owner approved starting right after the plan; executed in the main session). Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** The phone Topluluk opens straight onto flat, readable posts with three tabs, one top bar, room pages, calm detail screens and a full-screen writing screen.

**Architecture:** One hook owns every post action and is shared by the list row and the detail view; replies get the same split. Rooms and writing become routes in the `(app)` stack, so the tab screen only holds Akış, Masalar and Lig under a collapsing title row. No API, web or dependency change.

**Tech Stack:** Expo SDK 58, expo-router, React Native, react-query, reanimated 4, `@solar-icons/react-native`, `@mentor/ui/tokens`, node test runner.

**Spec:** [`docs/superpowers/specs/2026-12-12-mobile-community-redesign-design.md`](../specs/2026-12-12-mobile-community-redesign-design.md)

## Global Constraints

- Only `apps/mobile` and one additive token in `packages/ui/src/tokens.ts` (`like`: light `#D6412B`, dark `#F3705A`; rebuild `packages/ui/dist`). No new dependency, no new API call that does not exist today.
- Every string in TR and EN, in `src/i18n/community-tr.ts` and `community-en.ts`. Voice rules: *sen*, no "lütfen", no em dash, at most one "!" per sentence, none in errors.
- Touch areas ≥ 44 dp. Minimum heights, never fixed heights, on anything holding text. Colours only from `palette`.
- Motion through existing constants (`EASE_OUT`, 100–250 ms) and `useReducedMotion`.
- The owner commits. No `git commit`, no push. Never touch `components/vision-board/*` (another session's work).
- Emulator: `ANDROID_SERIAL=emulator-5554`, Metro 8081, API 3011 on `mentor_community_qa`.
- Verify per task: `pnpm --filter mobile test`, `typecheck`, `lint` (use the package's real name).

## Review Focus

1. A like tapped with no network: the heart and its number go back, a toast explains. → Task 1
2. Very long names, room titles and large system text: rows grow, ⋯ and time stay reachable. → Tasks 1, 6
3. A request-only room: "Odaya katıl" must not stay after the request is sent. → Task 2 (`roomAccess`)
4. A filter with no results, then a refresh or a new tab: the filter stays visible and clearable. → Task 3 (`isDefaultFeed`)
5. Closing the writing screen with a photo but no text: still asks before throwing it away. → Task 4 (`hasDraft`)

---

### Task 1: Post row, post detail, replies (spec §3, §5)

**Files:**
- Modify: `packages/ui/src/tokens.ts`, `src/lib/community-view.ts`, `src/lib/community-view.spec.ts`, `src/i18n/community-{tr,en}.ts`
- Create in `src/components/community/`: `use-post-actions.tsx`, `post-row.tsx`, `post-detail.tsx`, `reply-row.tsx`, `row-action.tsx`, `reaction-picker.tsx`, `detail-bar.tsx`, `puhu-band.tsx`
- Modify: `reply-bar.tsx` (docked), `forum-poll-card.tsx` (flat bars), `attachment-gallery.tsx` (corner 14, feed height), `community-feed-view.tsx`, `forum-zones-view.tsx`, `app/(app)/community-thread.tsx`, `community-comment.tsx`, `community-member.tsx`
- Delete: `feed-post-card.tsx`, `community-reply-card.tsx`

**Interfaces (produces):**
- `reactionTotal(counts: Record<string, number>): number`
- `postTalk(post: Pick<CommunityPostModel, "zone" | "commentCount" | "acceptedPostId">): { kind: "comments" | "answers" | "solved"; count: number } | { kind: "help" }`
- `usePostActions(post, { menuOpen, setMenuOpen, onDeleted? })` → `{ counts, myReactions, liked, total, react(emoji), helpfulCount, myHelpful, toggleHelpful(), bookmarked, toggleBookmark(), poll, setPoll, timeLabel, sheets }`
- `PostRow({ post, showZone?, onOpenThread, onOpenMember, onSelectTag?, onDeleted? })`, `PostRowSkeleton()`
- `PostDetail({ post, menuOpen, setMenuOpen, onOpenMember, onOpenZone, onSelectTag, onDeleted })`
- `ReplyRow({ reply, threadId, onOpenMember, onOpenReplies?, highlighted? })` (same `ReplyItem` type)
- `DetailBar({ title, onMenu? })`, `PuhuBand({ text, action, image, onPress })`, `RowAction({ icon, label, color, onPress, accessibilityLabel, selected?, disabled? })`

- [x] **Step 1: Failing tests** in `community-view.spec.ts`

```ts
it("adds up every reaction", () => {
  assert.equal(reactionTotal({ "❤️": 3, "💪": 2 }), 5);
  assert.equal(reactionTotal({}), 0);
});
it("names the talk action by question state", () => {
  const qa = { id: "z", title: "Soru", slug: "soru", type: "QA" as const };
  assert.deepEqual(postTalk({ zone: qa, commentCount: 0, acceptedPostId: null }), { kind: "help" });
  assert.deepEqual(postTalk({ zone: qa, commentCount: 2, acceptedPostId: null }), { kind: "answers", count: 2 });
  assert.deepEqual(postTalk({ zone: qa, commentCount: 4, acceptedPostId: "p" }), { kind: "solved", count: 4 });
  assert.deepEqual(postTalk({ zone: { ...qa, type: "CHAT" }, commentCount: 0, acceptedPostId: null }), { kind: "comments", count: 0 });
});
```

- [x] **Step 2:** Run the spec, see it fail on the missing exports. **Step 3:** Implement both (`postTalk` wraps `deriveQuestionStatus`), run, pass.
- [x] **Step 4:** Add the `like` token, rebuild `packages/ui`.
- [x] **Step 5:** Move all state and handlers of `FeedPostCard` into `usePostActions` unchanged (optimistic set, revert + toast on failure, menu actions, the five sheets as `sheets`), then write `PostRow` and `PostDetail` on it. Row: avatar 40, gutter 16, gap 12, hairline `border`. Feed body 2 lines; question shows its title only. First tag only. Pin glyph beside the time.
- [x] **Step 6:** `ReplyRow` from the reply card: avatar 32, ⋯ on every reply, "Tepki ver" in a comment's menu opens `ReactionPicker`, accepted answer in a `successBg` block and sorted first.
- [x] **Step 7:** Thread and comment screens: `DetailBar` with ⋯, no breadcrumb, `ReplyBar` outside the scroll view with the bottom inset (0 extra while the keyboard is up), ad last with 24 dp under it, coach bridge as `PuhuBand`. Keep `highlight`.
- [x] **Step 8:** Feed, room and member lists use `PostRow` edge to edge; delete the two old cards; `git grep` shows no importer.
- [ ] **Step 9:** test + typecheck + lint pass. Emulator: like, unlike, like with airplane mode on, helpful, save, reply with a photo, accept, report sheet, block dialog; light and dark. **Open: a photo was picked, previewed and removed but never sent (the local API writes to the real R2 bucket).**

### Task 2: Rooms (spec §4)

**Files:**
- Create: `app/(app)/community-rooms.tsx`, `app/(app)/community-room.tsx`, `components/community/room-view.tsx`, `components/community/zone-icon.tsx`
- Modify: `lib/community-view.ts` + spec, i18n, `community-thread.tsx`, `community-member.tsx`, `community-search-results.tsx`, `community/manage.tsx`

**Interfaces (produces):**
- `roomAccess(zone: Pick<ZoneView, "myStatus" | "joinPolicy" | "type" | "myRole">): { bar: "none" | "join" | "request" | "pending"; canPost: boolean; canLeave: boolean }`
- `ZoneIcon({ type, size, color })`; route `/(app)/community-room?slug=`

- [x] **Step 1: Failing tests**

```ts
it("decides what a visitor can do in a room", () => {
  const z = { myStatus: null, joinPolicy: "OPEN", type: "CHAT", myRole: null } as const;
  assert.deepEqual(roomAccess(z), { bar: "join", canPost: false, canLeave: false });
  assert.deepEqual(roomAccess({ ...z, joinPolicy: "REQUEST" }), { bar: "request", canPost: false, canLeave: false });
  assert.deepEqual(roomAccess({ ...z, joinPolicy: "REQUEST", myStatus: "PENDING" }), { bar: "pending", canPost: false, canLeave: false });
  assert.deepEqual(roomAccess({ ...z, myStatus: "ACTIVE", myRole: "MEMBER" }), { bar: "none", canPost: true, canLeave: true });
  assert.deepEqual(roomAccess({ ...z, myStatus: "ACTIVE", myRole: "OWNER" }), { bar: "none", canPost: true, canLeave: false });
  assert.deepEqual(roomAccess({ ...z, type: "ANNOUNCEMENT", myStatus: "ACTIVE", myRole: "MEMBER" }), { bar: "none", canPost: false, canLeave: true });
});
```

- [x] **Step 2:** Fail, implement, pass.
- [x] **Step 3:** Room list and room page from `forum-zones-view.tsx`'s queries (`["forum","zones"]`, `["forum","zone-feed", slug, sort]`), join, leave and confirm kept. Pinned threads come from `pinnedThreads`.
- [x] **Step 4:** Point the four callers at the new route.
- [x] **Step 5:** test + typecheck + lint. Emulator: join, leave, a `REQUEST` room (set one in the scratch DB) through request → pending → withdraw, announcement room without a write button, back navigation from each entry.

### Task 3: Shell and Akış (spec §1, §2)

**Files:**
- Create: `components/navigation/notification-bell.tsx`, `components/community/{feed-strip,feed-filter-sheet,live-row,write-button}.tsx`
- Modify: `(tabs)/_layout.tsx`, `(tabs)/community.tsx`, `components/navigation/app-header.tsx`, `community-feed-view.tsx`, `lib/community-discovery.ts` + spec, `lib/forum-api.ts`, i18n
- Delete: `community-hub-view.tsx`, `community-hub-waiting-questions.tsx`, `community-feed-filters.tsx`, `forum-zones-view.tsx`, `CommunityTrendRail`, `getForumHub`, unused copy keys

**Interfaces (produces):**
- `isDefaultFeed(filter: CommunityFeedFilter): boolean`, `type CommunityFeedFilter = { rank; content; tag }`, `DEFAULT_FEED_FILTER`
- `waitingLabel(count: number): string` ("9+" from 10)
- Tab param values `feed | tables | league`; `tag` param still opens Akış filtered

- [x] **Step 1: Failing tests** for `isDefaultFeed` (default true; each field changed alone false) and `waitingLabel(3) === "3"`, `waitingLabel(10) === "9+"`. Implement, pass.
- [x] **Step 2:** `NotificationBell` out of `AppHeader`; hide `AppHeader` when `pathname === "/community"`.
- [x] **Step 3:** Chrome: absolute title row (52) + tabs (44) under a status-bar cover; `translateY = -min(max(scrollY, 0), 52)`; each tab owns its list and reports `scrollY`; changing tab sets it to 0. Refresh spinner offset by the chrome height.
- [x] **Step 4:** Strip, filter sheet (draft until applied, trending tags first), active-filter row, waiting band (limit 10), live row after the third post, write button, auto-load with a manual button on failure, row skeletons, empty states.
- [x] **Step 5:** Delete the dead files and keys. test + typecheck + lint. Emulator at 411 and 360: tabs open at the top, tag tap from a post, waiting band → filter → Temizle, pull to refresh, back from a post keeps the place.

### Task 4: Writing screen (spec §6)

**Files:**
- Create: `app/(app)/community-compose.tsx`
- Modify: `app/(app)/_layout.tsx` (`fullScreenModal`, slide from bottom), `community-composer-tags.tsx` (inside a sheet), `(tabs)/community.tsx`, `community-room.tsx`, `lib/community-view.ts` + spec, i18n
- Delete: `community-composer-sheet.tsx`

**Interfaces (produces):** `hasDraft(d: { title: string; body: string; photoCount: number; pollOptions: string[] }): boolean`; route params `mode=CHAT|QA`, `zoneId?`

- [x] **Step 1: Failing tests** for `hasDraft`: all empty false; spaces only false; one photo true; one filled poll option true. Implement, pass.
- [x] **Step 2:** Move the sheet's submit and validation over unchanged (title 5–200, body 1–4000, ≤3 tags, poll 2–4 options and duration, poll excludes photos). Room name opens `ActionSheet` when more than one room fits. ✕ and Android back ask when `hasDraft`. Success replaces the screen with the new post.
- [ ] **Step 3:** test + typecheck + lint. Emulator: post, question, photo, poll, tag suggestion, leave with and without a draft, keyboard never covers the toolbar. **Open: a photo was picked, previewed and removed but never sent (the local API writes to the real R2 bucket).**

### Task 5: Masalar and Lig (spec §7, §8)

**Files:**
- Create: `components/community/tables-view.tsx`
- Modify: `leaderboard-view.tsx`, `(tabs)/community.tsx`, i18n

- [x] **Step 1:** Tables list on `["study-rooms","list"]` with the existing create and join sheets; empty, loading, error and off states.
- [x] **Step 2:** League rows flat, own row as the blue band, medals 1–3, only "Yükseldi" and "Yeni", participants and badges at the end.
- [x] **Step 3:** test + typecheck + lint. Emulator: create a table, join by code, three league windows.

### Task 6: Full pass

- [x] **Step 1:** 360 and 411 dp, light and dark, TR and EN, font scale 1.3, `uiautomator` labels for every icon button. Fix what shows up.
- [x] **Step 2:** `docs/standards/mobile.md` log entry and the phone rules in DESIGN.md §11.
- [x] **Step 3:** Final `test`, `typecheck`, `lint` with output. Drop `mentor_community_qa`, stop own processes, update memory.
