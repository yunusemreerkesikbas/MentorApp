# Mobile collage editor redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the chip-soup mobile "Kolajı düzenle" screen with a fixed board + 5-tab dock + non-modal panel editor, with finger gestures, undo/redo, a keyboard text row and a board/wallpaper share sheet.

**Architecture:** The web's pure board reducer moves to `@mentor/core` and drives both editors. Pure maths (hit test, gesture transform, wallpaper geometry, sticker groups, seed/drop spots) lives in `@mentor/core` or `apps/mobile/src/lib` with `node:test` specs. The mobile UI is rebuilt as small components under `apps/mobile/src/components/vision-board/editor/`; the read-only `BoardStage` keeps serving the goal form, panel card and share preview.

**Tech Stack:** Expo SDK 58, React Native, react-native-gesture-handler 3 hook API (`usePanGesture`, `usePinchGesture`, `useRotationGesture`, `useTapGesture`, `useSimultaneousGestures`, `useExclusiveGestures`, `useCompetingGestures`), Reanimated 4, react-native-view-shot, expo-sharing, `@solar-icons/react-native` (linear), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-11-mobile-vision-board-editor-design.md` · canvas https://claude.ai/artifact/QKkKXWKrkdXPGuni6TA7ME

## Global Constraints

- No new dependency. No `@expo/ui`. Icons from `@solar-icons/react-native/linear/<name>` (verified: `gallery-add`, `camera-add`, `text-square`, `sticker-smile-square`, `widget-2`, `layers-minimalistic`, `undo-left`, `undo-right`, `share`, `close-circle`, `pen-2`, `text-field-focus`, `palette`, `frame`, `waterdrop`, `copy`, `trash-bin-trash`, `text-bold`, `text-italic`, `align-left`, `align-horizontal-center`, `align-right`, `users-group-rounded`, `alt-arrow-left`).
- Do not commit. The owner commits. Work stays uncommitted on the current branch (`master`). The checkout holds other sessions' uncommitted work: touch only files named in this plan; never stage, stash, revert or format anything else.
- Every new string goes into both `apps/mobile/src/i18n/vision-tr.ts` and `vision-en.ts` (the i18n parity spec fails otherwise). TR never says "AI". Puhu register (energetic) only in the welcome card; errors in the calm Companion register.
- Colours from `useThemeTokens().palette` only (no hex in components) except the board's own art and the wallpaper wall `#f0edec`, cord `#8a6a45`, nail `#9a7440` (web `board-export.ts` values).
- Every tappable thing: `accessibilityRole="button"`, `accessibilityLabel`, at least `touchTargets.min` (44 dp) square. Reduced motion (`useReducedMotion`) skips springs.
- Documents written by gestures must pass `visionBoardDocSchema`: `width`/`height` 8…5000, `x`/`y` −5000…5000, text `size` 12…160, `rotation` −180…180, `opacity` 0…1, `z` int 0…999, text 1…280 chars after trim.
- Component files under ~250 lines (`docs/standards/mobile.md`).
- Test commands: `pnpm --filter @mentor/core build && pnpm --filter @mentor/core test`, `pnpm --filter @mentor/mobile test`, `pnpm --filter @mentor/mobile typecheck`, `pnpm --filter @mentor/mobile lint`, web `pnpm --filter @mentor/web exec vitest run "src/app/[locale]/(app)/vision-board"` + `pnpm --filter @mentor/web typecheck`. Mobile specs import `@mentor/core` from `dist`, so build core first.

## Review Focus

1. **Gesture leaves the schema** — a pinch to tiny/huge or a 400° twist must clamp, never produce a board autosave rejects (test in Task 4: `transformItem` clamps).
2. **Undo after load** — the first undo on a freshly opened board must do nothing (web bug fixed by `load`; Task 5 test: `canUndo` false after open, seeded board included).
3. **Emptied text** — deleting every character then "Bitti" must remove the layer, not save `""` (Task 4 test: `finishTextEdit`).
4. **Covered item** — an item hidden under a bigger one stays reachable: the hit test picks the top z and the Pano panel's layer list selects any item (Task 4 test: `hitItem` respects z and rotation).
5. **Share while a photo is still loading** — "Resmi paylaş" stays disabled until the preview reports `ready`; on `unavailable` it shows retry (Task 9 QA step; reuses `BoardStage.onStatusChange`).

---

### Task 1: Board reducer + duplicate in `@mentor/core`

**Files:**
- Create: `packages/core/src/board-reducer.ts`, `packages/core/src/board-reducer.spec.ts`
- Modify: `packages/core/src/board-document.ts` (add `duplicateItem`, export `nextZ`)
- Modify: `apps/web/src/app/[locale]/(app)/vision-board/board/_components/use-board-reducer.ts` (import + re-export from core; keep `useBoardReducer` hook)
- Modify: `apps/web/src/app/[locale]/(app)/vision-board/board/_components/board-editor-shell.tsx:62-66,164-173` (drop local `nextZ`; `duplicateSelected` uses `duplicateItem`)

**Interfaces:**
- Produces: `@mentor/core/board-reducer` → `BoardState`, `BoardAction`, `boardReducer(state, action): BoardState`, `initialBoardState(doc, dirty?): BoardState`, `HISTORY_LIMIT = 30` — moved verbatim from the web file (no behaviour change).
- Produces: `@mentor/core/board-document` → `nextZ(items): number`, `duplicateItem(item: VisionBoardItem, id: string, items: readonly VisionBoardItem[]): VisionBoardItem` (offset `x + 40`, `y + 40`, `z = nextZ(items)`, drops `source`).

- [ ] **Step 1: Write the failing core spec** (`board-reducer.spec.ts`, `node:test` like `plan-calendar.spec.ts`)
  - `undo restores the document before a patch` — add text, patch `{ x: 10 }`, undo → `doc.items[0].x` equals the created x; `future.length === 1`.
  - `load clears history` — after `{ type: "load", doc }`: `past.length === 0`, `dirty === false`.
  - `transient patch does not grow history` — two transient patches → `past.length` unchanged.
  - `duplicateItem offsets by 40, lands on top and forgets the goal marker` — on a seeded goal text: `x + 40`, `y + 40`, `z === nextZ(items)`, `source === undefined`, new `id`.
- [ ] **Step 2:** `pnpm --filter @mentor/core build && pnpm --filter @mentor/core test` → FAIL (module missing).
- [ ] **Step 3:** Move `HISTORY_LIMIT`, `BoardState`, `BoardAction`, `commit`, `mapItems`, `boardReducer`, `initialBoardState` into `board-reducer.ts` unchanged; add `duplicateItem` + export `nextZ`. Web `use-board-reducer.ts`: `export { boardReducer, initialBoardState, type BoardState, type BoardAction } from "@mentor/core/board-reducer";` and keep only the hook.
- [ ] **Step 4:** Core tests PASS; web `vitest run "src/app/[locale]/(app)/vision-board"` PASS unchanged; web typecheck PASS.

### Task 2: Seeded title fits, new items find a free spot

**Files:**
- Modify: `packages/core/src/board-document.ts` (`createSeedItems`, `dropPosition`)
- Create: `packages/core/src/board-document.spec.ts`

**Interfaces:**
- Produces: same exports, new geometry. `dropPosition` stays private; `createImageItem` / `createTextItem` / `createStickerItem` call it as today.

- [ ] **Step 1: Write failing tests**
  - `seeded title has room for two lines` — `createSeedItems("Yazılım & Bilişim", "İstanbul Kent Üniversitesi · İstanbul")`: title `width === 1200`, `x === 210`, `height >= Math.ceil(72 * 1.2 * 2)` (173), subtitle `width === 1200`, `y >= title.y + title.height` (no overlap).
  - `a sticker dropped on a seeded board avoids the goal lines` — `createStickerItem(id, "GRADCAP", seed)` → `{ x: 720, y: 180 }`.
  - `drop falls back to the old stagger when every spot is taken` — nine 600×400 items at `x ∈ {0, 540, 1080}`, `y ∈ {0, 360, 720}` → sticker at `{ x: 804, y: 534 }` (`720 + 28*(9%6)`, `450 + 28*(9%6)`).
- [ ] **Step 2:** Run core tests → FAIL.
- [ ] **Step 3:** `createSeedItems`: title `{ width: 1200, height: 173, x: 210, y: 380, size: 72 }`, subtitle `{ width: 1200, height: 87, x: 210, y: 570, size: 36, bold: false }` (the pair stays centred on the canvas; the band above `y 380` is free for the first sticker). `dropPosition(items, size)`: candidate centres in this order — `(W/2,H/2)`, `(W/2,H*0.25)`, `(W/2,H*0.75)`, `(W*0.2,H/2)`, `(W*0.8,H/2)`, `(W*0.2,H*0.25)`, `(W*0.8,H*0.25)`, `(W*0.2,H*0.75)`, `(W*0.8,H*0.75)`; top-left = centre − size/2, clamped inside the canvas; first candidate whose axis-aligned box overlaps no item's `x,y,width,height` box wins; else the current stagger. Comment: `// ponytail: axis-aligned boxes, rotation ignored`.
- [ ] **Step 4:** Core tests PASS; web board specs still PASS (re-run Task 1 command; fix any spec that pinned the old seed numbers by updating its expected values, not the code).

### Task 3: Sticker groups

**Files:**
- Modify: `packages/core/src/board-stickers.ts`
- Create: `packages/core/src/board-stickers.spec.ts`

**Interfaces:**
- Produces: `type StickerGroupId = "puhu" | "paper" | "shapes" | "scenes" | "objects"`; `STICKER_GROUPS: readonly { id: StickerGroupId; stickers: readonly VisionSticker[] }[]` in that order.

- [ ] **Step 1: Failing tests** — `every sticker is in exactly one group` (flattened set equals `VISION_STICKERS`, no duplicates); `group sizes` → `{ puhu: 15, paper: 22, shapes: 19, scenes: 13, objects: 8 }`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** puhu = `PUHU_IMAGES` keys + `MASCOT_*`; paper = `STATIONERY_IMAGES` keys; shapes = `SHAPES` keys + `STAR_OUTLINE_1, STAR_OUTLINE_2, SPARKLE_CROSS, SPARKLE_DASH, RAINBOW_SQUIGGLE, HEART_LOVE`; scenes = the rest of `SCENE_IMAGES` + `SCENE2_IMAGES`; objects = `AESTHETIC_IMAGES`.
- [ ] **Step 4:** Core tests PASS.

### Task 4: Mobile editor maths (`src/lib`)

**Files:**
- Create: `apps/mobile/src/lib/board-editor.ts`, `apps/mobile/src/lib/board-editor.spec.ts`

**Interfaces:**
- Produces:
  - `type Point = { x: number; y: number }` (canvas units)
  - `hitItem(items: readonly VisionBoardItem[], point: Point): string | null` — topmost `z` whose rotated box contains the point.
  - `type GestureDelta = { dx: number; dy: number; scale: number; rotation: number }` (canvas units, degrees)
  - `transformItem(item: VisionBoardItem, delta: GestureDelta): VisionBoardItem` — scales around the centre; text `size` scales too; scale clamped so `width`/`height` stay 8…5000 and text `size` 12…160; `x`/`y` rounded and clamped ±5000; rotation through `normalizeRotation`.
  - `normalizeRotation(deg: number): number` → `[-180, 180)`.
  - `A11Y_STEP = { scale: 1.1, rotation: 15 }`.
  - `finishTextEdit(id: string, current: string, original: string): BoardAction | null` — `current` is what the field holds (already patched onto the board live), `original` the text when the row opened. `current.trim() === ""` → `{ type: "remove", id }`; `current.trim() === original` → `null` when `current === original`, else `{ type: "patch", id, patch: { text: original }, transient: true }`; otherwise `{ type: "patch", id, patch: { text: current.trim(), source: undefined }, transient: true }` (transient: the history step was taken when the row opened).
  - `boardIsEmpty(doc: VisionBoardDoc): boolean` — true when every item is a `source: "goal"` text.
  - `type BackStep = "closePanel" | "deselect" | "leave"`; `editorBackStep(s: { panelOpen: boolean; selectedId: string | null }): BackStep`.
  - `wallpaperGeometry(width: number, frameEdge: number)` → `{ height, board: { x, y, width, height }, nail: Point, cordLeft: Point, cordRight: Point }`; `height = width * 2532 / 1170`; board width `0.856 * width`, top `0.38 * height`, nail `0.07 * height` above, cord ends `0.19` in from each side at `board.y + board.height * 0.02`; framed height ratio `= (1 - 2*frameEdge) * 1080/1620 + 2*frameEdge` (mirror `BoardStage`'s aspect). Comment points at web `board-export-layout.ts` `wallpaperLayout`.
- [ ] **Step 1: Failing tests**
  - `hitItem picks the top z` (two overlapping boxes); `hitItem respects rotation` (a 90°-rotated 400×100 box contains `(cx, cy+150)` and not `(cx+150, cy)`); empty spot → `null`.
  - `transformItem clamps a huge pinch` — `createTextItem` defaults (520×120, size 48): `scale: 10` → `size === 160`, `width === 1733`, `height === 400`; `scale: 0.01` → `size === 12`, `width === 130`, `height === 30`.
  - `transformItem keeps the centre` — `scale 2, dx 0, dy 0` → centre unchanged.
  - `normalizeRotation(400) === 40`, `(-190) === 170`, `(180) === -180`.
  - `finishTextEdit` — `("id", "   ", "Hedef")` → remove; `("id", "Hedef", "Hedef")` → `null`; `("id", "Hedef ", "Hedef")` → transient patch `{ text: "Hedef" }`; `("id", " Yeni ", "Hedef")` → transient patch `{ text: "Yeni", source: undefined }`.
  - `boardIsEmpty(seeded) === true`, with a sticker → `false`.
  - `editorBackStep` — panel open → `closePanel`; selection → `deselect`; neither → `leave`.
  - `wallpaperGeometry(1170, 0.048)` → `height === 2532`, `board.x === (1170 - 1001.52)/2`, `nail.y === board.y - 0.07*2532`.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → FAIL.
- [ ] **Step 3:** Implement in `board-editor.ts` (no React imports).
- [ ] **Step 4:** Mobile tests PASS.

### Task 5: Editor shell — hook, top bar, board, ledge, welcome, dock, Görsel panel

**Files:**
- Modify: `apps/mobile/src/components/vision-board/use-board-draft.ts` (drive `boardReducer`)
- Create: `apps/mobile/src/components/vision-board/editor/board-editor-screen.tsx` (layout + state wiring)
- Create: `.../editor/editor-top-bar.tsx`, `.../editor/editor-dock.tsx`, `.../editor/editor-panel.tsx` (non-modal container), `.../editor/image-panel.tsx`, `.../editor/welcome-card.tsx`, `.../editor/draft-ledge.tsx`
- Modify: `apps/mobile/src/app/(app)/vision-board/board.tsx` (data → full-screen `BoardEditorScreen`; pending/error/no-goal stay in `VisionScreen`)
- Delete: `apps/mobile/src/components/vision-board/board-editor.tsx` (photo pick/upload/template-slot logic moves to `image-panel.tsx` / a `useBoardPhoto` hook inside it)
- Modify: `vision-tr.ts`, `vision-en.ts`

**Interfaces:**
- Consumes: Task 1 reducer, Task 4 `boardIsEmpty`, `editorBackStep`.
- Produces: `useBoardDraft(vision, uploading, sharing)` → `{ state: BoardState, dispatch(action: BoardAction): void, insert(item: VisionBoardItem): boolean, canUndo, canRedo, dirty, saving, error, retry(): void, publish(): void }`. `dirty = savedDoc !== state.doc` (reference, as today); `dispatch` clears `error`; `insert` validates `{...doc, items:[...items, item]}` with `visionBoardDocSchema` and returns `false` on limit; `publish` = `setStatus PUBLISHED` then immediate persist. Initial state via `initialBoardState(openBoard(vision))` so undo has nothing on open. Autosave 2 s, `usePreventRemove` dialog unchanged.
- Produces: `type EditorTab = "image" | "text" | "sticker" | "template" | "board"`; `EditorPanel({ title, onClose, children })`; `EditorDock({ active: EditorTab | null, onPress(tab) })`.

- [ ] **Step 1: Guard test** — in `board-editor.spec.ts`: `opening a seeded board leaves nothing to undo` → `initialBoardState(openBoard(vision)).past.length === 0` and an `undo` on it returns the same state object (minimal `VisionDto` fixture with `board: null`). It passes once Task 1 is built; it pins Review Focus 2 so the hook below must start from `initialBoardState`, never from `replace`.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → PASS.
- [ ] **Step 3:** Build the shell to canvas screen 1:
  - Root: `View flex:1 bg palette.bg`, `KeyboardAvoidingView behavior="padding"` on both platforms (edge-to-edge Android does not resize; same as `plan-puhu-action.tsx:279`).
  - Top bar (safe-area top): back (`router.back`), undo, redo (disabled at 35 % opacity when `!canUndo`/`!canRedo`), flex spacer, status pill (`saving || dirty` → dot `ctaPlayBg` + `t("saving")`; `error` → pressable pill `t("retry")` in `danger`; else check + `t("saved")`), share button (opens Task 9 sheet; hidden until Task 9 lands).
  - Board: `BoardStage` with margins `space.md`, never inside a ScrollView.
  - Under the board: `DraftLedge` when `doc.status === "DRAFT"` (`t("draftLedge")` + small button `t("publishBoard")` → `publish()`); `WelcomeCard` when `boardIsEmpty(doc) && !panel && !selectedId` (Puhu `puhu-happy` asset already bundled, `t("welcomeTitle")`, `t("welcomeBody")`, play CTA `t("welcomeCta")` → opens image panel).
  - Dock: floating row, radius `radii.card`, 5 tabs icon + label (`navImage`…`navBoard`); active tab `playSelected` fill, `ctaPlayBg` ring, `playSelectedInk` ink. Tapping the active tab closes the panel.
  - Panel: absolutely positioned above the dock, top edge never above the ledge (height = `min(windowHeight * 0.5, spaceBelowBoard)`), slides up 220 ms (none on reduced motion), title row with ✕ (`t("closePanel")`), content `ScrollView`.
  - Image panel: two big buttons `gallery` / `camera` with icons; `busy` spinner; `issue` text (`limit`, `permission`, `format`, `uploadLarge`, `failure`).
  - Android back: `BackHandler` → `editorBackStep`; return `true` unless `leave`.
- [ ] **Step 4:** `pnpm --filter @mentor/mobile test && pnpm --filter @mentor/mobile typecheck && pnpm --filter @mentor/mobile lint` PASS.
- [ ] **Step 5 (device):** Android emulator (memory `mobile-emulator-run-recipe`): open Hedef Panosu → Kolajı düzenle; board fixed, welcome card shows; add a photo from the gallery; undo removes it, redo returns it; status pill goes Kaydediliyor → Kaydedildi; draft ledge publishes; back with pending save shows the dialog.

### Task 6: Çıkartma, Şablon and Pano panels

**Files:**
- Create: `.../editor/sticker-panel.tsx`, `.../editor/template-panel.tsx`, `.../editor/board-panel.tsx`
- Delete: `apps/mobile/src/components/vision-board/board-choices.tsx`
- Modify: `vision-tr.ts`, `vision-en.ts`

**Interfaces:**
- Consumes: `STICKER_GROUPS` (Task 3), `STICKER_ART` + `boardAssetSource` / `BoardItemArt` for thumbnails, `templateSlots`, `applyTemplate`, `BOARD_TEMPLATE_IDS`, `BOARD_COLORS`, `VISION_BOARD_FRAMES`, `VISION_BOARD_TEXTURES`, `BoardSurface`, `useBoardDraft` (Task 5).

- [ ] **Step 1:** Sticker panel (canvas screen 2): horizontal group chip row (`group_*`), tapping scrolls the list to that section; 5-column grid of 56 dp tiles rendering the real art (`BoardItemArt` on a 100×100 virtual item, or `Image` from `boardAssets`); label = existing `sticker_*` / `career_*` key; tap → `insert(createStickerItem(newRequestId(), asset, doc.items))`, close panel, select the new item, `haptics.selection()`.
- [ ] **Step 2:** Template panel: 3-column grid; each tile draws the template's slots as grey rounded rects and the headline bar from `TEMPLATE_HEADLINES` on a 3:2 mini board, name `template_<id>` under it; tap → `dispatch({ type: "replace", doc: applyTemplate(doc, id) })`, remember the id for photo slots (today's `template` state).
- [ ] **Step 3:** Board panel sections: Çerçeve (3 picture tiles drawn with `boardFrames` colours), Doku (6 tiles with `BoardSurface`), Düz renk (`BOARD_COLORS` swatches, labels `color_name_*`), Katmanlar (list, top z first: thumbnail + text or `photos`/`stickers` label; tap selects and closes the panel). Selected tile: 2 dp `ctaPlayBg` ring. Frame/texture/colour use `setFrame` / `setBackground`.
- [ ] **Step 4:** Test + typecheck + lint PASS. Device: add a sticker from each group, apply each template with one photo on the board (photo re-flows, goal text moves), switch frame/texture/colour, select a covered item from Katmanlar.

### Task 7: Gestures, layer bar, option panels, accessibility actions

**Files:**
- Modify: `apps/mobile/src/components/vision-board/board-stage.tsx` (StageItem loses PanResponder; accepts `liveDelta` shared values for the selected item; exposes the inner board's `scale` via `onLayoutScale`)
- Create: `.../editor/board-gestures.tsx` (one `GestureDetector` over the inner board), `.../editor/layer-bar.tsx`, `.../editor/font-panel.tsx`, `.../editor/color-panel.tsx`, `.../editor/frame-panel.tsx`, `.../editor/opacity-panel.tsx`
- Delete: `apps/mobile/src/components/vision-board/layer-styles.tsx`
- Modify: `vision-tr.ts`, `vision-en.ts`

**Interfaces:**
- Consumes: `hitItem`, `transformItem`, `A11Y_STEP` (Task 4), `duplicateItem` (Task 1), reducer actions `select`, `patch`, `remove`, `bringToFront`, `sendToBack`, `add`.
- Produces: `type LayerTool = "edit" | "font" | "color" | "frame" | "opacity"`; `LayerBar({ item, active: LayerTool | null, onTool, onFront, onBack, onDuplicate, onDelete, onDeselect })`.

- [ ] **Step 1:** Gestures (single detector, coordinates `/ scale` into canvas units): tap → `hitItem` → `select` (or `select null` + close panel on empty board) + `haptics.selection()`; double tap → hit text → start text edit (Task 8 hook-up point: `onEditText(id)`); pan starting on an item selects it and moves it; pinch + rotation act on the selected item; pan + pinch + rotation simultaneous, taps exclusive (double before single). During the gesture only Reanimated shared values change (`dx, dy, scale, rotation`); on end one `patch` with `transformItem(item, delta)` (non-transient → exactly one undo step). Selection outline: 2 dp `ctaPlayBg` (canvas), not `accent`.
- [ ] **Step 2:** Layer bar replaces the dock while `selectedId` is set: ✕ `deselect`, divider, horizontal ScrollView of icon + label tools by kind — text: Düzenle, Yazı tipi, Renk, Saydamlık, Öne al, Arkaya al, Kopyala, Sil; image: Çerçeve, Saydamlık, Öne al, Arkaya al, Kopyala, Sil; sticker: Saydamlık, Öne al, Arkaya al, Kopyala, Sil. Sil in `danger`. Kopyala → `add(duplicateItem(item, newRequestId(), items))`. Option tools open `EditorPanel` with: font = 2-column grid of `VISION_TEXT_FONTS` each label rendered in its own family (reuse `boardFont` — export it from `board-item.tsx`) + "Biçim" row (bold, italic, `align_left/center/right` icon buttons); colour = `TEXT_COLORS` swatches; frame = `VISION_IMAGE_FRAMES` tiles; opacity = 25/50/75/100 %. Each option tap = one `patch`. Changing `selectedId` closes the option panel.
- [ ] **Step 3:** Accessibility: each stage item keeps `accessible`, role button, label, `onAccessibilityTap` → select, plus `accessibilityActions` `increment` (`larger`), `decrement` (`smaller`), `rotate` (`rotate`), `delete` (`delete`) mapped to `transformItem` with `A11Y_STEP` / `remove`.
- [ ] **Step 4:** Test + typecheck + lint PASS. Device: drag, pinch and twist a photo; one undo reverts the whole gesture; pinch far out/in stops at the limits; duplicate, front/back, delete; font/colour/opacity on text; TalkBack: select an item from the layer list and use Büyüt/Döndür actions.

### Task 8: Metin tab + keyboard text row

**Files:**
- Create: `.../editor/text-row.tsx`
- Modify: `.../editor/board-editor-screen.tsx`, `.../editor/editor-dock.tsx`, `apps/mobile/src/components/vision-board/use-board-draft.ts` (4th arg `editing: boolean`: autosave waits while the row is open, because a half-typed empty text fails the schema), `vision-tr.ts`, `vision-en.ts`

**Interfaces:**
- Consumes: `finishTextEdit` (Task 4), `createTextItem`, `insert`, `onEditText(id)` from Task 7.
- Produces: `TextRow({ value, onChange, onDone })`.

- [ ] **Step 1:** Metin tab: no panel; `insert(createTextItem(newRequestId(), t("newText"), doc.items))`, select it, open the text row. Double tap / layer-bar Düzenle open the row for an existing text.
- [ ] **Step 2:** Text row (canvas screen 4): white bar, top border, `TextInput` (autoFocus, `selectTextOnFocus` when the text is `t("newText")`, `maxLength 280`, `multiline`, `blurOnSubmit={false}`, 16 sp, `bg` fill, `ctaPlayBg` 1.5 dp border, radius 14) + play button `t("done")`. Opening the row on an existing text dispatches `checkpoint` (a text just added by the Metin tab skips it: the `add` is its step), so the whole edit is one undo step. Each keystroke → `patch { text: raw }` with `transient: true`. "Bitti", tapping the board or the keyboard closing → `finishTextEdit(id, raw, original)` → dispatch the result if not `null`; hide row; dock or layer bar returns. Dock and panel are hidden while the row is open.
- [ ] **Step 3:** Test + typecheck + lint PASS. Device, Android and iPhone: row sits right on the keyboard, board stays visible, typing updates the board live, return adds a line, emptying + Bitti removes the layer, one undo reverts the edit.

### Task 9: Share sheet (board / wallpaper / community)

**Files:**
- Create: `.../editor/share-sheet.tsx`, `.../editor/wallpaper-preview.tsx`
- Modify: `apps/mobile/src/components/vision-board/board-share.tsx` (render inside the sheet as the community step; its own preview stays for the JPEG capture)
- Modify: `.../editor/editor-top-bar.tsx` (show the share button), `vision-tr.ts`, `vision-en.ts`

**Interfaces:**
- Consumes: `DraggableSheet` (`components/ui/draggable-sheet.tsx`), `BoardStage` + `onStatusChange`, `wallpaperGeometry` (Task 4), `boardFrames[doc.frame].border + .mat` as `frameEdge`, `captureRef`, `expo-sharing` (pattern: `components/recap/use-recap-share.ts`).

- [ ] **Step 1:** Sheet (canvas screen 5): title `t("shareTitle")`, ✕; segmented `Pano` / `Duvar kâğıdı` (radiogroup, `surfaceAlt` track, selected = `surface` + shadow); preview box of fixed height (switching never moves the buttons): board = `BoardStage`; wallpaper = `WallpaperPreview` (wall `#f0edec`, top light, cord `#8a6a45` + nail `#9a7440` from `wallpaperGeometry`, `BoardStage` at the board rect) inside a phone-shaped frame.
- [ ] **Step 2:** "Resmi paylaş" (play CTA, share icon, hint `t("shareImageHint")`): disabled until preview `ready`; captures the visible preview with `captureRef(view, { format: "png", result: "tmpfile", width: 2400 })` for board, `{ width: 1170, height: 2532 }` for wallpaper; `Sharing.isAvailableAsync()` false or any throw → toast `t("shareFailed")`; single-flight lock. Preview `unavailable` → `shareUnavailable` + retry (as `board-share.tsx` does).
- [ ] **Step 3:** "Toplulukta paylaş" (secondary, only when `availability?.forum`): switches the sheet body to the existing `BoardShare` room + note flow; success closes the sheet with the existing toast.
- [ ] **Step 4:** Test + typecheck + lint PASS. Device: share the board and the wallpaper to Photos ("Save Image") on Android and iPhone, open the saved wallpaper and check nail/cord/board proportions against the web export; share to a community room.

### Task 10: Final pass

**Files:** any file touched above, `docs/features/` entry for the vision board if one describes the mobile editor (`grep -rl "Kolajı düzenle\|vision-board/board" docs/features`).

- [ ] **Step 1:** Remove unused vision-board strings left by the old editor (`caption`, `addText`, `editText`, `layout`, `palette`, `appearance`, `selection`, `centerLayer`, `save`, `savePending` stays for the dialog) from both catalogs only if nothing references them (`grep -rn "t(\"<key>\")" apps/mobile/src`).
- [ ] **Step 2:** Full checks: core build + test, mobile test + typecheck + lint, web vision-board vitest + typecheck.
- [ ] **Step 3:** Dark theme pass on the emulator: chrome readable, board unchanged.
- [ ] **Step 4:** Update the feature doc's mobile editor paragraph (one short paragraph: dock + panel, gestures, undo, share formats).

## New strings (TR · EN)

| key | TR | EN |
|---|---|---|
| `saving` | Kaydediliyor | Saving |
| `undo` / `redo` | Geri al / İleri al | Undo / Redo |
| `share` | Paylaş | Share |
| `draftLedge` | Ana sayfanda görünmüyor | Not on your home screen yet |
| `welcomeTitle` | Panon seni bekliyor! | Your board is waiting! |
| `welcomeBody` | Hayalindeki kampüsü, mesleği, şehri buraya as. Her baktığında hedefini hatırla. | Pin your dream campus, job and city here. See your goal every time you look. |
| `welcomeCta` | Fotoğraf ekle | Add a photo |
| `navImage` … `navBoard` | Görsel · Metin · Çıkartma · Şablon · Pano | Image · Text · Sticker · Template · Board |
| `closePanel` | Paneli kapat | Close panel |
| `group_puhu` … `group_objects` | Puhu · Kâğıt ve bant · Işıltı ve şekil · Sahne · Nesne | Puhu · Paper and tape · Sparkles and shapes · Scenes · Objects |
| `colors` | Düz renk | Plain colour |
| `editTool` | Düzenle | Edit |
| `color` | Renk | Colour |
| `duplicate` | Kopyala | Duplicate |
| `delete` | Sil | Delete |
| `deselect` | Seçimi kaldır | Clear selection |
| `format` | Biçim | Format |
| `newText` | Yeni metin | New text |
| `textField` | Panodaki yazı | Text on your board |
| `done` | Bitti | Done |
| `shareTitle` | Panonu paylaş | Share your board |
| `formatBoard` / `formatWallpaper` | Pano / Duvar kâğıdı | Board / Wallpaper |
| `shareImage` | Resmi paylaş | Share image |
| `shareImageHint` | Instagram, WhatsApp ya da Fotoğraflar'a kaydet | Send to Instagram, WhatsApp or save to Photos |
| `shareFailed` | Şimdi paylaşılamadı. Biraz sonra yeniden dene. | Couldn't share right now. Try again in a moment. |
