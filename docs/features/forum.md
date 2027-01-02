# Forum — Q&A, Discussion Rooms & Discovery (`modules/forum` · W7b)

> Exam-scoped Q&A and discussion zones (`/topluluk`, `/topluluk/[slug]`), Discovery V2 feed &
> search, curated tags, helpful votes, polls, reactions, community-to-Puhu coach bridge, moderation
> queue, and public SEO Q&A pages (`/forum/soru/[id]`).

---

## 1. Overview & Architecture

`ForumModule` powers structured peer learning and discussion behind `forum.enabled`:

- **Single `Zone` Primitive, 3 Types:** `ANNOUNCEMENT` (staff/owner broadcast), `CHAT` (discussion & polls), and `QA` (questions, answers, helpful votes, and asker-accepted solutions).
- **Two-Plane Authorization (`forum.policy.ts`):** Platform staff (`MODERATOR`/`SUPER_ADMIN`) hold global moderation override; zone `OWNER` and `MODERATOR` members manage their own room (`/topluluk/[slug]/yonetim`).
- **RLS-Safe Author Resolution (`withAuthorCards`):** Because production Postgres enforces `FORCE ROW LEVEL SECURITY` on `users` (self-read only), all 13 forum thread/post/reaction read paths resolve public author display cards (`displayName`, `username`, `avatarUrl`) via the narrow service-context `withAuthorCards` helper (`infrastructure/forum-author-cards.ts`), verified by `forum-author-names-rls.e2e-spec.ts`.
- **Zero Coin in Forum (`AGENTS.md` §4 #3):** Accepted answers grant **XP only** (`forum.answer.accepted` domain event → `EconomyService`), never Coin.

---

## 2. Core Subsystems & Current Rules

### 2.1 Discovery Hub, Feed & Search (`/topluluk/uyeler/panel`, `/v1/forum/{hub,feed,trends,search}`)
- **Hub (`GET /v1/forum/hub`):** Returns featured thread, activity blend, exam-scoped trending tags (`/v1/forum/trends`), top supporters, and open room suggestions.
- **Unified Feed (`GET /v1/forum/feed`):** Supports `scope=relevant|following`, `sort=trending|recent|top` (a first `trending` page that does not fill falls back to `recent` via `effectiveSort`), `contentType=posts|questions`, and `unanswered=true` (others' unanswered Q&A).
- **Grouped Search (`GET /v1/forum/search?q=`):** Turkish `to_tsvector` GIN search returning threads, Q&A questions, public zones, tags, and public-safe member profiles (max 5 each).

### 2.2 Threads, Polls, Reactions, Bookmarks & Edits
- **Curated Tags & Suggestions:** Threads attach up to 3 curated tags (`/v1/forum/tags`); students can suggest new tags (`POST /v1/forum/tag-suggestions`) for `CONTENT_EDITOR` moderation.
- **Polls (`POST /v1/forum/polls/:pollId/votes`):** Optional single-choice anonymous poll on threads; vote counts stay hidden until the viewer votes or the poll closes.
- **Reactions & Helpful Votes:** Emoji reactions (`PUT/DELETE .../reactions`, paginated reactor list) and positive-only Q&A helpful votes (`helpful-vote`).
- **Word Filter:** Text with a blocked word is turned back before it is stored: `400 FORUM_LANGUAGE_NOT_ALLOWED` with a localized message the composers show (`domain/forum-language.policy.ts`).
- **Owner Edit Window (`PATCH /v1/forum/{threads|posts}/:id`):** Authors can edit within the configured time window before answers/interactions lock the question context.

### 2.3 Community → Puhu Coach Bridge (`forum.coach_bridge.enabled`)
- `GET /v1/forum/threads/:id/coach-bridge` exposes structural eligibility so a student reading a forum thread can open `/koc/sohbet` (`contextCommunityThreadId`) and turn the discussion into a personal `COMMUNITY_COACH` study task (`POST /v1/coach/conversations/:id/plan-tasks`) without sending raw forum user content or PII to the LLM.

### 2.4 Moderation & Public SEO Q&A (`QAPage`)
- **Room & Platform Moderation (`/topluluk/[slug]/yonetim`):** `members-card.tsx` (approve/reject `REQUEST` joins, remove members) and `reports-card.tsx` (`OPEN` / `RESOLVED` tabs, `HIDE` with confirmation, `RESTORE`, or `DISMISS`, all recorded in the append-only audit log).
- **Report Alerts:** A member's first report on a post notifies the room's owner and moderators and every active `ADMIN`, `SUPER_ADMIN` and `MODERATOR` account (`forum.content.reported`).
- **Public SEO (`/forum/soru/[id]`):** `@Public` SSR endpoint (`GET /v1/forum/public/questions/:id`) with `QAPage` JSON-LD and sitemap integration.
- **Reviewed Ad Placements (`2026-10-25..26`):** Exports SHA-256 `contentRevision` snapshots for editor-approved public Q&A (`forum.question.end`), authenticated community Q&A (`community.question.end`), announcements (`community.announcement.end`), and discovery overview (`community.overview`), consumed by [`AdsModule`](./ads.md).

---

## 3. API Surface

| Endpoint | Purpose |
|---|---|
| `GET /v1/forum/hub`, `GET /v1/forum/feed`, `GET /v1/forum/trends`, `GET /v1/forum/search` | Discovery hub, ranked cursor feed, tag trends, and grouped search |
| `GET\|POST /v1/forum/zones`, `GET /v1/forum/zones/:slug/feed` | List/create zones; single-request zone header + feed + pinned threads |
| `POST /v1/forum/zones/:id/{join,leave}`, `GET\|POST\|DELETE .../members*` | Room membership, `@mention` prefix search, and owner approvals |
| `POST /v1/forum/zones/:id/threads`, `GET\|PATCH /v1/forum/threads/:id*` | Create/read/edit Q&A questions and discussion threads |
| `POST /v1/forum/threads/:id/{answers,comments,accept/:postId,pin,restore}` | Q&A answers, comments, solution acceptance, pin, and mod restore |
| `PUT\|DELETE\|GET /v1/forum/{threads\|posts}/:id/{reactions,helpful-vote,bookmark}` | Emoji reactions, Q&A helpful votes, and saved bookmarks (`/v1/forum/bookmarks`) |
| `POST /v1/forum/polls/:pollId/votes` | Cast single immutable poll vote |
| `GET /v1/forum/tags`, `POST /v1/forum/tag-suggestions` | Active curated tags and student tag suggestions |
| `POST\|GET /v1/forum/reports*`, `POST /v1/forum/reports/:id/resolve` | Submit and resolve content reports (`HIDE` / `DISMISS`) |
| `GET /v1/forum/public/discovery` | Selected anonymous Q&A directory and sitemap source (`@Public`) |
| `GET /v1/forum/public/questions{,/:id}` | Existing anonymous Q&A references and direct detail (`@Public`) |
| `GET\|POST\|PATCH\|PUT\|DELETE /v1/admin/forum/{tags,tag-suggestions,featured-thread}` | Admin curated tags, tag suggestion review, and featured thread |

---

## 4. Geliştirmeler (Condensed Milestone Timeline)

- **2027-01-01 — Word filter and report alerts (App Store 1.2).** Posts, questions, answers, comments, replies, poll
  options and edits with a word from `BLOCKED_TERMS` are turned back. The list matches whole words and leaves out words
  that also have an everyday meaning. It does not read pictures, profile or study room names, or disguised spellings;
  reports cover those. A new report puts a notification in the inbox of whoever can act on it and pushes it; on the phone
  the push opens the inbox and the row opens the room's reports list: the link carries `?queue=reports`, which the web
  page does not need because it shows every list (from the next build, earlier builds open the Community tab). The
  Terms of Use say there is no tolerance for objectionable content or abusive users, and `CURRENT_TERMS_VERSION`
  follows their date.

- **2027-01-01 — The feed no longer hides older posts behind one new post.** Trending only knows recent threads, so a
  quiet community showed a single post. When the first trending page does not fill, `ForumDiscoveryService.getFeed`
  now returns the newest threads and reports `effectiveSort: recent`; the web note for that case says the last days were
  quiet instead of "nothing is trending". Later pages keep the sort their cursor started with.

- **2027-01-01 — The room list in the web feed composer opens whole again.** On screens wider than a phone it was cut to
  one line, because the row that grows open kept clipping afterwards. `global-composer.tsx` now clips only while the row
  moves; `e2e/community-feed.spec.ts` measures both lists.

- **2026-12-03 — APP-142 Community smoke test follow-up.** Android Community → Discover shows up to three
  recent unanswered questions. Open a row for its question or choose **Lend a hand** to open the existing
  unanswered feed. The card stays hidden when the list is empty. On web, use a post or reply action to
  block another member, then use **Settings → Blocked members** to undo it. Both clients use the same
  block list and existing forum endpoints. Local databases need migration `0146_user_blocks`.
  Related files include `community-hub-waiting-questions.tsx`, `block-member-control.tsx`, and
  `blocked-users-list.tsx`.

- **2026-11-30 — APP-142 Android forum visual parity.** Filters sit above the compact feed composer. Search uses a single input bar,
  flat result groups and row-shaped loading placeholders. Visit a room's About tab for its description and pinned posts.
  Thread and comment details place the composer with the replies. The edit sheet explains the title length rule without changing
  the server edit window. See the mobile Community routes and `apps/mobile/src/components/community/`.

- **2026-11-29 — APP-142 Android discovery and post actions.** In Community, open **Filters** to choose feed order and tags. Search shows popular tags, account-local recent searches, and result groups. The question composer can send a new tag for review. Edit eligible threads, comments, and answers from the post menu. Room moderators can pin or unpin a thread. Detail responses expose the existing server edit policy, including the interaction lock and the author's edit deadline. See `apps/mobile/src/components/community`, `apps/mobile/src/lib/forum-api.ts`, and `apps/api/src/modules/forum`.

- **2026-11-28 — Android room management (QA-03).** A room owner or moderator can open **Manage room** from the room detail, approve or reject requests, remove members, and hide, dismiss, or restore reported content. The same API policies and actions as web apply. Restored items leave the current view. The API retains the resolved report as history and can return it on a new visit. See the mobile `community/manage` route, `forum-management-view.tsx`, and `forum-moderation-api.ts`.

- **2026-11-21 — Phase 1 Mobile Forum Web-Parity (`apps/mobile`, Android QA):** Set `STUDENT_CORE_ONLY = false`, added `/community/{member,question,message,saved}` notification routes (`notifications-view.ts`), built `forum-api.ts` + `community-view.ts` and modular Forum screens/components (`community-hub-view.tsx`, `community-feed-view.tsx`, `forum-zones-view.tsx`, `feed-post-card.tsx`, `community-reply-card.tsx`, `forum-poll-card.tsx`, `community-composer-sheet.tsx`, `moderation-sheets.tsx`, `(app)/community-{thread,search,saved}.tsx`). Supports Discovery Hub, ranked/filtered/following infinite feeds, room join/leave/sort, Q&A question/answer/accept/helpful-vote, polls, positive reactions, bookmarks, moderation reporting/deletion (author-aware fallback when `/v1/forum/threads/:id` omits `capabilities`), Puhu coach-bridge handoff, and grouped search. Verified on `Puhu_Pixel` (`411 dp TR Light` and `360 dp EN Dark`, including `< 390 dp` hero action stacking). Gotcha: `ForumQaService.getQuestion` does not populate `capabilities` on `question`/`answers`, so mobile derives author delete ownership via `user?.id === authorId` (`canModerate`/server policy remains enforced by backend).
- **2026-11-19 Automatic public QA discovery and substantive unanswered question indexation.** When `forum.discovery_question_ids` is empty (the default), `ForumPublicService` now automatically discovers and indexes up to 50 recent eligible `PUBLIC` + `QA` questions on `/topluluk`, `/forum/soru/[id]`, and `/sitemap.xml` without requiring manual admin UUID entry (an explicit `forum.discovery_question_ids` list still acts as a manual filter when set). Unanswered `PUBLIC` + `QA` questions with a substantive title ($\ge 10$ trimmed characters) and body ($\ge 20$ trimmed characters) are also immediately public and indexable (`answers: []`) while omitting `contentRevision` so contextual ads never serve on zero-answer pages; short 1-word test stubs remain excluded until answered. Related files: `apps/api/src/modules/forum/application/forum-public.service{,.spec}.ts`, `apps/api/src/modules/forum/infrastructure/forum-thread.repository.ts`, `apps/web/src/app/[locale]/forum/question/[id]/page.tsx`.

- **2026-11-12 Anonymous community directory.** `/topluluk` explains the upcoming forum while it is closed. With `forum.enabled` on, an admin can set up to 50 comma-separated, moderation-reviewed UUIDs in `forum.discovery_question_ids`. Selected, eligible questions appear by exam in the directory and in the Turkish sitemap. With no eligible questions, the directory returns `noindex`. Removing a selection removes the question from discovery and changes its existing detail to `noindex`. An archived or private area, a removed question, or a question without visible answers is excluded by the existing eligibility rules. The setting selects IDs, so review edited content before keeping it in the directory. The signed-in Turkish hub is `/topluluk/uyeler/panel`. Related files include `forum-public.service.ts`, `forum-thread.repository.ts`, `[locale]/discover-community/page.tsx`, and `sitemap.ts`.

- **2026-10-25..26 — Content-Revision Verified Ad Snapshots:** Added deterministic SHA-256 `contentRevision` and `adContext` snapshot services for public Q&A, community Q&A, announcements, and discovery overview (`AdsModule` integration).
- **2026-10-08..10 — RLS Author Cards (`withAuthorCards`), Room Management UI & A11y Pass:** Fixed non-superuser RLS author name resolution across all 13 read paths, redesigned `/topluluk/[slug]/yonetim` (`members-card.tsx`, `reports-card.tsx`), and hardened mobile/screen-reader accessibility.
- **2026-08-08..16 — Community Hub Editorial Redesign, Reaction Details & Tag Suggestions:** Shipped Discovery V2 layout, paginated emoji reactor lists, and moderated student tag suggestions.
- **2026-07-31..08-01 — Community → Puhu Coach Bridge:** Shipped `/v1/forum/threads/:id/coach-bridge` and `COMMUNITY_COACH` plan-task provenance.
- **2026-06-22..07-25 — W7 Forum Foundation (Slices 1–6 & `APP-016–APP-023`):** Shipped zones, flat feed, Q&A acceptance, moderation queue, public SEO `QAPage`, attachments, bookmarks, polls, and follow feed (`Akış`).

### 2026-12-08 · Mobile prelaunch hardening

New image uploads are re-encoded before storage to remove metadata. Orientation and size limits are enforced. Review pre-existing images separately. The mobile feed virtualizes paged cards with FlatList. Notebook entry photos can be cropped before upload. See sanitize-upload.ts and community-feed-view.tsx.
