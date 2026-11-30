# APP-142 Community Parity Implementation Plan

**Goal** — Match the live web feed ranking, trends, search and post actions on Android.

**References** — The P0 parity ledger, `DESIGN.md` §10, `docs/features/forum.md`, `docs/features/community.md`, and the web community `FeedToolbar`, `CommunitySearch`, `CommunityTrendRail`, composers and post action menus.

Use the existing NestJS `/v1/forum` contracts, React Query, shared Zod schemas, and native UI primitives. Put new TR and EN strings in the mobile community catalogs. Preserve the existing following feed, discovery hub trends and restore actions, and check them for regressions. The web `FollowSuggestions` component has no live entry point.

## 1. Feed ranking and trends

- [x] Extend `community-feed-view.tsx` to match the 390 px web rank/tag filter. Verify `featured`, `recent`, `top` and `following` send the same scope and sort pairs as web, including `relevant/top` for Popüler and `following/recent` for Takip ettiklerin. Keep the active content filter, correct query keys and independent pagination.
- [x] Add a typed trends call in `forum-api.ts`. Use `relevant` trends in feed and room rails, search and the composer. Match the web limits of five in rails and search and six in the global composer. Rails only render with results. Search distinguishes loading, empty and retryable failure and opens a trend by its slug.
- [x] Compare `community-search.tsx` with the web search start and result groups. Add the observed recent-search and group controls with per-account history using existing storage. Keep the five-item history limit and clear action, and cover case-insensitive duplicate entries, trend selection, reset and no-results states.

## 2. Composer tag suggestions

- [x] Match the web's approved tag filtering and pending suggestion action in `community-composer-sheet.tsx`. Validate with `createForumTagSuggestionSchema`, send `POST /v1/forum/tag-suggestions` once per submit and show the normalized slug in the pending-review message. Keep selected tags and the draft on rejection or a network error. Keep a pending suggestion out of the submitted tag IDs until it is approved by the existing editorial flow.

## 3. Edit, pin and restore regression

- [x] Add mobile calls for `PATCH /v1/forum/threads/{id}`, `PATCH /v1/forum/posts/{id}` and `POST /v1/forum/threads/{id}/pin`. Mirror web action visibility using `canEdit` and `canModerate` from the API. Use `feed-post-card.tsx`, `forum-zones-view.tsx`, `community-thread.tsx`, `community-comment.tsx` and `community-reply-card.tsx` where the equivalent web surface exposes the action. Confirm that answer and comment IDs use the appropriate API contract before wiring the menu.
- [x] Use the shared edit schemas and existing native sheet/form patterns. Submit only changed fields, keep the draft on failure and prevent a second in-flight edit or pin. Show the backend's localized errors. Refresh affected feed, room and detail queries so users see the saved edit or pinned state after opening another surface. Retain the existing management restore operations and check their UI with a moderator fixture if available.

## 4. Verification and approval

- [x] Begin each changed behavior with a failing focused test. Verify rank and filter combinations, trend and tag request states, search history, capability gates and failed mutations. Run `@mentor/mobile` typecheck, lint and tests. Run scoped API gates if an API change proves necessary.
- [x] Reserve Puhu_Pixel in the ledger. Compare the Android flows against the 390 px web references using disposable QA posts, an author account and a moderator fixture. Record QA writes and save the light and dark screenshots at 360 dp and 1.3 font scale. Verify 44 dp controls, accessible names, and the empty and error states. Restore the device state and release the slot. The loading state completed before the Android capture could observe it.
- [x] Update the forum feature timeline and the P2 ledger with the evidence and remaining gaps.
- [x] Obtain approval for a commit containing the P2 paths only.
