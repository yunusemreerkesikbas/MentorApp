# PuhuKoç social launch kit

15 launch pieces (feed, story, reel, X, LinkedIn), 6 Premium pieces (PF1, PF2, PS1, PS2, PR1, PR2), the promo film T1
the feature ads (wave 1: IF1–IF6, IS1–IS6, IR1), the "İşe yarar" carousels (K1, K2) and the waitlist series
"Yerini kap" (WS1–WS3 stories, WR1 reel) and the "Puhu oynuyor" skits (TP, MA, KA), rendered with Remotion.
Feature ads spec: [docs/plans/2026-11-10-feature-ads-design.md](../../docs/plans/2026-11-10-feature-ads-design.md). T1's spec: [docs/plans/2026-11-08-promo-video-design.md](../../docs/plans/2026-11-08-promo-video-design.md).
Spec and posting order: [docs/plans/2026-11-07-social-launch-kit-design.md](../../docs/plans/2026-11-07-social-launch-kit-design.md#posting-order-no-dates).

## Run

- `npm ci`: install.
- `npm run studio`: preview and tweak every piece in the browser.
- `npm run render`: render everything to `out/<id>/` (PNG, JPEG for carousel cards, or MP4 + cover, plus `caption.txt`).
  Render a few with `npm run render -- --only F1,R2`. The copy check runs first and stops on a rule break.
- `npm run render -- --only T1`: the 62 s promo film "Ekrana dalış" (music and effects) to `out/T1/`.
  Its scenes live in `src/t1/`: `timeline.ts` holds every scene and beat, `sfx.ts` places and levels the
  effects (sources and licences in `art-source.local/social/gen/sfx-sources.md`).
- `npm run compare`: check F1–F3, S1–S3, PF1, PF2, IF1 and IS2 against the approved canvas in `reference/`.
- `npm test` and `npm run typecheck` before you post.

## Edit

- On-image text: `src/copy.ts`. Post text, hashtags and alt text: `src/captions.ts`.
- Art lives in `public/art/` and is listed in `src/art.ts`.
- "İşe yarar" carousels (K1, K2) are `TipCard` (`src/components/Tip.tsx`) plus `COPY.K<n>`: card 1 is the cover,
  cards 2–5 are steps. Headline and body lengths are capped by `TIP_LIMITS` (`test/tip.test.ts`).
- ChatGPT prompts for the art that is needed next: [PROMPTS.md](PROMPTS.md). Older prompts are in git; the file says how to get them.
- Premium: when Premium can be bought, set `PREMIUM_SALE_OPEN = true` in `src/copy.ts` and re-render
  `--only PF1,PF2,PS1,PS2,PR1,PR2`. Feed posts and the reels never say ÇOK YAKINDA (they stay on the profile).

## P5 / P6 art

When the owner's art arrives as a keyed PNG:
1. Save it to `public/art/` and add a key in `src/art.ts` (e.g. `p5: "art/p5-speed-study.png"`).
2. P5: swap `ART.readPuhu` for `ART.p5` in `src/pieces/S3.tsx`.
3. P6: add `"p6"` to `END_CARD_PUHU` in `src/art.ts` (a test checks it has no cropped edge), then set `puhu="p6"` on the `EndCard` in `src/pieces/R1.tsx`.
4. `npm run render -- --only S3,R1`.

## Feature ads ("Puhu iş başında" + POV)

- A feed post is `SeriesFeed` (`src/components/Series.tsx`) plus one Puhu and one feature element; a POV
  story is `PovStory` (`src/components/Pov.tsx`) plus one Puhu and the card's rows. Pieces live in
  `src/pieces/IF.tsx`, `IS.tsx` and `IR1.tsx`. The number in an id is the feature (1 odak seansı, 2 haftalık
  plan, 3 Yanlış Defterim, 4 deneme analizi, 5 masa, 6 haftalık lakap).
- New Puhus come from Higgsfield (recipe and credits in the spec). When the render has a studio backdrop
  (gradient, floor shadow) instead of flat magenta, key it with
  `node art-source.local/social/tools/key-studio.mjs in.png out.png` from the repo root, then scale it to
  1400 px into `public/art/`.
- In a story, a full-body Puhu starts at y 760 or lower so it never covers the "dedin." line.
- `caption.txt` of these pieces ends with the paid fields: "Reklam başlığı" (40 characters at most) and "Buton".

## Skits ("Puhu oynuyor")

Spec: [docs/plans/2026-12-24-social-espri-series-design.md](../../docs/plans/2026-12-24-social-espri-series-design.md).

- TP = Puhu reacts, MA = Puhu on a real desk, KA = carousel. Beats, lines and sound cues: `src/skits.ts`. Title box and
  speech bubble: `src/components/Skit.tsx`. No logo, address or end card in the videos.
- Puhu's art is never drawn wider than its file; `motion/*` (1024 px) poses share one foot line, so they can be swapped.
- Carousel cards are JPEG because TikTok refuses PNG.
- MZ = the graduate's series "Puhu mezuna kaldı" ([spec](../../docs/plans/2026-12-25-mezun-series-design.md)), in
  `src/pieces/MZ.tsx`. `Label` names the series over the title. `Voice` is somebody calling from another room: white, from the
  frame's edge. Yellow bubbles stay Puhu's.
- MZ1's costumes are `public/art/mz/{ogretmen,tamirci,doktor}.png`. To swap one, key the new picture (`key-studio.mjs`, see
  above), save it under the same name, set its box in `MZ1_COSTUMES` (`src/skits.ts`) and run `npm test`: it checks the size,
  the frame and where the feet are. Prompts: [PROMPTS.md](PROMPTS.md).
- Cut a stock clip from its 4K file with a crop that is exactly 9:16 and even on both sides (1206x2144); any other crop
  gives non-square pixels and a white line at the frame's sides (`test/skits.test.ts` checks it):
  `ffmpeg -ss 3.1 -t 6.6 -i 4533-2160.mp4 -an -vf "crop=1206:2144:1324:8,scale=1080:1920:flags=lanczos" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p desk-mixkit-4533.mp4`
- If the camera moves, the crop has to follow the desk or Puhu slides on it: `scripts/track-desk.py` does that and prints
  the drift that is left (keep it under 3 px). Needs Python with OpenCV. MA2's clip:
  `python scripts/track-desk.py 99888-2160.mp4 desk-mixkit-99888.mp4 <ffmpeg> --frames 50 204 --ref 126 --left 1290 --top 200 --desk 760 1230 2600 1960`
- `--only` takes ids with commas (`TP5,MA2`); after a space the rest is ignored.

### Stock clips

Read the licence on each clip's own page before you use it; "Restricted" clips are not allowed here.

| File | Clip | Licence |
| --- | --- | --- |
| `public/art/ma/desk-mixkit-4533.mp4` (MA1) | [Mixkit 4533, Woman doing accounts on a calculator](https://mixkit.co/free-stock-video/woman-doing-accounts-on-a-calculator-4533/) | Mixkit Stock Video Free License |
| `public/art/ma/desk-mixkit-4533-b.mp4` (MA3, drawn mirrored) | the same clip, `-ss 16.5 -t 4.6`, `crop=1206:2144:640:8` | Mixkit Stock Video Free License |
| `public/art/ma/desk-mixkit-99888.mp4` (MA2) | [Mixkit 99888, a hand writing in a spiral notebook](https://mixkit.co/free-stock-video/discover/99888/) | Mixkit Stock Video Free License |

`audio/home-ambience.mp3` and `audio/home-music.mp3` are copies of the app's study-room sounds (Pixabay Content License).
