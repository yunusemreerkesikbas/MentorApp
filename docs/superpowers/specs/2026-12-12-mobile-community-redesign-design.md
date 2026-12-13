# Mobile Topluluk redesign — design

Date: 2026-12-12 · Branch: current (`master`, other sessions' uncommitted work present; the owner commits) ·
Canvas (approved 2026-12-12): https://claude.ai/artifact/UkgpcC5N4fWwh42DQkfACH

## Intent

The owner called the phone Topluluk screen "çok karışık ve kötü". Checked live on the emulator with
seeded content, the reasons are:

1. Two stacked top bars plus the tabs take about 20 % of the screen, and the hanging Puhu lamp covers
   the search icon.
2. Five tabs (Keşfet, Akış, Odalar, Masalar, Lig) show the same posts by three routes. Popular tags
   appear in three of them. "Lig" is clipped on narrow phones.
3. Everything is a box inside a box, and room, tag, filter, person and reaction are all the same gray
   pill. A two-line post takes about 300 dp, so at most two fit on a screen.
4. Keşfet, Odalar, Masalar and Lig share one `ScrollView`, so a tab opens halfway down the page.

The web rules the owner already approved (fewer chips, room as plain text, black selected filter)
never reached the phone.

**Success:** a student opens Topluluk and is reading posts at once, four or more on the first screen,
and knows where to write, where to find a room, and which question needs an answer.

## Owner decisions (2026-12-12)

| Topic | Decision |
|---|---|
| Structure | Keşfet goes. Three tabs: **Akış · Masalar · Lig**. Rooms are a horizontal strip on top of Akış; a room opens on its own page. Waiting questions and "who is studying now" are one-line rows in the feed. |
| Top bar | On Topluluk one bar replaces the app header: title, search, saved, notifications. Coin, XP, the theme lamp and the profile picture stay on the other tabs. |
| Posts | Flat full-width rows with a hairline between them. No card, no shadow, no pills for room and tag. |
| Scope | Tabs, room page, post and question detail, writing screen. Phone app only (Android and iOS); web unchanged. |
| Dropped | Keşfet's "Destekçiler" and "Devam eden sohbetler" blocks. |
| Canvas | All 12 screens approved, with the calls listed in the message that shared them (icon-only write button, filter as the strip's first icon, one heart in the feed, "El uzat" on unanswered questions, full-screen writing). |

## Goals

### 1. Shell (`(tabs)/community.tsx`, `(tabs)/_layout.tsx`)

- `AppHeader` is not rendered on `/community`. The screen adds the top safe-area inset itself.
- Title row, 52 dp: "Topluluk" (title style) · search · saved · bell. The bell with its unread badge is
  lifted out of `app-header.tsx` into a shared `NotificationBell`, used by both.
- Tabs, 44 dp: three equal columns with the 3 dp ink bar. Tab ids: `feed`, `tables`, `league`.
- On scroll the title row slides away and the tabs stay under the status bar; scrolling back to the
  top brings it back. This runs on the UI thread. With reduced motion it follows the finger without
  easing.
- A newly selected tab always opens at its top (defect 4). Returning from a post keeps the place.

### 2. Akış

- **Strip** (one row, scrolls sideways): filter icon · "Tüm odalar" · the student's rooms in the
  server's order (all rooms, if they have joined none). A room opens the room page. Announcement rooms use the megaphone, Q&A rooms the
  question mark, the rest `#`.
- **Filter sheet** "Akışı ayarla": Sırala (Öne çıkan, En yeni, Popüler, Takip ettiklerin) · Göster
  (Tümü, Paylaşımlar, Sorular, Cevap bekleyen) · Etiket (Hepsi + tags). Choices are a draft until
  "Akışı göster". This is the only home of popular tags: the sheet lists them first, then the rest.
- **Active filter row:** while anything differs from the default, the filter icon is filled black and
  a 44 dp row under the strip names it ("Sorular · #Planlama") with a "Temizle" button. Tapping a tag
  anywhere lands here. *(Not on the canvas; without it a filtered feed looks broken.)*
- **Waiting band:** Puhu peeks up, "{n} soru cevabını bekliyor!", "El uzat". Tapping applies
  "Cevap bekleyen". Hidden at zero and while a filter is active. The API returns no total, so the app
  asks for 10 and writes "9+" when it gets 10.
- **Live row:** after the third post (or the last, if fewer): green dot, "Şu an {n} kişi çalışıyor",
  "Masaya otur" → Masalar. Hidden at zero, while a filter is active, or when tables are off.
- **Write button:** 56 dp, pencil, bottom right above the tab bar, label "Yaz". Hidden while the
  forum is off.
- The next page loads by itself near the end. If it fails, a "Daha fazla göster" button takes its
  place.

### 3. Post row (new `post-row.tsx`, replaces `FeedPostCard` in lists)

- Initials avatar 40 · name · time · ⋯ / room · first tag, plain muted text / content / actions.
  Inside a room the room name is left out; if there is no tag either, the line goes.
- Post: body, two lines. Question: title only, bold, two lines. Photos: the existing gallery. Poll:
  flat bars with percentages, "{n} oy" and the end date.
- Actions: **heart** · **talk** · bookmark.
  - Heart toggles ❤️. The number is the sum of all reactions. It is filled when the student gave ❤️.
  - Talk shows the comment count. On questions: no answer → "El uzat"; answered → "{n} cevap";
    solved → green "Çözüldü · {n} cevap".
- Pinned: a small pin beside the time.
- ⋯ keeps today's actions: edit, pin, report, block, delete.
- The member profile uses the same row, so there is one post look. Nothing else changes there.

### 4. Rooms (new routes `community-rooms`, `community-room?slug=`)

- **Tüm odalar:** "Odaların" and "Katılabileceklerin"; each row shows type icon, name,
  "{n} gönderi · {m} üye" and, if not a member, "Katıl".
- **Room page:** back · name · ⋯ / description / "{m} üye · {n} gönderi" / En yeni · Popüler / one row
  per pinned post / posts. The "Hakkında" tab goes; its content is now in this header.
- ⋯ holds "Odadan ayrıl" (with today's confirmation; never for the owner) and "Odayı yönet" (if
  allowed). With neither, there is no ⋯.
- Member who may post: the write button, opening with this room and the right mode chosen.
  Announcement rooms have none.
- Not a member: posts are readable, with a bar fixed at the bottom: "{m} kişi burada. Katıl, sen de
  yaz!" and "Odaya katıl".
- Room that needs approval: the button says "Katılma isteği gönder"; after that the bar says "İsteğin
  gönderildi. Onaylanınca burada yazabilirsin." with "İsteği geri al" (the server's leave call
  withdraws it). The phone ignores the `PENDING` state today and keeps offering "Odaya katıl". The
  text promises no notification, because the server sends none on approval.
- Everything that pointed at `tab: "forum", zoneSlug` now opens the room page: thread detail, member
  profile, search results, room management.

### 5. Post, question and comment detail (`community-thread.tsx`, `community-comment.tsx`)

- Bar: back · "Gönderi" / "Soru" · ⋯ (the post's own menu moves here). The breadcrumb line goes.
- Content at reading size, every tag visible and tappable, photos full width.
- Reactions: one chip per emoji given, with its count, and "+" for the set of five. Questions show
  "Faydalı" first. Bookmark on the right.
- **Puhu band** when the server offers the coach bridge, worded by intent. It opens the same chat with
  the same seed as today:
  PLAN "Bunu planına uyarlayalım mı?" · Planla / NEXT_STEP "Sana bir adım çıkaralım mı?" · Başla /
  STUDY_METHOD "Sana uygun yöntemi bulalım mı?" · Bul / STRATEGY "Stratejini netleştirelim mi?" · Başla.
- Comments and answers are flat rows with avatar 32. The accepted answer sits first in a soft green
  block with "✓ Çözüm"; it is the only tinted reply.
  - Comment: heart · "Yanıtla" or "{n} yanıt" (opens the comment page, as today, including the highlighted reply a
    notification points at).
  - Answer: "Faydalı" with its count; the asker also sees "Çözüm olarak seç" (today's text) while the question is open. No
    replies and no hearts, because answers have neither on the server.
  - **Every reply has ⋯** (report, block, edit, delete, save). Comments also get "Tepki ver" there for
    the other four emojis. *(The canvas left ⋯ out; the stores require report and block on user
    content.)*
- **Reply bar** fixed to the bottom, riding the keyboard: photo · text (grows to about five lines) ·
  send. Chosen photos show above it. A failed send keeps the text and the photos.
- The ad stays the last thing in the scroll, keeps today's "gone once you start writing" rule, and
  keeps at least 24 dp to the reply bar so it can't be tapped by accident.

### 6. Writing screen (new route `community-compose`, replaces `CommunityComposerSheet`)

- Full screen, slides up. Top: ✕ · Paylaşım / Soru switch · "Paylaş" / "Sor" (disabled until valid).
- Avatar and room name. With more than one possible room the name opens a list; with one it is plain
  text.
- Question: title (5–200) and description (required, to 4000). Post: body only. The counter appears
  for the last 200 characters.
- Toolbar on the keyboard: Fotoğraf (gallery or camera, up to 4) · Etiket (up to 3, in a sheet with
  today's search and suggestion) · Anket (2–4 options and a duration). A poll and photos exclude each
  other, as today.
- Closing with text, a photo or poll options asks first: "Yazdıkların silinsin mi?" · "Yazmaya devam
  et" / "Sil". The Android back button asks too.
- After posting, the new post opens and back returns to where the student was.

### 7. Masalar

- Flat list: room photo 64 · name · "Kütüphane · 6/10 koltuk" · green "{n} kişi çalışıyor", "Şu an
  sessiz", or today's dormant word for a table nobody has used lately. Header "Masaların" with "Şu an {n} kişi çalışıyor, sana da yer var!", or at zero "Masanı
  kur, arkadaşlarını çağır!".
- Under the list: "Masa kur" (play button) and "Kod ile katıl". Both open today's sheets.
- `SessionRoomsCard` stays as it is on the session screen; both read the same cached list.

### 8. Lig

- Title and time left · Bugün / Bu hafta / Tüm zamanlar · the student's own row (blue band) · the list.
- Medal circles for the first three. Movement shows only "Yükseldi" and "Yeni"; "Aşağı" and "Aynı" go
  (DESIGN.md §11, no-shame leaderboards).
- At the end: participant count as one caption, then earned badges as plain text.

### 9. States

| State | What the student sees |
|---|---|
| Loading | Skeletons in the shape of the row that will come (post, room, table, league), so nothing jumps |
| Empty, no filter | Puhu, one energetic line, "Yaz" / "Masa kur" |
| Empty, filtered | Calm: "Buna uyan bir sonuç yok." and "Temizle"; "Cevap bekleyen" keeps its cheerful text |
| Error | Today's calm error with "Tekrar dene" |
| Forum, tables or league turned off | Today's "kısa bir mola" texts |

### 10. Accessibility and fit

- Every touch area is at least 44 dp, with `hitSlop` where the drawing is smaller. Rows use minimum
  heights, so large system text grows them and never cuts them.
- Labels say the state: "Beğen, 12 tepki, beğendin". Solved and waiting are words, never colour alone.
- Works at 360 and 411 dp, light and dark, TR and EN.
- Colours come from the theme tokens. One is new: `like` (light `#D6412B`, 4.52:1 on white; dark
  `#F3705A`, 6.4:1), because the existing `streak` is only 2.9:1 on white.

## Non-goals

- Web, API and database. Every screen above runs on today's endpoints.
- Member profile layout, search, saved and room management (later rounds), apart from the shared row
  and the room links.
- Notification links straight into a room or its requests page. They open Topluluk today; that is a
  separate gap.
- Emoji reactions on answers, replies to answers, "next rank" hints: the server has none of them.

## Anti-goals

- A look copied from another social app. Puhu's bands, the ledge button, Nunito and the energetic copy
  carry the brand.
- Pills for plain information. A pill means "tap to choose".
- A gesture as the only way to do something.

## Approaches

1. **Feed first (picked).** Three tabs, rooms as a strip, flat rows. Most posts on screen and least to
   learn; the cost is that rooms lose their own tab.
2. **Keep five tabs, clean the look.** Smallest change, but leaves the repeated content and the clipped
   tab.
3. **Rooms first (chat-app style).** Good for busy rooms; ours are still quiet, so most students would
   open onto empty lists.

**Native parts:** `@expo/ui` (SwiftUI / Compose) was considered for sheets and menus. Not added: the
app already has its own branded, tested sheets, and a new native module would need new store builds.
No new dependency in this round.

## Left to the builder

- Splitting `feed-post-card.tsx` (437 lines) so that the row and the detail share one hook for
  reaction, helpful, bookmark, pin, delete, report and block.
- Deleting what loses its last user: `community-hub-view`, `community-hub-waiting-questions`,
  `community-feed-filters` (replaced), the rail in `community-trends` (its `useForumTrends` hook stays: the tag picker and search use it),
  `forum-zones-view`, `community-composer-sheet`, the mobile hub call and its copy keys in both
  languages.
- The exact spring and easing values, from the app's existing motion constants.

## Order

Each stop leaves the app working and gets its own emulator check.

1. Post row + detail screens (the shared pieces).
2. Room list and room page, and moving the links to them.
3. Shell and Akış: single bar, three tabs, strip, filter, bands. Keşfet and Odalar go here.
4. Writing screen.
5. Masalar and Lig.
6. Full pass: 360 / 411, light / dark, TR / EN, large text, screen reader labels.

## Checks

- Unit tests for the new pure helpers: reaction total, question action label, waiting label ("9+"),
  active-filter label, room-bar state (member / guest / pending / announcement). The TR/EN key check
  already exists.
- `typecheck`, `lint` and `test` for `apps/mobile`.
- Emulator run on the scratch database `mentor_community_qa` with real posting, joining, leaving, a
  request room, a poll, photos, accepting an answer, report and block, and losing the network.
- The owner checks iPhone: safe area, keyboard bars, sheets.
- `docs/standards/mobile.md` log and DESIGN.md §11 get the phone rules: flat rows, one bar, three tabs.

## Risks

- Another session works in this same checkout. Only touch the files this round names, and look at
  `git status` before each stop.
- The local `mentor` database misses the newer forum tables, so Topluluk fails on it. The scratch
  database covers QA and is dropped at the end.
