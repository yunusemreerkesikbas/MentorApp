# Mobile collage editor (Kolajı düzenle) redesign — design

Date: 2026-12-11 · Branch: current (`master`, other sessions' uncommitted work present) ·
Canvas (approved): https://claude.ai/artifact/QKkKXWKrkdXPGuni6TA7ME

## Intent

The mobile vision-board editor (`apps/mobile/src/app/(app)/vision-board/board.tsx` →
`components/vision-board/board-editor.tsx`) is one scrolling page: the board on top, then a flat run
of identical chips (tool groups, actions and options all look the same), an always-open empty
"Metin" field, the selected layer's controls far below the board, and a big "Kaydet" even though the
board autosaves every 2 s. While editing, the board scrolls out of view. 70+ stickers, six templates
and the fonts are text chips with no picture. Only drag works; there is no undo.

The web editor was redesigned on 2026-10-13 (notebook pattern: top bar, floating rail / phone dock,
titled panel, context toolbar). The owner wants the mobile editor to be a clean, phone-native take
on that same model. Success: a student adds a photo, a sticker and a line of text, resizes and turns
them with their fingers, and shares the result as a lock-screen wallpaper, never losing sight of the
board, with no chip soup.

## Owner decisions (2026-12-11)

| Topic | Decision |
|---|---|
| Layout | **A**: board fixed on top on a "wall"; bottom dock with 5 tabs **Görsel · Metin · Çıkartma · Şablon · Pano**; a tab opens a **non-modal** half-height panel; the board stays fully visible and touchable. |
| Layer editing | **A**: drag to move, **two-finger pinch to scale and rotate**. Selecting a layer swaps the dock for a **layer bar** (kind-specific tools). |
| Text | **A**: a text line sits **above the keyboard** with "Bitti"; the board updates live; double-tap a text to edit it. |
| Share | **A**: share panel with **Pano / Duvar kâğıdı** switch, **Resmi paylaş** (system share sheet) and **Toplulukta paylaş** (existing community flow). |
| Canvas review | All five screens approved; the "İki parmakla büyüt ve döndür" hint is dropped (no gesture hint at all). |

## Goals

1. **Top bar**: back · undo · redo · save-state pill ("Kaydediliyor" / "Kaydedildi" / error with retry) · share.
   The big "Kaydet" button goes; autosave stays as it is (`use-board-draft`, 2 s).
2. **Draft ledge**: only while `doc.status === "DRAFT"`, a pill under the board "Ana sayfanda
   görünmüyor · Panelde göster" (sets `PUBLISHED` and saves, as today's button does).
3. **Welcome card** (canvas 1): while the board holds no item of its own (empty, or only the seeded
   `source: "goal"` texts), a Puhu card under the board: "Panon seni bekliyor!", one line of body
   copy, play CTA "Fotoğraf ekle" (opens the Görsel panel). Puhu register (energetic), copy in
   `vision-tr.ts` / `vision-en.ts`.
4. **Dock + panel**: tabs with Solar icons (linear at rest, selected chip style when open:
   `playSelected` fill, `ctaPlayBg` inset ring, `playSelectedInk`). Tapping the open tab, the close
   button, or an empty spot on the board closes the panel. Panel contents:
   - **Görsel**: two large buttons "Galeriden seç" / "Fotoğraf çek"; limit and error text here.
   - **Metin**: no panel. The tab adds a text layer (placeholder text from copy) and opens the
     keyboard row (goal 6).
   - **Çıkartma**: picture grid (5 columns, thumbnails from `STICKER_ART`), grouped with a chip row
     that jumps to each group: **Puhu** (Puhu poses + career mascots), **Kâğıt ve bant**
     (stationery), **Işıltı ve şekil** (path shapes + sparkle/star/heart art), **Nesne** (aesthetic
     objects), **Sahne** (scene cards). Tap adds the sticker and closes the panel.
   - **Şablon**: a 3-column grid of mini previews drawn from `templateSlots(id)` with their names.
   - **Pano**: frame tiles (pictured, as the web), texture tiles, plain colour swatches, and the
     **layers list** (moved here from the top of the page).
5. **Layer bar** (canvas 3): replaces the dock while a layer is selected; ✕ deselects. Horizontal
   scroll, icon + label, tools by kind:
   - text: Düzenle · Yazı tipi · Renk · Saydamlık · Öne al · Arkaya al · Kopyala · Sil
   - image: Çerçeve · Saydamlık · Öne al · Arkaya al · Kopyala · Sil
   - sticker: Saydamlık · Öne al · Arkaya al · Kopyala · Sil
   Option tools (Yazı tipi, Renk, Çerçeve, Saydamlık) open the same panel above the bar:
   Yazı tipi = 2-column grid with each name in its own font + a "Biçim" row (bold, italic, left /
   centre / right); Renk = `TEXT_COLORS` swatches; Çerçeve = `VISION_IMAGE_FRAMES` tiles;
   Saydamlık = 25 / 50 / 75 / 100 %. Sil uses the danger ink.
6. **Keyboard text row** (canvas 4): a white bar pinned to the keyboard's top edge with a single-line
   field (max 280, the current limit) and a play "Bitti". Typing patches the layer live; return
   inserts a new line; "Bitti" or tapping the board ends editing. The schema needs at least one
   character (`text` trim min 1), so ending with empty text removes that text layer (one undo step).
7. **Gestures** (`react-native-gesture-handler` + Reanimated, the app root already has
   `GestureHandlerRootView`): pan + pinch + rotation run simultaneously on the selected item on the
   UI thread; the doc is patched once on gesture end. Tap selects; double tap on a text opens the
   keyboard row; tap on empty board deselects and closes the panel. Light haptic on select. Results
   stay inside the schema (`width`/`height` 8…5000, text `size` 12…160, `rotation` normalised to
   −180…180), so a gesture can never produce a board the save rejects.
8. **Undo / redo** for every edit; a whole gesture is one step.
9. **Share panel** (canvas 5): the existing modal `DraggableSheet`. Switch Pano / Duvar kâğıdı with a
   live preview (wallpaper = the framed board hung on a nail and cord on the wall colour, the web's
   "wallpaper A"). **Resmi paylaş** captures a PNG with `react-native-view-shot` and hands it to
   `expo-sharing` (Instagram, WhatsApp, "Save Image" to Photos all come from the system sheet).
   **Toplulukta paylaş** goes to the existing room + note step (`board-share.tsx` flow, unchanged
   behaviour).
10. **Seed / drop bugs** (from the owner's screenshot):
    - The seeded goal title (72 pt, 520 wide box) is too wide for a long field name, so its second
      line is clipped ("Yazılım & Bilişi"). The seeded title must fit: shrink or widen to fit on both
      platforms.
    - New items drop at the canvas centre (`dropPosition`), right on top of the seeded texts (the
      graduation cap over the university line). New items must land where they don't cover existing
      ones when such a spot exists.
11. **Accessibility**: every tab, tool and tile is a real button with a label and ≥44 dp target;
    board items keep `accessibilityRole="button"` and gain `accessibilityActions` for Büyüt,
    Küçült, Döndür, Sil (screen readers can't pinch); the layers list in the Pano panel is the
    screen-reader way to pick a covered item; reduced motion skips the panel spring.

## My calls (not discussed; check while reading)

- **Android back**: closes the open panel first, then clears the selection, then leaves (with the
  existing unsaved-changes dialog).
- **Selection change** closes an open option panel (Yazı tipi, Renk…) so it never shows options for
  a layer that is no longer selected.
- **Welcome card** hides while a panel is open or a layer is selected.
- **Screen-reader steps**: Büyüt / Küçült ±10 %, Döndür +15°.
- **Share preview** is a live, scaled render of the board (no capture until "Resmi paylaş").
- **Seed + drop fixes live in `@mentor/core`**, so new boards on web get them too; saved boards are
  never rewritten.
- Pure logic (reducer, sticker groups, drop spot, wallpaper maths, gesture clamps) goes in core or
  `apps/mobile/src/lib`, because the mobile test runner only covers `src/lib`, `src/stores`, `src/i18n`.

## Non-goals

- The Hedef Panosu home (map, goal card), the goal form, and the web editor's look are untouched.
- No API or schema change. The doc model (`VisionBoardDoc`) stays as it is.
- No new dependency: no `@expo/ui` (not installed; its `BottomSheet` is modal and would hide the
  board), no media-library (the system share sheet saves to Photos), no keyboard library unless the
  builder proves the built-in way fails on one platform (then raise it, don't add silently).
- No board zoom/pan of the whole canvas, no snapping guides, no story card, no profile or coach
  share, no gesture hint or onboarding tour.

## Anti-goals (a failure even if it works)

- The board scrolling away or being covered while a tool is in use.
- Options shown as text chips where a picture says it (stickers, templates, frames, textures, fonts).
- A gesture that writes the doc on every frame (autosave storms, undo flooded with micro-steps).
- Mobile and web disagreeing on what undo, bring-to-front or a template does.

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **1. Shared reducer in core + rebuilt mobile shell (chosen)** | Move the web's pure `boardReducer` (`use-board-reducer.ts`: select, checkpoint, add, patch, remove, bringToFront, sendToBack, setFrame, setBackground, setStatus, replace, load, undo, redo, saved) into `@mentor/core`; web keeps its hook, mobile's `use-board-draft` drives the same reducer. Mobile UI is rebuilt as shell + dock + panel + layer bar + stage. | One owner for editing rules and undo; web import paths change (spec moves with it). Medium size. |
| 2. Mobile-only history in `use-board-draft` | Add `past/future` arrays next to today's `edit()` like `notebooks-view.ts` does. | Less churn on web, but a second copy of bring-to-front/undo rules that will drift. |
| 3. Restyle the current page | Keep the ScrollView, group chips into cards. | Smallest, but keeps the core problem (board scrolls away); rejected with the layout choice. |

Owner picked the layout (A) in conversation; approach 1 is my call as the engineering route: it
puts undo and layer ordering where both editors already agree they belong.

## Constraints and existing pieces

- Tokens: `lightThemeTokens` via `useThemeTokens()` (wall = `bg`, sheet = `surface`, chips
  `surfaceAlt` / `border`, play CTA `ctaPlayBg` + `ctaPlayEdge` ledge + `ctaPlayInk`, selected
  `playSelected` / `playSelectedInk`, danger `danger`). Nunito via `fontFamilyFor`. Dark theme must
  still read (the board itself keeps its own colours).
- Icons: Solar (`@solar-icons/react-native`), not lucide; the canvas's lucide glyphs are stand-ins.
- Board rendering stays in `board-stage.tsx` / `board-item.tsx` / `board-surface.tsx`; only the
  interaction layer changes (PanResponder → gesture-handler).
- Sticker art: `STICKER_ART` (`@mentor/core/board-stickers`) + `boardAssets` (bundled PNGs). Group
  membership comes from the sets already in `board-stickers.ts` (`PUHU_IMAGES`, `STATIONERY_IMAGES`,
  `SCENE_IMAGES`, `SCENE2_IMAGES`, `AESTHETIC_IMAGES`, `SHAPES`, `MASCOT_*`); expose it from core
  rather than re-listing assets in mobile.
- Wallpaper geometry: web `board-export-layout.ts` (`BOARD_WALLPAPER` 1170×2532, board width 0.856,
  top 0.38, nail rise 0.07, cord inset 0.19). Mobile must produce the same picture.
- Existing flows to keep: `usePreventRemove` unsaved-changes dialog, upload single-flight guard,
  item limit message (`visionBoardDocSchema` check), `availability.forum` gate on community share,
  `shareRooms()` filter.
- Component size discipline (`docs/standards/mobile.md`, ~250–300 lines per file): shell
  orchestrates; dock, panel, each panel body, layer bar, keyboard row, share sheet are their own files.
- Copy: new strings in `vision-tr.ts` / `vision-en.ts` (Puhu register for the welcome card,
  Companion register for errors). No "AI" in TR.

## Left to the builder

- Exact panel height (about half the screen; it must never cover the board on a 667 pt-tall phone,
  so the panel shrinks before the board does).
- How the keyboard row tracks the keyboard on Android (edge-to-edge, SDK 58) and iOS: built-in
  `KeyboardAvoidingView` / `Keyboard` events or `InputAccessoryView` on iOS; verify both.
- Where `wallpaperLayout` constants live (move the pure part to core, or mirror with a comment
  pointing at the web file).
- The free-spot rule for `dropPosition` (in core, so web benefits too) and the fit rule for the
  seeded title.
- Placeholder text for a new text layer, and the welcome card's body line (two short lines max).

## Verification

- Core: reducer spec moves with the reducer; new specs for sticker groups, drop position, seeded
  title fit (`pnpm --filter @mentor/core test`).
- Mobile: `pnpm --filter @mentor/mobile test`, `typecheck`, `lint`.
- Web: its board reducer spec still passes after the move; `typecheck` + `lint` for web.
- Device QA on the Android emulator (recipe in memory `mobile-emulator-run-recipe`) and the iPhone
  dev build: add photo, sticker, text; pinch/rotate; undo across a gesture; keyboard row on both;
  share board + wallpaper to Photos; community share; draft ledge; back with unsaved changes.
