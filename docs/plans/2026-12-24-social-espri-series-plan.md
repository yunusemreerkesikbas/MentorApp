# Social series "Puhu oynuyor" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session (the owner approved the
> design and "plan, then the first three pieces" on 2026-12-24). The owner commits; no task commits, schedules or posts.

**Goal:** Build the 12 pieces of the two-week series in the social kit, in three groups the owner approves one by one.

**Architecture:** One shared component file for the skit look (title box, speech bubble) and one for sound cues. Every
piece's beats and sound cues are plain data in `src/skits.ts`, so they can be tested without rendering. Pieces live in
`TP.tsx` (reactions), `MA.tsx` (real desk) and `KA.tsx` (carousels).

**Tech Stack:** Remotion 4.0.541, React 19.3, `@remotion/media`, vitest (all installed; no new dependency).

**Spec:** [`2026-12-24-social-espri-series-design.md`](2026-12-24-social-espri-series-design.md)

## Global Constraints

- All text comes from the spec, word for word. `npm run render` runs the copy check first.
- No logo, address or end card inside a video. No net, score or rank on screen.
- Puhu's art is never drawn wider than its file. `desk/*`, `read-puhu` and `auth/hang-*` are not used.
- Text and faces: y 250–1500, and left of x 900 from y 900 down.
- Frame 0 shows Puhu's face and the title; something moves before frame 60.
- Videos: 30 fps, 6–8 s, `jpegQuality: 100`, `crf: 12`. Carousel cards: 1080x1350 JPEG.
- Stock clips: only "Mixkit Stock Video Free License", cut from the 4K file, listed in the kit's README.
- Hashtags for the series: `#yks #tyt #dersçalışma #sınavahazırlık #puhukoç`.

## Review Focus

1. A viewer with the sound off: every line is on screen long enough to read (at least 1.2 s, plus 0.05 s per letter over 15).
2. A bubble or title that leaves the 1080 px frame or goes under the right rail.
3. A pose swap that makes Puhu jump: all `motion/*` poses share one box and one foot line.
4. A sound cue that starts before frame 0 or after the last frame.
5. TikTok refusing a carousel card (PNG) or Instagram cropping a card that is not 4:5.

1 and 4 are pinned by tests in Task 1; 5 by the render check in Task 2; 2 and 3 by the frame review in Tasks 3 and 4.

---

### Task 1: Kit groundwork

**Files:** Create `src/skits.ts`, `src/components/Skit.tsx`, `src/components/Cues.tsx`, `test/skits.test.ts`. Modify
`src/pieces.ts`, `src/art.ts`, `src/captions.ts`, `src/copy.ts`, `src/pieces/DR.tsx` (use `Cues`), `scripts/render.ts`,
`test/pieces.test.ts`.

**Interfaces, produced:**
- `skits.ts`: `type Line = { at: number; out: number; text: string }`; `TP1`, `MA1` beat objects;
  `SKIT_LINES: Partial<Record<PieceId, Line[]>>`; `SKIT_CUES: Partial<Record<PieceId, DrCue[]>>`.
- `Skit.tsx`: `Title({ children, top?, size? })`, `Bubble({ at, out, left, top, tail, size?, children })`.
- `Cues.tsx`: `Cues({ cues }: { cues: DrCue[] })`, moved out of `DR.tsx`.
- `pieces.ts`: a video whose `endCardFrom` equals `durationInFrames` has no end card.

- [x] Tests first (`test/skits.test.ts`): every cue of `SKIT_CUES` starts at frame 0 or later and lands before the last
      frame; every line of `SKIT_LINES` stays for `36 + 1.5 * max(0, letters - 15)` frames and ends inside the video;
      every TP and MA piece has cues and lines, is 180–240 frames long and has no end card. In `pieces.test.ts`: the id
      list gains `"TP1", "MA1", "KA1"`, and the 2 s end-card rule skips videos without an end card. Run: they fail.
- [x] Add the ids, art keys (`motionRest`, `motionGazeLeft`, `motionGazeRight`, `motionLookDown`, `motionBlink`,
      `motionTalkClosed` from `apps/web/public/mascot/puhu/motion/`; `roomStudy` from the promo film's empty room), sounds
      (`homeAmbience`, `homeMusic` from `apps/web/public/audio/`), copy and captions with alt text.
- [x] `render.ts`: videos with the quality above and `colorSpace: "bt709"`; pieces with `cards` render to `.jpg`
      (quality 95), others stay PNG.
- [x] `npm test`, `npm run typecheck`: green.

### Task 2: KA1 "Her çalışma grubunda bu 5 kişi var"

**Files:** Create `src/pieces/KA.tsx`. Modify `src/Root.tsx`.

- [x] Move the draft's cover, five person cards and last card (`out/taslak/src/index.tsx`, part B) into `KA1`, text from
      `COPY.KA1`, art from `ART`.
- [x] Render. Seven files, all JPEG, 1080x1350. Compare each card with the draft by eye.

### Task 3: MA1 "Sen çözerken ben"

**Files:** Create `src/pieces/MA.tsx`, `public/art/ma/desk-mixkit-4533.mp4` (4K master, crop 1206x2144 at x 1324, y 8, from
3.1 s, 6.6 s, crf 16, about 7 MB). Modify `src/art.ts` (`CLIPS.ma1Desk`), `README.md` (clip name, address, licence).

- [x] Move the draft's part C; beats from `MA1` in `skits.ts`.
- [x] Render. View every sixth frame: clicks land on frames 15 and 57, bubble inside the frame, hand as sharp as the draft.

### Task 4: TP1 "Annem kapıyı açınca ben"

**Files:** Create `src/pieces/TP.tsx`.

- [x] Rebuild the scene in the promo film's empty study room: Puhu on the table, a door drawn over the right-hand shelf
      (behind the book pile), light from the hallway, the mother as a silhouette with the fruit plate.
- [x] The book is drawn in code and turns as one object: upside down with the title on our left, then the right way up with
      the title on our right. Puhu's poses are `motion/*`.
- [x] Beats: laugh 0–42, handle 42, book up 56, "Meyve getirdim." 84, "Kitabın ters." 132, turn 176, end 216.
- [x] Render. View every sixth frame.

### Task 5: Group 1 gate

- [x] `npm test`, `npm run typecheck`, video length and codec, sound peak below 0 dB, all frames decode.
- [x] Show the owner the three pieces. **Stop until they answer.** Approved 2026-12-24.

### Task 6: Group 2 (1–3 January): TP2, TP3, KA2

Same steps as Tasks 1–4: text, beats, cues and tests first, then the piece, then the frame review. TP3 and TP4 share one
"eyes shut, one eye opens" helper, so build it here (`ShutPuhu` in `TP.tsx`: `motionBlink` with the open lens of
`motionGazeLeft` clipped on top; `p3` has another body and would jump).

- [x] Build, tests, render, frame review.
- [x] Show the owner the three pieces. **Stop until they answer.** Approved 2026-12-24.

### Task 7: Group 3 (4–10 January): TP5, MA2, KA3, TP6, MA3, TP4

- [x] First the clips: cut 99888 and 99890 with a crop window that follows the desk, put a still Puhu on it, look at it.
      If he slides, apply the spec's fallback before building MA2 or MA3. 99888 kept (drift under 2 px); 99890 dropped, MA3
      uses a later stretch of 4533.
- [x] Then the six pieces, same steps.
- [x] Show the owner the six pieces. **Stop until they answer.** Approved 2026-12-24.

### Task 8: Posting

- [x] After each gate, and only with the owner's yes, create the approved pieces as Metricool drafts on the spec's dates.
  All twelve are in (28 December to 10 January). The owner said yes to going live on 2026-12-24: all are scheduled.
- [x] Write `marketing/social/calendar/2026-12-28.md` in the form of `2026-12-10.md`.
