# Mobile Defterlerim redesign — design

Date: 2026-12-12 · Branch: current (`master`, other sessions' uncommitted work present; the owner commits) ·
Canvas (approved 2026-12-12, 14 screens): https://claude.ai/artifact/2tUxU97n4FuVRU2Xfzh8T1

## Intent

The owner called the phone's Defterlerim "çok karışık ve kötü" and said it looks unrelated to the web.
They want the same notebook as on the web, or as close as a phone allows. Checked live, web and app side
by side, the reasons are:

1. The desk is a flat drawing: plain brown with a few lines, no wood grain, no cloth or leather on the
   covers, a white navigation bar over the room. Every custom book carries an edit and a delete button.
2. Inside a notebook the scene ends. The contents is a white card with big buttons under it. A page is a
   blank sheet with about ten buttons stacked below, so the student scrolls away from the page to use it.
3. What the web draws is missing: no spiral or margin, mistake cards appear as bare text without a card,
   one pen instead of eight, no stickers, nothing on the page can be moved.
4. Leaving a page without pressing "Kaydet" asks whether to throw the work away. The web saves by itself.
5. Mistakes and review are one stacked form sheet, not the web's filterable list and card deck.

**Success:** a student who knows the web notebook recognises this one at once, writes, draws and files a
mistake without leaving the page, and never has to think about saving.

## Owner decisions (2026-12-12)

| Topic | Decision |
|---|---|
| Scope | All screens, stop by stop: Masa → Kapak + İçindekiler → Sayfa + araçlar → Yanlışlarım + tekrar. The owner sees each stop when it is done. |
| Page tools | A dock at the bottom, like the collage editor. Panels rise from below and the page stays visible above. |
| Chrome | Full-screen scene. No white bar, a round back button, no tab bar. |
| Book actions | One ⋯ per custom notebook. The mistake notebook has none, as on the web. |
| Differences from the web | Blurred desk behind an open book (the web is plain white) · mistake cards at a readable size · autosave only, no "Kaydet" button · tools at the bottom · Yanlışlarım and Yeni yanlış as tall sheets. |
| Building approach | A: native screens, web textures baked into small image tiles (see Approaches). |

## Goals

### 1. Masa (`notebooks.tsx`, `desk-scene.tsx`, `desk-book.tsx`)

- The web's phone layout: wall 214, grid from 286, window at 67 %, title in Fraunces 34, subtitle, quota
  chip on the right, Puhu on his books at the desk edge. The round back button (44) sits at the top left,
  under the safe-area inset.
- Real wood grain, day and night. Covers show their cloth, kraft, leather or matte surface.
- Two columns of books. The kraft "Yeni defter" package is the last cell.
- **⋯** on custom books: 32 visible, 44 to touch, bottom right of the cover. Sheet: "Kapağı düzenle",
  "Defteri sil". Deleting keeps today's confirmation.
- The cover form is a sheet: live cover preview, name, subject, colour, surface, one button. At the quota,
  "Yeni defter" opens the paywall, as today.
- Kept: Puhu's reading, blinking and waving, the new book falling onto the desk, the first custom book
  opening by itself, the page-by-page loading of books.

### 2. Kapak and İçindekiler (`notebook.tsx`)

- Every screen of an open notebook stands on the blurred desk. Top bar: round back button · a white pill
  with the notebook's name, and under it the save state · undo and redo on the right, on pages only.
- **Kapak:** the closed book with its surface, the due chip above it, pager below. Tap or swipe opens it.
- **İçindekiler:** a ruled notebook page with the spiral, not a card. A row is: subject dot, title, due
  badge, dotted leader, page number. The title falls back like the web's: note title → topic → subject →
  "Sayfa n". A long list scrolls inside the page. Under the page: due chip and "Sayfa ekle".
- **Pager:** ‹ label › as today. Tapping the label opens İçindekiler. *(My call: from page 8 it is
  otherwise eight taps away.)*
- **Back:** the round button and Android back do the same. They first close the open panel, then the pen
  tray, then the selection, and then leave the notebook. Today back goes from a page to the contents; the
  pager now covers that. *(My call.)*

### 3. Sayfa and tools

- The page is drawn as on the web: warm paper, spiral, margin line, the four papers, mistake cards as
  cards, notes in their handwriting font at their real size. The whole page always fits between the top bar
  and the pager, so nothing scrolls. On a short phone it gets narrower, never cut.
- **Dock.** Mistake notebook: Ekle · Ara · Sticker · Kâğıt · Çiz · Not. Custom notebook: Fotoğraf ·
  Sticker · Kâğıt · Çiz · Not (the web hides Ekle and Ara there too). Photo layers already on a mistake
  page stay and can be edited, but new photos there come in through "Ekle", as a card.
- **Panels.** Sticker (the collage editor's panel with its groups, the same full set as the web; the
  canvas drew three sample tabs) and Kâğıt (four papers) are half
  sheets; the page scales down above them, and a choice shows on it at once. The dock stays under the
  panel, so another tool is one tap away.
- **Moving things.** One finger moves, two fingers scale and turn the selected item, as in the collage
  editor. A tap selects, an empty spot clears. Double tap: a note opens for writing, a card opens its
  review, a photo opens large.
- **Layer bar** replaces the dock while something is selected:

  | Selected | Tools |
  |---|---|
  | Note | Düzenle · Yazı tipi · Renk · Öne · Sil |
  | Mistake card | Çalış · Öne · Sil |
  | Photo | Büyüt · Öne · Sil |
  | Sticker | Çoğalt · Öne · Sil |

  "Yazı tipi" holds font and size, "Renk" the text and plate colours. "Sil" on a mistake card asks what
  the web asks: "Sadece sayfadan kaldır" or "Defterden sil".
- **Not** adds a note and opens the keyboard with the collage editor's text row. An empty note is removed.
- **Çiz** replaces the dock with the dark pen tray: undo, redo, width and opacity, colours, "Bitir", and
  the web's seven pens plus the eraser. Strokes look the same on both sides, because both use the same
  engine. While drawing, nothing on the page can be picked up.
- **Undo and redo** cover everything on the page: moves, notes, stickers, paper and ink, 30 steps. Today
  only ink can be undone.
- **Saving.** Every change is saved 0.9 s after the last one (the web's delay).
  - The pill says "Kaydediliyor…", "Kaydedildi", or "Kaydedilmedi · Tekrar dene", which is a button.
  - Turning the page saves at once and does not wait. The open notebook, not the page, keeps unsaved pages,
    so coming back shows the newest version even if the save has not landed. One save runs at a time.
  - Sending the app to the background saves at once.
  - Leaving the notebook with unsaved work waits for the save. Only if it fails does today's question
    appear: "Düzenlemeye dön" / "Değişikliklerden vazgeç".
- **Limits.** The server refuses a page with more than 12 mistake cards, 40 items, 200 strokes or 12,000
  ink points. The add is stopped before that, with one calm line, so a page can never reach a state that
  will not save. A new mistake that does not fit stays in the notebook and can be placed on another page.
  - *Found on the way:* the web has no such check (read in the code, not yet reproduced). The 13th card goes
    onto the page and from then on that page silently stops saving. The check goes into the shared module and the web uses it too. *(My call;
    the only web behaviour this round changes.)*
  - Photo, entry and page quotas of the free plan open the paywall, as today.

### 4. Yanlışlarım, Yeni yanlış and Tekrar

- **Yanlışlarım (Ara):** tall sheet over the page. Search (filters the loaded rows, like the web) · filter
  chips Ders, Durum, Hata tipi; Ders also offers the topics. Opened from an analysis card, the active
  exam or mock-exam filter shows as a chip that can be removed.
  - Row: photo thumbnail or note icon · topic · note · error type · "Bugün" when due. Tapping the row
    opens the card. A checkbox collects cards, and "Seçilen {n} kartı çalış" starts a deck with them.
    "Sayfaya koy" places a card on the open page, hidden when it is already there.
  - Rows load in pages of 20 with "Daha fazla göster".
- **Yeni yanlış (Ekle):** tall sheet, no dock. Photo (camera or gallery, optional) · error type (the only
  required choice) · subject and topic · "Neden kaçırdın?" · solution photo and note, folded · "Deftere
  ekle". The card then lands on the open page in the first free spot (the web's placement rule), and a
  toast says when it comes back. Today a new card lands on no page.
- **Tekrar:** full-screen dark deck over the notebook. Counter, close, card. Front: the photo or the topic
  with "Bu sefer çözebildin mi?". Tap flips. Back: error type, note, solution, note editing. Buttons
  "Takıldım" and "Çözdüm"; a swipe left or right means the same. Two small arrows move through the deck
  without answering.
  - After an answer one line says when the card returns. A card missed again offers "Toplulukta sor", with
    today's panel. The end screen shows how many were solved, the cards to look at again, and the next day.
  - The cards icon opens the deck as a list to jump to a card. No web-style fan (see Non-goals).
  - Closing a focus review that analysis opened returns to analysis, as today.
- **Card detail** (a single card from the list, a page, or a link) is the same deck with one card, plus
  "Düzenle" for its labels and for deletion.
- The half-written form still survives a trip to the paywall, and photo uploads still go one at a time.

### 5. States

| State | What the student sees |
|---|---|
| Loading | The scene straight away; book outlines on the desk, an empty ruled page inside a notebook |
| No custom notebook | The mistake notebook, the kraft package and one energetic line |
| Empty contents | Today's line on the paper ("Burası henüz boş. Sayfayı çevir, ilk satırı sen yaz.") and "Sayfa ekle" |
| Empty list / deck | Calm one-liner; with filters on, "Temizle" |
| Error | Today's calm error with "Tekrar dene", on the paper |

### 6. Accessibility and fit

- Every touch area is at least 44 dp. Six dock tools on a 360 dp phone get 54 dp each.
- Everything on a page has a spoken name ("Not: …", "Soru kartı: Enerji, bugün tekrar"). Gestures have
  buttons or screen-reader actions behind them: move, enlarge, shrink, turn, as in the collage editor.
- Save state, selection and due are words, never colour alone. Text on wood and covers reaches 4.5:1.
- Reduced motion: no page tilt, no falling book, no flying cards; the card flip becomes a cross-fade.
- 360 and 411 dp, iPhone safe areas, day and night, TR and EN, large system text in sheets and bars. Text
  printed on a cover or a page belongs to the drawing and keeps its size.
- Paper stays paper in both themes.

## Non-goals

- API and database: everything runs on today's endpoints and the same page document.
- Web look and behaviour, apart from the page limit check above. Its files change only where code moves
  to the shared package.
- Page curl, the web's fanned card hand, two pages side by side, page zoom, notebook sounds.
- Any new native module. The result must run in the store builds that exist.

## Anti-goals

- A scene that is pretty but slow: drawing has to follow the finger on a mid-range Android phone.
- App chrome over the scene. A white card or bar appears only where the canvas shows one.
- A second version of a rule the web already has. Two pen engines or two placement rules would drift.

## Approaches

1. **A · Native screens, baked textures (picked by the owner).** Everything is React Native. The web's
   procedural textures are rendered once into small image tiles. Feels like an app, works with the screen
   reader and bad networks, and the collage editor's parts are reused. Cost: the most work, and a change
   to a web texture has to be baked again.
2. **B · The web page inside the app (WebView).** Fastest and identical by definition. Rejected: the web
   layout was not made for a phone's keyboard and gestures, it needs its own sign-in hand-over, a new
   native module and new store builds, and it feels foreign.
3. **C · Rearranging today's drawing.** Cheapest. Rejected: the flat look the owner complained about stays.

## How it is built

**Shared, moved from the web to `@mentor/core`** as subpath modules (like `board-*`), tests included:

- `notebook-pen`: pens, palette, stroke outline, simplifying. Takes the `perfect-freehand` dependency
  (plain JavaScript) with it. As a subpath it never loads in the API.
- `notebook-layout`: card size, free-spot search, note and sticker defaults.
- `notebook-page-reducer`: the page's edits with undo and redo, and the page limits.
- `notebook-review-deck`: card order, next card, swipe verdict, return day.

The web then imports them, and the old copies are deleted. Mobile's own `itemPlacement`, `newWriting`,
`appendStroke` and the ink-only history go.

**Reused from the collage editor:** gestures (`useBoardGestures`), hit testing and transforms, dock, panel,
layer bar, text row, sticker panel. They are written for the collage today, so the dock and layer bar take
their tools as data and the gestures accept notebook items. The collage must look and behave the same.

**New in `components/notebooks/`:** the open notebook's frame (blurred desk, pill, undo) · the paper with
spiral and margin · the mistake card · the pen tray · one saver per open notebook · list sheet, add sheet,
deck. `mistake-notebook-view.tsx` (290 lines, all states in one component) is split along those three.

**Textures:** a small script renders the web's generators to tiles with transparency: two wood layers,
four cover surfaces, kraft, plus a blurred wood per theme. They are laid over the same base colours as on
the web. Budget: 400 KB in total.

**Font:** one Fraunces file, weight 700 with the web's SOFT 100 setting, reduced to Latin with Turkish.

**Routes stay:** `/notebooks` and `/notebook` with every parameter they accept today. Links from analysis,
notifications and settings keep working. A link that opens a sheet now opens page 1 behind it, as the web
does; today the contents is behind it.

## Left to the builder

- Tile size and format, and whether `resizeMode="repeat"` holds up on Android. If not, one picture per
  screen size.
- How the highlighter multiplies over the paper (`mixBlendMode`). A plain translucent stroke is acceptable
  where the system cannot do it.
- File names and the split between components.
- Easing and spring values, from the app's existing motion constants.
- Wording not shown on the canvas: the web's strings first, then `docs/copy/voice.md`. TR and EN together.

## Order

Each stop leaves the app working, gets its own emulator check, and is shown to the owner.

1. **Masa:** textures, font, desk, ⋯ sheet, cover form.
2. **Kapak + İçindekiler:** open-notebook frame, cover, contents page, pager, back behaviour.
3. **Sayfa + araçlar:** shared modules and collage parts first, then page, dock, panels, layer bar, pen
   tray, saving. The largest stop.
4. **Yanlışlarım + tekrar:** list, add form with placement, deck, card detail, removal question.
5. **Full pass:** sizes, themes, languages, large text, screen reader, reduced motion, bad network.

Until stop 4, "Ekle" and "Ara" in the dock open today's sheet.

## Checks

- Unit tests: the moved core modules keep theirs; new ones for the saver (order, failure, retry, leaving),
  dock and layer tools per kind, contents rows, list filters. The TR/EN key check exists.
- `typecheck`, `lint` and `test` for `core`, `web` and `mobile`; the web's notebook e2e after the move.
- Emulator: write, draw, move, stick, turn pages fast, go offline in the middle, kill and reopen; a page
  made on the phone opened on the web and the other way round; the collage editor once more.
- A page with many strokes is drawn on without lag. Measured on the emulator, confirmed by the owner on a
  real phone.
- The owner checks on iPhone: safe area, keyboard row, two-finger gestures, sheets.
- `docs/standards/mobile.md` and `docs/features/coaching.md` get their entries.

## Risks

- Another session works in this checkout on Topluluk. Only the files this round names are touched.
  `packages/core` is shared: adding modules is safe, changing existing exports is not.
- Saving by itself means a mistake is saved too. Undo covers 30 steps while the page is open. Like the web,
  there is no older version to go back to.
- The same page open on web and phone: the last save wins, as today.
