# Social series "Puhu oynuyor": 12 pieces in two weeks

Date: 2026-12-24. Status: **approved by the owner on 2026-12-24. All twelve pieces
are built, approved and scheduled in Metricool to post by themselves (owner's yes: 2026-12-24).** Calendar:
[2026-12-28.md](../../marketing/social/calendar/2026-12-28.md). Plan: [2026-12-24-social-espri-series-plan.md](2026-12-24-social-espri-series-plan.md).
Lines marked *(my call)* were decided by Claude, not by the owner.
Related: [`2026-11-15-social-growth-strategy-design.md`](2026-11-15-social-growth-strategy-design.md) (the "Puhu
oynuyor" lane), [`2026-12-21.md`](../../marketing/social/reports/2026-12-21.md) (weekly report).

## Intent

Make the account feel like a friend, not an advert. About 85% of Instagram Reels viewers leave within three seconds, and
our first frames were empty or showed a logo. The series tests one thing: if a face and a joke are there on frame one, do
people stay and send it to a friend?

## What the owner decided (2026-12-24)

- The owner does not film. Influencer work is on hold.
- All three draft formats stay: reaction video, carousel, real-desk video.

## Non-goals

- No sign-up or download call. The API is down until 1 January 2027 at the earliest and the app is not in the stores yet.
- No ad budget, no new Kling clips, no Higgsfield credits. The series uses art we already have.
- No trending sound: we publish through Metricool, so we use our own music and effects *(my call)*.

## Anti-goals

- A joke that blames or belittles the student. The joke is always on Puhu, in the first person.
- A net, score or rank on screen.
- A logo, address or end card inside the video. Puhu and the account name are the brand *(my call)*.
- Blurry art. The owner sent draft 3 back for this.

## Approaches

| | What | For | Against |
|---|---|---|---|
| **1. Build it into the social kit** (recommended) | The three formats become three templates; text lives in `copy.ts` and `captions.ts` | The banned-word check and the tests run by themselves; the next joke is only text and poses | The first build takes longer than a draft |
| 2. Keep the draft folder | `out/taslak` grows | Fastest | Not in git, no copy check, lost with the machine |
| 3. Edit in CapCut on the phone | The owner edits | Trending sound is possible | Costs the owner's time; Puhu looks different in every video |

Nine of the twelve pieces do not exist yet and a format that works gets more episodes, so 1 pays back within the series.

## The mix: 6 reactions, 3 desk videos, 3 carousels

The first proposal was 5 / 3 / 4. In the last two weeks three of four Reels beat the Instagram median (89 views), while the
two feed posts (one image, one carousel) got 20 and 31. So one carousel became a reaction.

### Reaction videos (TP) · 6–8 s, 9:16

| Id | Title on screen | Scene and lines | Art |
|---|---|---|---|
| TP1 | Annem kapıyı açınca ben | Draft exists: laughs at the phone, the door handle turns, he snaps behind the book. "Meyve getirdim." "Kitabın ters." Built in the promo film's empty study room instead of the drawn one. | `sticker-crying-laughing`, `motion/*` behind a book drawn in code, `room-study` |
| TP2 | 1 Ocak'ta ben | Long list: "05.00 uyanış", "400 soru", "3 deneme", "Telefon yok". Cut, "2 Ocak'ta ben": "Liste çok güzel olmuştu." Cut, "3 Ocak'ta ben": one line left, "25 dakika. Bu oldu!" | `b2-navigasyon`, `sticker-night-shift`, `motion/wave` |
| TP3 | Molam 5 dakikaydı | The clock runs from 5 to 47. Puhu shuts his eyes: "Bakmazsam geçmez." He opens one eye, shuts it again. | `motion/blink`, `p3-wink-peek` |
| TP4 | Deneme sonucu açılırken ben | Eyes shut: "Söyleme." One eye opens: "Dur, söyle." Shut again: "Yok, önce çay." Last frame: Puhu with his mug. The result is never shown. | `motion/blink`, `p3-wink-peek`, `sticker-night-shift` |
| TP5 | "Anlaşıldı mı?" | Puhu, sure of himself: "Anlaşıldı!" One silent second, his eyes slide sideways: "Ne anladık?" | `motion/*` |
| TP6 | Kütüphanede cips açan ben | Giant "HIŞIRRR". Pairs of owl eyes open in the dark and all look at him. "Ağzımda eriyene kadar bekleyeceğim." | `motion/*`, dark room and eyes drawn in code, `rustle` sound |

TP3 takes the place of clip G in `PROMPTS.md` §8 (same joke), so G is no longer waited for.

Art is never shown larger than its own pixels. `motion/*`, the stickers, `p*` and `b*` are 1000 px or more and are fine.
`desk/*`, `read-puhu` (360 px) and `auth/hang-*` (384 px) are too small. Draft 1 shows `desk/*` at three times its size, so
the reading Puhu there is soft; that is why TP1 gets a drawn book.

### Real-desk videos (MA) · 6–8 s, 9:16

| Id | Title on screen | Scene and lines | Clip |
|---|---|---|---|
| MA1 | Sen çözerken ben | Draft exists. "Şey… Sınavda hesap makinesi yok." | Mixkit 4533 |
| MA2 | Yeni defterin ilk sayfası | The hand writes with care. Puhu: "Nefes alma." The pen lifts: "Bir harf kaydı. Yeni defter alıyoruz." | Mixkit 99888, from about 6 s; the last frame is held for the second line |
| MA3 | Cevabından eminken | The hand writes. Puhu: "Emin misin?" The hand pulls back. "Ben de değilim, sadece sordum." | Mixkit 4533 again, from 16.5 s, mirrored *(my call: 99890 shows an English "To do list" once the hand is gone)* |

Rules for clips:

- Read the licence on the clip's **own page**. Only "Mixkit Stock Video Free License"; "Restricted" is personal use only.
  All three were read on 2026-12-24.
- Only a 4K file, cropped to 9:16 and scaled down.
- No face, brand or readable book page. 99888 has a branded notebook on the left and a green laptop screen in the first
  second; both stay outside the crop.
- **Risk:** the camera moves in 99888 and 99890 (4533 stands still). The crop window has to follow the desk so that Puhu
  stays put. Try this first, before any other work on MA2 and MA3. If Puhu visibly slides on the desk, drop the clip: look
  for a still 4K clip, and if there is none, make one more reaction instead.

### Carousels (KA) · 7 cards, 4:5

| Id | Cover | Cards | Last card |
|---|---|---|---|
| KA1 | Her çalışma grubunda bu 5 kişi var | Draft exists | Sen hangisisin? Numaranı yaz, 4 numarayı etiketle. |
| KA2 | Bugün başlamamak için 5 sebep | 1 "Saat 14.07. Tam saat değil." · 2 "Masamı topladım. Bozmaya kıyamadım." · 3 "Kalemleri renk sırasına dizdim. Yoruldum." · 4 "Önce bir motivasyon videosu. Sonra bir tane daha." · 5 "Yarın pazartesi." | Sebep kalmadı. 25 dakikaya var mısın? |
| KA3 | Öğrenci dili sözlüğü | 1 "Hiç çalışmadım." = Konuyu iki kere bitirdim. · 2 "Beş dakikaya başlıyorum." = Önce duş, sonra çay, sonra bakarız. · 3 "Not var mı?" = Defterim var, içi boş. · 4 "Kolaydı." = Son soruyu hâlâ düşünüyorum. · 5 "Yarın erken kalkıyoruz." = Alarm kurmak bedava. | Bir kelime de sen ekle. |

KA2 goes out on a Sunday evening because reason 5 is "Yarın pazartesi."

## Calendar

| Day | Time | Piece | Caption |
|---|---|---|---|
| Mon 28 Dec | 19:00 | TP1 | Bu odada yalnızca ders çalışılıyor. 📖 Sen yakalanınca ne yapıyorsun? |
| Tue 29 Dec | 21:00 | MA1 | Bir tuş daha bastı, saydım. 🧮 Eli hesap makinesine giden arkadaşını etiketle. |
| Wed 30 Dec | 19:00 | KA1 | 4 numara şu an uyanık. 🌙 Grubunu etiketle, herkes numarasını yazsın. |
| Fri 1 Jan | 19:00 | TP2 | Liste hazır, çerçeveletiyorum. 🖼️ Senin listende tek madde kalsa hangisi kalırdı? |
| Sat 2 Jan | 21:00 | TP3 | Saat bana bakıyor, ben ona bakmıyorum. 🙈 Senin en uzun 5 dakikan kaç dakikaydı? |
| Sun 3 Jan | 19:00 | KA2 | Altıncı sebebi arıyorum. 🔍 Seninkini yorumlara yaz. |
| Mon 4 Jan | 21:00 | TP5 | Kafamı salladım, artık geri dönüş yok. 🫡 Yanında oturan arkadaşını etiketle. |
| Tue 5 Jan | 19:00 | MA2 | Defterin 1 sayfası kullanıldı, tertemiz. 📓 Kaç yarım defterin var? |
| Wed 6 Jan | 21:00 | KA3 | Sözlüğün ilk baskısı. 📚 Bir kelime de sen ekle. |
| Thu 7 Jan | 19:00 | TP6 | Paket hâlâ açılıyor. 🤫 Kütüphaneye birlikte gittiğin arkadaşını etiketle. |
| Sat 9 Jan | 21:00 | MA3 | Sormasam olmazdı. 👀 Doğru cevabı değiştirdiğin oldu mu? |
| Sun 10 Jan | 19:00 | TP4 | Çay demlendi, hâlâ bakmadım. 🫖 Sonuca ilk kim bakıyor: sen mi, arkadaşın mı? |

- Two posting times on purpose *(my call)*: almost everything so far went out at 19:00, so 21:00 was never measured.
- Hashtags, five at most: `#yks #tyt #dersçalışma #sınavahazırlık #puhukoç`.
- The AI-content switch on Instagram and TikTok stays on, because Puhu's art is AI-made.
- TikTok refuses PNG in photo posts (the 16 December carousel failed for this), so KA cards are exported as JPEG.
- Metricool's free plan allows 20 posts a month. December shows 17 published. If the three December pieces do not fit, the
  owner posts from the phone. The nine January pieces fit.
- Metricool already holds two old drafts for 2 and 3 January at 19:00, both with the site address in the text. They stay
  drafts during the test.
- Every Metricool post is created as a draft; the owner approves each one.

## Build

- Shared parts (title, speech bubble, sound cues) in one component; TP, MA and KA pieces in their own files. Ids in
  `pieces.ts`, text in `copy.ts` and `captions.ts`.
- Video quality: the kit renders with `jpegQuality: 100` and `crf: 12`. The defaults lost about half of the fabric detail
  in MA1.
- Safe area: text and faces stay below the top 250 px and above the bottom 420 px, and left of x 900 from y 900 down.
- Frame one shows Puhu's face and the title. Something moves within the first two seconds.
- The joke works with the sound off.
- Each stock clip's name, address and licence go into the kit's README.

Order: TP1, MA1 and KA1 first, in time for 28–30 December; then the 1–3 January pieces; then 4–10 January. The owner
approves each group.

## Measuring

| What | Today | It works if |
|---|---|---|
| Viewers who leave in the first 3 s (Instagram Reels) | about 85% | below 70% |
| Views against the account median | Instagram 89, TikTok 154 | two pieces of the format beat it |

Decision day is Thursday 14 January. A video format stays if it passes either test; carousels have only the second one. A
format that passes none is dropped. The influencer question is reopened the same day.

## Checks before posting

1. MA1's claim is confirmed by ÖSYM: calculators are on the list of things not allowed into the building in the
   [2024 YKS guide](https://dokuman.osym.gov.tr/pdfdokuman/2024/YKS/kilavuz_d23052024.pdf) (PDF page 22) and the
   [2026 KPSS Ortaöğretim guide](https://dokuman.osym.gov.tr/web/2026/8/basvuru-kilavuzu-ci4pae-27090228.pdf) (PDF page 18).
2. The hands in the clips belong to adults, with a ring in all three. Fine for organic posts; do not use them in ads aimed
   at high-school students.
3. The owner listens to every video once. Claude can measure sound but cannot hear it.

## Left to the builder

Motion timing, where the effects and bubbles sit, the colours of KA2 and KA3, and which sticker goes on which card. Any
change to the wording goes back to the owner.
