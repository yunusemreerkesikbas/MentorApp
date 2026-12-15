# Mobile "Coin ve XP" and "Davet et" sheets — design

Date: 2026-12-15 · Branch: `codex/mobile-testflight-fixes` (the owner's uncommitted work is present; the owner commits) ·
Canvas (12 screens): https://claude.ai/artifact/TWr4WCGNUZQeJ5eov9pyDz

## Intent

The owner sent two iPhone screenshots of Ayarlar → Kazanımlar and asked for both sheets to be redesigned,
either matching the web or better than it. What is wrong today:

- **Bakiyen:** the Coin amount is written twice and "Premium'a dahil" twice on every card. Four tall cards
  push the history far down. A Premium member opens the sheet to a big "0 Coin". "Bakiye" is a word
  `voice.md` forbids for Coin. The end of the list is cut by a white strip.
- **Davet et:** the share action is a small grey chip that overflows its card, while the code, which does
  nothing when tapped, looks like the main button. "0 dönüşüm" is jargon. The friends who joined are not named. The
  line saying what the inviter will see is missing. While loading, or on an error, the sheet is empty.

**Success:** a student sees in one glance what they have and what it opens, and sends an invite with one
thumb tap.

## Owner decisions (2026-12-15)

| Topic | Decision |
|---|---|
| Coin sheet | B · "Coin rafı" |
| Invite sheet | B · "Masaya çağır" |
| Name | "Coin ve XP" replaces "Bakiyen" in the settings row and the sheet title |
| Scope | Mobile only. The web stays as it is. |

## Approaches considered

| | What it is | Trade-off |
|---|---|---|
| Coin A | The web's layout, tidied | Cheapest and equal to the web, but stays a long stack of cards |
| **Coin B (picked)** | One hero, then four slim rows, history in a second tab | Everything fits one screen. Looks different from the web |
| Coin C | A ring towards the next thing to open | Most motivating, but hides the other three and is empty for Premium |
| Davet A | Plain card with the code | Fast, says nothing about studying together |
| **Davet B (picked)** | A study table seen from above, friends sit down as they join | Carries the "masaya çağır" line and uses art already in the app |
| Davet C | A torn ticket | Pretty, but looks like a discount coupon, and there is no discount on mobile |

## 1. Coin ve XP

From top to bottom:

1. **Hero card.** A large Coin number, "Çalışarak kazandın, dilediğini aç!" (at 0 Coin: "İlk görevini yap, Coin'ler gelsin!"), Puhu with his book. Below a
   hairline: level art, "Seviye 1 · Civciv", "210 / 1.000 XP" and the bar. At the top level the bar
   gives way to `journey_complete`. Pending Coin, if any, is one extra line: "+{n} Coin yolda".
2. **Tabs:** "Coin ile aç" | "Hareketler".
3. **Coin ile aç:** four rows with a hairline between them. The whole row is the button and takes the student to that
   screen, as the buttons do today. Under the rows: "Satıra dokunmak Coin harcamaz."
4. **Hareketler:** the last 20 entries grouped by day (Bugün, Dün, date), Coin or star icon, signed amount.
5. **Pinned button:** "Görevleri yap, Coin topla" opens the Görevler sheet.

**Premium member:** XP leads the hero ("210 XP", "Premium'dasın, Coin harcamadan açarsın!"),
the first tab is "Sana açık", the button is "Görevleri yap, XP topla". "0 Coin" is never shown. Coin left
from before Premium is one line: "{n} Coin'in de duruyor."

### Row states

The row reads `status` first and `cost` second, because the API can send a cost to a Premium member too.
A row is a button only when `canOpen` is true.

| API status | Right side | Line under the title |
|---|---|---|
| `AVAILABLE` | Blue pill with the price | The row's own line (table below) |
| `INSUFFICIENT_COIN` | Grey pill with the price | Small bar + "{n} Coin kaldı" |
| `PREMIUM_INCLUDED`, `INCLUDED` | "Açık" in green | The row's own Premium line |
| `ALREADY_UNLOCKED` | "Açık" in green | Plan: "Taslağın seni bekliyor" · Analysis: "Bu haftanınki açık" |
| `LIMIT_REACHED` | none | Notebook: "{used} ek yerin de açık" · Analysis: "Bu dönemki açma hakların doldu" |
| `DAILY_LIMIT_REACHED` | none | "Hakkın doldu, 24 saat içinde yenilenir" |
| `REVIEW_NOT_READY` | none | "Bu haftanın raporu henüz hazır değil" |
| `NEEDS_EXAM` | none | "Önce profilinden sınavını seç" |
| `UNAVAILABLE` | none | "Şu an kapalı". Exception: a Premium member who used up the day's messages also gets this status, with `dailyRemaining: 0`. That row says "Mesaj hakkın doldu, yakında yenilenir" |

| Row | Title | Line | Premium line |
|---|---|---|---|
| `COACH_CHAT` | Puhu'ya bir mesaj | "{n} mesaj hakkın var" while messages are free or included; with a Coin price "Takıldığın yeri sor", so the count does not read as free messages | same |
| `NOTEBOOK_SLOT` | Bir defter daha | Kalıcı, hep senin | Daha çok defter yerin var |
| `PLAN_PREVIEW` | Puhu'yla plan taslağı | Haftanı Puhu kursun | same |
| `DEEP_ANALYSIS` | Haftalık derin analiz | Bu haftanın raporu için | Her hafta raporunla gelir |

## 2. Davet et

1. **Table scene.** The round table from above with four cushions: "Sen", then up to three friends by first
   name, newest first. While nobody has joined, Puhu sits on one cushion: "Puhu yer tutuyor". An empty cushion shows
   "+" and opens the share sheet.
2. **Headline.** Nobody yet: "Arkadaşını masaya çağır, birlikte çalışın!" / "Arkadaşın Premium'a geçince sana
   {n} Coin gelir." Someone joined: "Masan doluyor!" / "{joined} arkadaşın katıldı, {converted} tanesi Premium'a geçti.
   Sıradaki Premium'da yine {n} Coin senin." With no conversions the Premium part is left out.
   The sheet gives a count and never says which friend went Premium.
3. **Code row.** "Davet kodun" + the code + "Kopyala", which turns into "Kopyalandı" for two seconds.
4. **Pinned button:** "Davet gönder", the system share sheet with today's message and link. Under it, only
   when `canRedeem`: "Davet kodun mu var?".
5. **Code entry** replaces the content of the same sheet, so no sheet opens over a sheet: "Seni biri mi
   çağırdı?", "Kodunu gir, masada yan yana oturun!", the field, and right under it "Davet eden kişi katıldığını görecek.
   Premium'a geçersen ona Coin düşer." Buttons: "Kodu kullan", "Vazgeç". Errors appear under the
   field and the typed code stays.
6. **After a code was used:** the link is replaced by "{name} davetiyle geldin!".

## 3. Shared by both

- **Loading:** a skeleton in the shape of the hero and rows, or of the scene and code row. **Error:** one
  sentence and "Tekrar dene". In the Coin sheet the hero, rows and history fail separately, so one broken
  request does not empty the sheet.
- Both sheets have a pinned button, which also removes the white strip that cuts the list.
- Light and dark from theme tokens, touch targets of at least 48, one screen-reader sentence per row
  (title, state, price). No new animation, so nothing to switch off for reduced motion.
- All new copy in Turkish and English. Keys that lose their last user are deleted.

## My calls, please correct

- The friend's web discount is not mentioned on mobile. It applies only to web checkout, and the stores
  restrict pointing to other payment routes.
- "Coin nakit değildir" and "XP harcanmaz" leave the sheet. Nothing on the screen suggests otherwise now.
- The Görevler sheet only opens from the new button. Its design is untouched.

## Build

No API change, no migration, no new dependency, no new art.

| File (`apps/mobile/src`) | Change |
|---|---|
| `components/settings/economy-card.tsx` | Keeps only the three rows and which sheet is open |
| `components/settings/coin-sheet.tsx` | New: hero, tabs, rows |
| `components/settings/coin-history.tsx` | New: history tab |
| `components/settings/invite-sheet.tsx` | New: replaces `friend-invite-card.tsx`, which is deleted |
| `components/settings/invite-table.tsx` | New: the table scene |
| `lib/economy-sheets.ts` + `.spec.ts` | New: status → row state, history by day, seats |
| `i18n/tr.ts`, `i18n/en.ts` | New keys, unused ones removed |

Reused: `FormSheet`, `LedgeButton`, `ProgressLine`, `SlidingTabs`, `Skeleton`, `CoinsGlyph`, level art, the
table and cushion art from `study-room.tsx`, `expo-clipboard`.

**Proof:** unit tests for `economy-sheets.ts` covering every status, typecheck, lint, then the Android emulator in light
and dark: free, short of Coin, Premium, no friends, friends joined, wrong code, offline. An iPhone
check stays with the owner.

## Not in this round

The web cards, the Görevler sheet, Coin prices and rules, and the shared sheet padding for other sheets
that have no pinned button.
