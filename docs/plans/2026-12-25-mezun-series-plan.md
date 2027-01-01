# Social series "Puhu mezuna kaldı" · MZ1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session. The owner approved the design
> on 2026-12-25 and commits the work. MZ2–MZ4 wait for the decision day, 14 January.

**Goal:** Build episode 1 (MZ1) in the social kit and give the owner the ChatGPT prompts for its three 3D costumes.

**Architecture:** Beats, lines and sound cues are plain data in `src/skits.ts`, like the other skits. The series label and the
house's off-screen voice go into `src/components/Skit.tsx`; the episode is `src/pieces/MZ.tsx`, which reuses the study room of
`TP.tsx`. The three costumes are files with fixed names, so new art needs no code beyond their boxes.

**Tech Stack:** Remotion 4.0.541, React 19.3, vitest (all installed; no new dependency).

**Spec:** [`2026-12-25-mezun-series-design.md`](2026-12-25-mezun-series-design.md)

## Global Constraints

- All text comes from the spec, word for word. No logo, address, end card, exam date or countdown.
- 30 fps, 6–8 s, 1080x1920. Text and faces inside y 250–1500, and left of x 900 from y 900 down.
- Frame 0 shows the label, the title and Puhu's face.
- Art is never drawn larger than its file.
- Nothing is posted or scheduled in this plan.

## Storyboard (frames at 30 fps)

| Beat | Frames | On screen |
|---|---|---|
| Morning | 0–44 | Puhu sits at the table over a question sheet that is still blank. At 8 a white bubble comes in from the left edge: "Evdesin ya, kardeşine ders anlat." |
| Teacher | 44–82 | Yellow card opens from his middle. His little brother sits in front and looks the other way |
| Handyman | 82–120 | Order from the right edge at 72. Blue card. The shelf lies across his helmet and rocks |
| Doctor | 120–152 | Order from the left edge at 110. Light-blue card. The needle of a blood-pressure gauge climbs and shakes |
| Evening | 152–196 | Hard cut, music off, room dark, lamp on. The shelf hangs crooked on the wall, the sheet is still blank. "Nerede kalmıştım?" |
| Again | 196–234 | "Evdesin ya…" from the left edge. His eyes go to the voice, then into the camera. Push-in. The shelf he put up comes off the wall behind him (212) and hits the floor (225); he does not look. The loop starts with the same words |

The dark room, the crooked shelf and its fall, the brother and the gauge are staging, not new text.

## Review Focus

1. Sound off, first watch: which lines are the house's and which are Puhu's? (White from the edge, yellow with a tail to him.)
2. A bubble, the label or the title that leaves the frame or goes under the right rail.
3. Puhu behind the table: the cut line along the table, the books and the lamp.
4. The jump from the last frame to the first one.
5. New costume files with another shape: a box that crops them or draws them larger than they are.

1 and 3 to 5 are checked by eye on stills. 2 is checked by eye and by the reading-time test.

---

### Task 1: Beats, text and kit parts

**Files:** Modify `src/pieces.ts`, `src/copy.ts`, `src/captions.ts`, `src/skits.ts`, `src/art.ts`, `src/components/Skit.tsx`,
`test/skits.test.ts`, `test/pieces.test.ts`. Create `public/art/mz/{ogretmen,tamirci,doktor}.png`.

**Produces:** `MZ1 = { say1: 8, say2: 72, say3: 110, back: 152, where: 156, again: 196, look: 208, fall: 212, crash: 225,
end: 234 }`; `MZ1_COSTUMES` (frame, art key and box of each costume: 44, 82, 120); `Label({ children })` and `Voice({ at, out, side, top, size?, children })` in `Skit.tsx`; art keys `mzTeacher`,
`mzHandyman`, `mzDoctor`; `MZ_TAGS`.

- [x] Tests first: `skits.test.ts` covers `/^(TP|MA|MZ)\d$/`, lists MZ1 last and pins its length to `MZ1.end`; every costume
      lands while its own order is on screen; `pieces.test.ts` gains `"MZ1"` after `"TP4"`; no costume box is wider than its file.
      Run: they fail.
- [x] Add the id, copy, caption with alt text, beats, lines, cues, art keys and the two components. Tests pass.

### Task 2: The episode

**Files:** Create `src/pieces/MZ.tsx`. Modify `src/Root.tsx`, `src/pieces/TP.tsx` (export the room helpers).

- [x] Build the storyboard. Stills of every beat, looked at at full size and at phone size, fixed until the Review Focus holds.
- [x] Render `--only MZ1`. Length, size, sound peak below 0 dB, frames decode, first and last frame side by side.

### Task 3: Prompts for the owner

**Files:** Modify `PROMPTS.md`, `README.md`. Copy four reference pictures to `art-source.local/social/gen/mz-referans/`.

- [x] Three messages for one ChatGPT chat: teacher, handyman, doctor; a fourth, the little brother, is optional. Magenta ground, no text, same body and camera as the
      reference, no red cross or red crescent on the doctor (protected emblems).

### Task 4: Gate

- [x] `npm test`, `npm run typecheck`. Show the owner the video and the prompts. Staging approved on 2026-12-26, with the falling shelf.
- [ ] After the art arrives: key it, set the boxes, render again, show it. Then a Metricool draft for Friday 8 January, 21:00.
