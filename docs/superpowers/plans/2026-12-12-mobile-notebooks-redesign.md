# Mobile Defterlerim Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the phone's Defterlerim the same notebook as on the web: textured desk, full-scene notebook, tools at the bottom, autosave, a filterable mistake list and a card deck.

**Architecture:** Everything stays React Native. The web's procedural textures are baked once into small pictures. Rules both apps need (pens, placement, page edits and limits, review deck) move from the web into `@mentor/core` subpath modules, and the collage editor's dock, panel, layer bar, text row and gestures are reused with their tools passed in as data.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, reanimated 4, gesture-handler 3, react-native-svg, expo-image, TanStack Query; `node --test` for `core` and `mobile`, vitest and Playwright for `web`.

**Spec:** `docs/superpowers/specs/2026-12-12-mobile-notebooks-redesign-design.md` (approved 2026-12-12). Canvas, 14 screens: https://claude.ai/artifact/2tUxU97n4FuVRU2Xfzh8T1

## Global Constraints

- No new native module; the result must run in the store builds that exist. Plain JavaScript and assets only.
- No API or database change. Routes `/notebooks` and `/notebook` keep every parameter they accept today.
- Web look and behaviour stay the same, apart from the page limit check (Task 8).
- All baked textures together: at most 400 KB.
- Every touch area is at least 44 dp (`touchTargets.min`); text on wood and covers reaches 4.5:1.
- Paper stays paper in both themes. Text printed on a cover or a page ignores the system font scale; text in bars and sheets follows it.
- Reduced motion: no tilt, no falling book, no flying cards; the flip becomes a cross-fade.
- TR and EN strings are added together; web strings first, then `docs/copy/voice.md`.
- Touch only notebook files, `packages/core` additions, and the collage editor files named in Task 9. Another session works on Topluluk in this checkout.
- **The owner commits.** Where a task would commit, leave the work uncommitted and tell the owner which files belong to it.
- Each stop ends with an emulator check (390 and 360 dp, day and night) and is shown to the owner.

## Review Focus

1. Turning three pages quickly on a slow connection, then back: the page shows the newest writing, never the older server copy. → Task 10
2. A page that is already over a limit (13 cards placed on the web before the fix): it opens, says why it cannot be saved, and saves again once something is removed. → Task 8
3. The server refuses a save for good (a card deleted on another device): one clear "Kaydedilmedi · Tekrar dene", no endless retry, other pages still save. → Task 10
4. An answer in the deck fails on a bad connection: the card stays, and pressing again sends the same review id, so it counts once. → Task 17
5. A very long notebook name or a 200 % system font: the pill, the ⋯ sheet and the cover form still fit a 360 dp phone. → Tasks 4 and 5

## Measured values (from the approved canvas, 390 × 844)

| Part | Values |
|---|---|
| Desk | wall 214, grid from 286, side margin 16, title top 108 (Fraunces 34, letter spacing −0.5), subtitle 14 / 600, max width 224; Puhu left 10, top 206; quota chip right 16, top 282, height 34 |
| ⋯ | 32 visible, 44 to touch, white 94 %, bottom right of the cover |
| Top bar | top = safe area + 8, height 44; white pill 15 / 800, state line 12 / 700 in `#2F6B45` |
| Page | top bar + 12, side margin 12, ratio 1080 : 1527 |
| Pager | 44 buttons, label 34 high; 10 above the dock, 40 from the bottom without a dock |
| Dock | side margin 16, bottom = safe area + 8, cells 56 high, radius 22, label 12 / 700 |
| Sheets | radius 28; new notebook, list 632 of 844, add form 664 of 844 |
| Pen tray | `#10202F`, radius 28, side margin 12, "Bitir" white 36 high |
| Deck | veil `rgba(20,14,9,.72)`, card margin 24, radius 26, front `#C3D9FD`, back `#FFFDF7`; "Takıldım" white 16 % with a white edge, "Çözdüm" `#2A7249` with edge `#1D5434`, both 64 high |

## File map

| File | Responsibility |
|---|---|
| `apps/mobile/scripts/bake-notebook-textures.mjs` | renders the web's textures and the Fraunces file into `apps/mobile/assets/notebooks/` |
| `apps/mobile/src/lib/notebook-art.ts` | the baked pictures as imports, `woodTiles()` |
| `components/notebooks/desk-scene.tsx` | room, Puhu, kraft package, desk notes (exists) |
| `components/notebooks/notebook-book.tsx` | the closed book (exists) |
| `components/notebooks/notebook-cover-form.tsx` | new and edit sheet (exists) |
| `components/notebooks/book-scene.tsx` | blurred desk + top bar + slots for page, pager, dock |
| `components/notebooks/notebook-paper.tsx` | paper, spiral, margin, four papers |
| `components/notebooks/notebook-contents.tsx` | İçindekiler |
| `components/notebooks/notebook-page.tsx` | one page: items, ink, selection, gestures |
| `components/notebooks/page-tools.tsx` | dock, panels, layer bar of an open page |
| `components/notebooks/pen-tray.tsx` | the dark tray and its settings |
| `apps/mobile/src/lib/notebook-saver.ts` + `use-page-saver.ts` | autosave queue of one open notebook |
| `components/notebooks/mistake-list-sheet.tsx`, `mistake-add-sheet.tsx`, `review-deck.tsx` | stop 4 |
| `packages/core/src/notebook-{pen,layout,page-reducer,review-deck}.ts` | shared rules |

Files that go at the end of their stop: `notebook-cover.tsx`, `notebook-frame.tsx`, `notebook-canvas.tsx` (lightbox moves to `notebook-page.tsx`), `notebook-layer-tools.tsx`, `notebook-page-editor.tsx`, `notebook-fan.tsx`, `components/analysis/mistake-notebook-view.tsx`.

---

## Stop 1 · Masa

### Task 1: Baked textures and the Fraunces file

**Files:**
- Create: `apps/mobile/scripts/bake-notebook-textures.mjs`, `apps/mobile/assets/notebooks/*.webp`, `apps/mobile/assets/notebooks/Fraunces-Notebook.ttf`, `apps/mobile/src/lib/notebook-art.ts`
- Modify: `apps/mobile/src/lib/fonts.ts`, `apps/mobile/src/types/assets.d.ts`, `apps/mobile/eslint.config.mjs`
- Test: `apps/mobile/src/lib/notebook-art.spec.ts`

**Interfaces:**
- Produces: `notebookArt.wood.{day,night}`, `notebookArt.blur.{day,night}`, `notebookArt.room.{day,night}`, `notebookArt.cover.{cloth,kraft,leather,matte}` (asset ids); `WOOD_TILE = { width: 640, height: 840 }`; `woodTiles(width: number, height: number): { x: number; y: number }[]` in `notebooks-view.ts`; font family `"Fraunces_Notebook"` in `APP_FONTS`.

Decisions: the desk is one opaque tile per theme (both wood layers over the theme's base colour), so the app draws pictures, not blended layers, and needs no `resizeMode="repeat"`. The broad layer is generated at 640 × 840 so both layers close on the same tile edge. A cover surface is one transparent picture of a whole cover (the book scales it with everything else). The kraft package uses the kraft surface, as on the web.

- [ ] **Step 1: Write the failing test** in `notebook-art.spec.ts`

```ts
test("wood tiles cover the desk with no gap", () => {
  assert.deepEqual(woodTiles(390, 1000), [{ x: 0, y: 0 }, { x: 0, y: 840 }]);
  assert.equal(woodTiles(700, 840).length, 2); // wider than one tile: a second column
  assert.deepEqual(woodTiles(390, 0), []);
});
test("baked notebook art stays inside its 400 KB budget", () => {
  // reads apps/mobile/assets/notebooks with node:fs
  assert.equal(webpFiles.length, 10);
  assert.ok(totalBytes <= 400 * 1024);
});
test("the printed font knows every Turkish letter", () => {
  // cmap read from the TTF with node:fs: "ğüşıöçĞÜŞİÖÇ" all mapped
});
```

- [ ] **Step 2: Run it**, `pnpm --filter @mentor/mobile test` → FAIL (module missing)
- [ ] **Step 3: Write the bake script.** Playwright page at `deviceScaleFactor: 2` for wood and covers; the generators and colours are copied from `desk-backdrop.tsx` (`woodTile`) and `notebook-surface.tsx` (`COVER_MATERIALS`) with a comment naming them. Outputs: `wood-day`, `wood-night` (640 × 840), `cover-cloth|kraft|leather|matte` (240 × 339, transparent), `blur-day|night` (wood out of focus, 195 × 422), `room-day|night` (the whole web room, blur 7, 195 × 422). WebP through Playwright's canvas (`toDataURL("image/webp", q)`). The font step calls Python `fontTools`: instance `wght=700, SOFT=100` of `fraunces-latin-soft-normal.woff2` and `fraunces-latin-ext-soft-normal.woff2`, merge, subset to Latin with Turkish, family name `Fraunces Notebook`.
- [ ] **Step 4: Register** the pictures in `notebook-art.ts`, the font in `APP_FONTS`, `*.ttf` in `assets.d.ts`.
- [ ] **Step 5: Run the test** → PASS. Look at every output picture once, next to the web.

### Task 2: The room and the books wear their textures

**Files:**
- Modify: `components/notebooks/desk-scene.tsx` (`DeskBackdrop`, `DeskPackageArt`), `components/notebooks/notebook-book.tsx`

**Interfaces:**
- Consumes: `notebookArt`, `woodTiles`, `"Fraunces_Notebook"` (Task 1).
- Produces: `DeskBackdrop` and `NotebookBook` with unchanged props.

- [ ] **Step 1:** `DeskBackdrop`: wood tiles from `WALL_H` down instead of the 26 drawn lines; shade and edge stay. Add the web's day sun patch and, at night, the lamp's warm pool and the vignette as SVG gradients (web `.desk-sunpatch`, `.desk-pool`, `.desk-vignette` colours).
- [ ] **Step 2:** `NotebookBook`: the cover picture over the cover colour replaces the SVG pattern and the two gradients. The mistake notebook's title uses `Fraunces_Notebook` at `10u`, letter spacing `-0.1u`. `DeskPackageArt` gets the kraft surface.
- [ ] **Step 3: Check** `pnpm --filter @mentor/mobile typecheck` and `lint`, then the desk on the emulator, day and night, next to the web capture.

### Task 3: The desk screen without app chrome, one ⋯ per notebook

**Files:**
- Create: `components/notebooks/scene-button.tsx`
- Modify: `app/(app)/notebooks.tsx`, `components/notebooks/desk-book.tsx`, `i18n/notebooks-{tr,en}.ts`

**Interfaces:**
- Consumes: `ActionSheet` from `components/panel/primitives.tsx`.
- Produces: `SceneButton({ label, onPress, disabled?, children })`, the 44 dp round paper button every notebook screen uses; `DeskBook` with `onMenu: () => void` in place of `onEdit` and `onDelete`.

Copy: `deskMenu` "{title} seçenekleri" / "Options for {title}". The sheet's rows reuse `edit` and `delete`. `deskEdit` and `deskDelete` go. `deskFirst` "İlk defterini aç, ilk sayfayı sen başlat!" / "Open your first notebook and start page one!"

- [ ] **Step 1:** Remove `MentorshipStackBar`. The scene starts at the top of the screen: wall height, grid, window and Puhu keep their web numbers and move down by `max(0, insets.top - 24)` so the status bar never covers the title. `SceneButton` back at left 16, top `insets.top + 8`; it stays put while the desk scrolls.
- [ ] **Step 2:** Title in `Fraunces_Notebook` 34 / 36, subtitle 14 / 600 (max 224 wide), quota chip on the right above the first row. Large text pushes Puhu and the grid down as today (`lift`).
- [ ] **Step 3:** ⋯ on custom books opens `ActionSheet` with "Kapağı düzenle" and "Defteri sil" (danger); delete keeps `ConfirmDialog`. A delete or an edit opens only after the sheet has slid away (iOS opens the next modal only then).
- [ ] **Step 4:** Without a custom notebook one energetic line stands under the books (`deskFirst`); loading keeps the book outlines.
- [ ] **Step 5: Check** typecheck, lint, test; on the emulator: open, back, ⋯ → edit, ⋯ → delete → cancel, quota full → paywall sheet, a long list that scrolls.

### Task 4: The cover form as the canvas draws it

**Files:**
- Modify: `components/notebooks/notebook-cover-form.tsx`, `components/notebooks/notebook-book.tsx` (export `COVER_HEX`), `i18n/notebooks-{tr,en}.ts`
- Delete: `components/notebooks/notebook-cover.tsx`

**Interfaces:**
- Consumes: `NotebookBook`, `bookFace`, `FormSheet` with `footer`, `Chip`.
- Produces: `NotebookCoverForm` with unchanged props.

Layout: live `NotebookBook` preview (108 wide on a wood patch, radius 18) beside name and subject; "Kapak rengi" six 44 dp swatches in a radio group, each named; "Kapak dokusu" four chips; the button in the sheet's footer: "Defter oluştur" for a new one, "Kaydet" when editing. Subject is a button that opens the list inside the sheet, not a wall of chips. Deleting moves to the ⋯ sheet, so the form loses its delete button and its dialog.

- [ ] **Step 1:** Build the layout above. The sheet's title is `deskCreate` "Yeni defter" or `edit`.
- [ ] **Step 2:** At a font scale of 1.3 or more, or under 350 dp of width, preview and fields stack instead of sitting side by side.
- [ ] **Step 3: Check** typecheck, lint, test; emulator: create, edit, empty name (button off), a 60-letter name, 200 % system font on 360 dp.

### Stop 1 check

- [ ] Emulator captures at 390 and 360 dp, day and night, next to the web's phone layout. Show the owner; note which files belong to the stop.

---

## Stop 2 · Kapak and İçindekiler

### Task 5: The open notebook's frame and its cover

**Files:**
- Create: `components/notebooks/book-scene.tsx`
- Modify: `app/(app)/notebook.tsx`, `components/notebooks/notebook-closed-cover.tsx`, `components/notebooks/notebook-pager.tsx`, `lib/notebooks-view.ts`, `i18n/notebooks-{tr,en}.ts`
- Test: `lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `BookScene({ title, backdrop: "room" | "wood", onBack, status?, onRetry?, actions?, children, pager, dock? })`; `NotebookPager` with `onLabel?: () => void`; `fitPage(space: { width: number; height: number }): { width: number; height: number }`; `bookBackStep(state: { panel: boolean; drawing: boolean; selected: boolean }): "closePanel" | "stopDrawing" | "deselect" | "leave"`.

- [ ] **Step 1: Failing tests**

```ts
test("a page always fits its space and keeps the A4 shape", () => {
  assert.deepEqual(fitPage({ width: 366, height: 600 }), { width: 366, height: 517 });
  assert.deepEqual(fitPage({ width: 336, height: 400 }), { width: 283, height: 400 });
});
test("back peels one layer at a time, then leaves", () => {
  assert.equal(bookBackStep({ panel: true, drawing: true, selected: true }), "closePanel");
  assert.equal(bookBackStep({ panel: false, drawing: true, selected: true }), "stopDrawing");
  assert.equal(bookBackStep({ panel: false, drawing: false, selected: true }), "deselect");
  assert.equal(bookBackStep({ panel: false, drawing: false, selected: false }), "leave");
});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement both functions and `BookScene`: blurred picture from `notebookArt`, `SceneButton` back, title pill on one line with an ellipsis, `actions` on the right.
- [ ] **Step 4:** Cover on the blurred room, due chip above, pager below. Tapping the pager's label opens İçindekiler (`accessibilityRole="button"`, label `contents`). Deep links that open a sheet start on page 1 instead of the contents.
- [ ] **Step 5:** Run tests → PASS; emulator: cover → contents → page → back; a long title at 200 % font on 360 dp.

### Task 6: İçindekiler as a notebook page

**Files:**
- Create: `components/notebooks/notebook-paper.tsx`, `components/notebooks/notebook-contents.tsx`
- Modify: `app/(app)/notebook.tsx`, `lib/notebooks-view.ts`, `i18n/notebooks-{tr,en}.ts`
- Test: `lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `NotebookPaper({ paper, width, height, children })`, with spiral, margin line and ruling drawn from the web's numbers (`LINE_STEP` 3.4 %, spiral 7 %, margin line 11 %); `contentsRow(page: NotebookContentsPageDto, t): { title: string; due: number; number: number; dot: string }`.

- [ ] **Step 1: Failing test**

```ts
test("a contents row is named by its note, topic, subject, then its number", () => {
  assert.equal(contentsRow({ ...page, noteTitle: "Problemler", topicName: "Bölme" }, t).title, "Problemler");
  assert.equal(contentsRow({ ...page, topicName: "Bölme", subjectName: "Matematik" }, t).title, "Bölme");
  assert.equal(contentsRow({ ...page, subjectName: "Matematik" }, t).title, "Matematik");
  assert.equal(contentsRow({ ...page, pageIndex: 4 }, t).title, "Sayfa 5");
});
```

- [ ] **Step 2:** Run → FAIL, implement, run → PASS.
- [ ] **Step 3:** Rows at least 44 dp: dot (`tapeColor`, grey without a subject), Caveat title, due badge, dotted leader, number; a long list is a `FlatList` inside the paper. Under the page the due chip and "Sayfa ekle" (page quota → paywall, as today). Loading shows the empty ruled page; errors sit on the paper with "Tekrar dene".
- [ ] **Step 4:** Emulator: 0, 2 and 60 pages. "Yanlışlarım" and "Tekrar kartları" stay reachable as two small buttons until the dock exists (Task 12 removes them).

### Stop 2 check

- [ ] Captures as in stop 1, plus links from analysis and notifications. Show the owner.

---

## Stop 3 · Sayfa and tools

### Task 7: Pens and placement move to core

**Files:**
- Create: `packages/core/src/notebook-pen.ts` + spec, `packages/core/src/notebook-layout.ts` + spec
- Modify: `packages/core/package.json` (`"./notebook-*"` export, `perfect-freehand ^1.2.3`), `apps/web/package.json` (dependency goes), every web importer of `@/lib/notebook-ink` and `@/lib/notebook-layout`
- Delete: `apps/web/src/lib/notebook-ink.ts`, `notebook-layout.ts` and their specs

**Interfaces:**
- Produces: `@mentor/core/notebook-pen`: `INK_TOOLS`, `INK_PALETTE`, `INK_TOOL_ORDER`, `INK_SIZE_MIN`, `INK_SIZE_MAX`, `INK_DEFAULT_COLOR`, `INK_DEFAULT_TOOL`, `InkToolId`, `strokeToPath(stroke)`, `nibOutline`, `simplifyPoints`, `finalizeStroke(points)`; `@mentor/core/notebook-layout`: `entryCardSize`, `entrySlot`, `topZ`, `centredAt`, `createStickerItem(id, asset, items)`, `createNoteItem(id, text, items)` (the id comes from the caller, as in `board-document`).

- [ ] **Step 1:** Move the specs to `packages/core/src` (`node:test`, same assertions); run `pnpm --filter @mentor/core test` → FAIL.
- [ ] **Step 2:** Move the code, build core, rewire the web, delete the old files.
- [ ] **Step 3:** `pnpm --filter @mentor/core test`, `pnpm --filter @mentor/web typecheck`, `lint`, `test`, then `e2e/notebook.spec.ts` and `notebooks.spec.ts` → PASS. The API build still passes (`pnpm turbo build --filter=@mentor/api`).

### Task 8: One page reducer, with the limits

**Files:**
- Create: `packages/core/src/notebook-page-reducer.ts` + spec (moved from the web's `use-notebook-page.ts`)
- Modify: web `use-notebook-page.ts` (keeps only the hook), web `notebook-shell.tsx`, `use-notebook-page-transfer.ts`, `apps/web/messages/{tr,en}.json`

**Interfaces:**
- Produces: `notebookPageReducer(state: NotebookPageState, action: NotebookPageAction)`, `initialNotebookPageState(doc)`, `pageLimit(doc: NotebookPageDoc, add: { item?: NotebookPageItem; stroke?: NotebookInkStroke }): "entries" | "items" | "strokes" | "points" | null`. `patch` takes `transient?: boolean`, as in `board-reducer`.

Copy: `page_full_entries` "Bu sayfaya 12 kart sığıyor. Kartı başka bir sayfaya koyabilirsin." · `page_full_items` "Bu sayfa doldu. Yeni bir sayfa açabilirsin." · `page_full_ink` "Bu sayfada çizim yeri kalmadı. Yeni bir sayfa açabilirsin."

- [ ] **Step 1: Failing tests** next to the moved ones

```ts
test("the 13th card, 41st item, 201st stroke and 12,001st point are refused", () => {
  assert.equal(pageLimit(pageWith({ entries: 12 }), { item: entry("x") }), "entries");
  assert.equal(pageLimit(pageWith({ notes: 40 }), { item: note("x") }), "items");
  assert.equal(pageLimit(pageWith({ strokes: 200 }), { stroke }), "strokes");
  assert.equal(pageLimit(pageWith({ points: 11_999 }), { stroke: strokeOf(2) }), "points");
  assert.equal(pageLimit(pageWith({ entries: 11 }), { item: entry("x") }), null);
});
test("a refused add changes nothing and leaves no undo step", () => {
  const full = initialNotebookPageState(pageWith({ entries: 12 }));
  assert.equal(notebookPageReducer(full, { type: "add", item: entry("x") }), full);
});
test("a page already over the limit still lets go of a card", () => {
  const over = initialNotebookPageState(pageWith({ entries: 13 }));
  assert.equal(notebookPageReducer(over, { type: "remove", id: over.doc.items[0]!.id }).doc.items.length, 12);
});
```

- [ ] **Step 2:** Run → FAIL, implement, run → PASS.
- [ ] **Step 3:** Web: every add asks `pageLimit` first and shows the line in its existing notice. Playwright case in `notebook.spec.ts`: 12 cards on a page, add one more → the line shows, no `PUT` is refused, the card is in the index.

### Task 9: The collage editor's parts take data

**Files:**
- Modify: `components/vision-board/editor/{editor-dock,editor-panel,layer-bar,layer-options,board-gestures,text-row}.tsx|ts`, `board-editor-screen.tsx`, `lib/board-editor.ts`
- Test: `lib/board-editor.spec.ts`

**Interfaces:**
- Produces: `EditorDock<T extends string>({ tabs: { id: T; label: string; Icon; expands?: boolean }[], active, onPress })`; `LayerBar({ actions: LayerAction[], onDeselect })` with `LayerAction = { id; label; Icon; onPress; selected?; danger? }`; `boardLayerActions(...)` keeps the collage's own list; `hitItem`, `scaleLimits`, `transformItem` generic over `{ id, x, y, width, height, rotation, z, kind, size? }`; `useBoardGestures` with `onDoubleTap: (id: string | null) => void` in place of `onEditText`, and `enabled?: boolean`.

- [ ] **Step 1:** Add a failing test: `hitItem` and `transformItem` accept a notebook `entry` item and keep its ratio.
- [ ] **Step 2:** Make the change; the collage screen passes its present tabs and actions.
- [ ] **Step 3:** Tests → PASS. Emulator: the collage editor before and after look the same; tap, drag, pinch, double tap on a text, front, duplicate, delete.

### Task 10: One saver per open notebook

**Files:**
- Create: `lib/notebook-saver.ts`, `lib/notebook-saver.spec.ts`, `components/notebooks/use-page-saver.ts`

**Interfaces:**
- Produces: `createPageSaver({ put, onSaved, delayMs = 900 })` returning `{ open(page, server): NotebookPageDoc; change(page, doc): void; flush(): Promise<boolean>; retry(): Promise<boolean>; discard(): void; snapshot(): "saved" | "saving" | "error"; subscribe(fn): () => void }`; `usePageSaver(bookId)` → the saver plus `status`, saving on background (`AppState`) and asking on leave (`usePreventRemove`) only when `flush()` came back false.

- [ ] **Step 1: Failing tests** with a fake `put` and `node:test` mock timers

```ts
test("saves once, 900 ms after the last change");
test("turning away saves at once and one save runs at a time");
test("coming back shows the newer local copy, not the server's");      // open(0, old) after change(0, next) → next
test("an older answer never overwrites a newer edit");                 // change during put → saved again with the newer doc
test("a refused save stops until a change or a retry, other pages go on");
test("flush is false only when a page could not be saved");
test("discard drops the unsaved pages");
```

- [ ] **Step 2:** Run → FAIL, implement, run → PASS.

### Task 11: The page as the web draws it

**Files:**
- Create: `components/notebooks/notebook-page.tsx` (with `NotebookLightbox`)
- Modify: `app/(app)/notebook.tsx`
- Delete: `components/notebooks/notebook-canvas.tsx`

**Interfaces:**
- Consumes: Tasks 5–10.
- Produces: `NotebookPage({ doc, entries, width, selectedId, gesture, live, drawing?, onA11yAction })`.

- [ ] **Step 1:** Items in z order on `NotebookPaper`: entry cards as the canvas shows them (error type chip, topic, note in Caveat, reviews; photo cards keep the photo's ratio), notes and stickers through `BoardItemArt`, photos framed. A card whose entry is gone shows a quiet placeholder that can be removed.
- [ ] **Step 2:** Ink as one `Path` per stroke from `strokeToPath`, memoised per stroke; the highlighter multiplies (`mixBlendMode`), or stays plainly translucent where the system cannot.
- [ ] **Step 3:** `fitPage` decides the size from the space between bar and pager. Spoken names: "Not: …", "Soru kartı: {topic}, bugün tekrar"; actions move, enlarge, shrink, turn.
- [ ] **Step 4:** Emulator: a page made on the web looks the same on the phone and the other way round.

### Task 12: Dock, panels, layer bar, notes

**Files:**
- Create: `components/notebooks/page-tools.tsx`
- Modify: `app/(app)/notebook.tsx`, `lib/notebooks-view.ts`, `i18n/notebooks-{tr,en}.ts`
- Delete: `notebook-page-editor.tsx`, `notebook-layer-tools.tsx`, `notebook-frame.tsx`
- Test: `lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `dockTools(kind: "MISTAKE" | "CUSTOM"): DockTool[]`; `layerTools(kind: NotebookPageItem["kind"]): LayerToolId[]`.

- [ ] **Step 1: Failing test**

```ts
test("tools per notebook and per thing on the page", () => {
  assert.deepEqual(dockTools("MISTAKE"), ["add", "index", "sticker", "paper", "draw", "note"]);
  assert.deepEqual(dockTools("CUSTOM"), ["photo", "sticker", "paper", "draw", "note"]);
  assert.deepEqual(layerTools("text"), ["edit", "font", "color", "front", "remove"]);
  assert.deepEqual(layerTools("entry"), ["study", "front", "remove"]);
  assert.deepEqual(layerTools("image"), ["enlarge", "front", "remove"]);
  assert.deepEqual(layerTools("sticker"), ["duplicate", "front", "remove"]);
});
```

- [ ] **Step 2:** Run → FAIL, implement, run → PASS.
- [ ] **Step 3:** Wire it up: double tap opens a note for writing, a card for review, a photo large; sticker and paper panels with the page scaled above them; photo upload with the quota paywall; "Not" adds a note and opens `TextRow`, an empty one is removed and never enters the history; undo and redo in the top bar; the pill's three states; "Sil" on a card asks `entry_remove_from_page` or `entry_delete`. "Ekle" and "Ara" open today's sheet until stop 4.
- [ ] **Step 4:** Delete `itemPlacement`, `newWriting`, `appendStroke`, `editNotebookInk`, `replacePageItem`, `strokeCoordinates` and their tests from `notebooks-view`.
- [ ] **Step 5:** Emulator: every tool, each limit line, airplane mode during an edit, kill and reopen.

### Task 13: Çiz

**Files:**
- Create: `components/notebooks/pen-tray.tsx`, `components/notebooks/use-ink-draw.ts`
- Modify: `components/notebooks/notebook-page.tsx`, `app/(app)/notebook.tsx`, i18n

**Interfaces:**
- Consumes: `finalizeStroke`, `strokeToPath`, `hitStroke`, `ERASER_RADIUS`.
- Produces: `useInkDraw({ scale, tool, color, size, opacity, onStroke, onErase })` → `{ gesture, livePath: SharedValue<string> }`.

- [ ] **Step 1:** The running stroke is a plain line through the raw points, built on the UI thread (animated `d`); the finished one goes through `finalizeStroke` and the shared engine. One erase gesture is one undo step.
- [ ] **Step 2:** Tray: undo, redo, width and opacity, colours, "Bitir"; seven pens and the eraser in the web's order, each named; settings per pen live as long as the notebook is open.
- [ ] **Step 3:** Emulator: 150 strokes on a page, then draw on: measure with the performance monitor, no dropped touch. Compare all eight tools with the web on the same page.

### Stop 3 check

- [ ] Web notebook e2e, collage editor, captures. Show the owner, with the iPhone list (safe area, keyboard row, two fingers).

---

## Stop 4 · Yanlışlarım, Yeni yanlış, Tekrar

### Task 14: The deck's rules move to core

**Files:** `packages/core/src/notebook-review-deck.ts` + spec (moved from `apps/web/src/lib`), web importers, old files deleted.

**Interfaces:**
- Produces: `swipeVerdict`, `SWIPE_THRESHOLD_PX`, `SWIPE_VELOCITY_PX_PER_S`, `SWIPE_FLICK_MIN_PX`, `nextUnansweredIndex`, `bySubject`, `reviewFeedback`, `nearestReturnDays`.

- [ ] Same steps as Task 7: specs first → FAIL, move → PASS, web typecheck, test and notebook e2e.

### Task 15: Yanlışlarım

**Files:**
- Create: `components/notebooks/mistake-list-sheet.tsx`
- Modify: `app/(app)/notebook.tsx`, `lib/notebooks-view.ts`, i18n
- Test: `lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `MistakeListSheet({ book, scope, subjects, onPage: ReadonlySet<string>, onOpen, onStudy(ids), onPlace(entry), onAdd, onClose })`; `matchesEntry(entry: NotebookEntryDto, query: string, locale: string): boolean`; `activeFilters(scope): FilterChip[]`.

- [ ] **Step 1: Failing tests:** `matchesEntry` finds "İŞÇİ" with "işçi" and looks in topic, subject, note and error type; `activeFilters` gives a removable chip for `mockExamId` and `examId`.
- [ ] **Step 2:** Implement; chips Ders (with topics), Durum, Hata tipi; checkboxes → "Seçilen {n} kartı çalış"; "Sayfaya koy" hidden when the card is on the page, and `pageLimit` answers when the page is full; pages of 20; "Temizle" on an empty filtered list.
- [ ] **Step 3:** Tests → PASS; emulator with 0, 5 and 45 cards, and the link from analysis with an exam filter.

### Task 16: Yeni yanlış

**Files:**
- Create: `components/notebooks/mistake-add-sheet.tsx`
- Modify: `components/analysis/mistake-entry-forms.tsx` (look only), `app/(app)/notebook.tsx`, i18n

**Interfaces:**
- Consumes: `EntryPhotoField`, `AddDraft`, `entrySlot`, `pageLimit`.
- Produces: `MistakeAddSheet({ examId, subjects, scope, draft?, photoLimit, onPhotoLimit?, onSaved(entry, aspect), onClose })`.

- [ ] **Step 1:** Fields in the canvas's order; the error type starts unchosen and the button says what is missing; solution photo and note folded; draft parking and one upload at a time stay.
- [ ] **Step 2:** On save the card goes to `entrySlot` on the open page, or stays in the notebook with the limit line; a toast says the return day ("{days} gün sonra tekrar destende karşına çıkacak.").
- [ ] **Step 3:** Emulator: with and without a photo, a trip to the paywall and back, a full page, no connection.

### Task 17: Tekrar, card detail and removal

**Files:**
- Create: `components/notebooks/review-deck.tsx`, `lib/review-session.ts` + spec
- Modify: `app/(app)/notebook.tsx`, i18n
- Delete: `notebook-fan.tsx`, `components/analysis/mistake-notebook-view.tsx`

**Interfaces:**
- Produces: `ReviewDeck({ entries, single?, focus?, onAnswered, onEdit, onClose })`; `createAnswerRequest(previous, entryId, solved, newId): { id; solved; reviewId }`.

- [ ] **Step 1: Failing test**

```ts
test("the same answer after a failure keeps its review id, a changed one gets a new id", () => {
  const first = createAnswerRequest(null, "a", true, () => "r1");
  assert.equal(createAnswerRequest(first, "a", true, () => "r2").reviewId, "r1");
  assert.equal(createAnswerRequest(first, "a", false, () => "r2").reviewId, "r2");
  assert.equal(createAnswerRequest(first, "b", true, () => "r2").reviewId, "r2");
});
```

- [ ] **Step 2:** Run → FAIL, implement, run → PASS.
- [ ] **Step 3:** The deck from the canvas: counter, flip (cross-fade with reduced motion), swipe with `swipeVerdict`, "Takıldım" and "Çözdüm", arrows, feedback line, "Toplulukta sor" with `NotebookAskPanel`, card list, end screen. One card alone adds "Düzenle". A failed answer keeps the card, says so, and can be pressed again. Closing a focus review returns to analysis.
- [ ] **Step 4:** Emulator: 4 cards, all answered; one missed twice; a link to one card; airplane mode on an answer.

### Stop 4 check

- [ ] Captures and the analysis, notification and panel links. Show the owner.

---

## Task 18: Full pass

- [ ] 360 and 411 dp, day and night, TR and EN, 200 % text, TalkBack order and names, reduced motion, slow and no connection. `python .claude/skills/mobile-design/scripts/mobile_audit.py apps/mobile/src/components/notebooks`, findings judged one by one.
- [ ] `typecheck`, `lint`, `test` for `core`, `web`, `mobile`; web notebook e2e; `pnpm turbo build --filter=@mentor/api`.
- [ ] `docs/standards/mobile.md`: baked textures (when to re-run the script), the scene frame, the saver. `docs/features/coaching.md`: the mobile notebook's behaviour and the page limits.
- [ ] Leave the tree uncommitted, list the files per stop for the owner, stop the emulator, Metro and web server started for this work.
