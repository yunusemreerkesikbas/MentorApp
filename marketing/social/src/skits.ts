import type { ArtKey } from "./art";
import { COPY } from "./copy";
import type { DrCue } from "./dr-sfx";
import type { PieceId } from "./pieces";

// "Puhu oynuyor" skits (spec docs/plans/2026-12-24-social-espri-series-design.md): beats in frames at 30 fps, with the
// lines and sound cues that sit on them. TP = Puhu reacts, MA = Puhu on a real desk. No end card, no logo.
export const TP1 = { handle: 42, door: 52, snap: 56, fruit: 84, wrong: 132, flip: 176, end: 216 } as const;
// `press` and `again` are where the hand in the clip hits a calculator key; at `write` it goes back to the paper.
export const MA1 = { press: 15, say: 32, again: 57, out: 94, write: 96, hop: 156, end: 192 } as const;
// Three days, two cuts: `jan2` and `jan3`. The list grows by one item at a time; `tick` marks the one that got done.
export const TP2 = { item2: 14, item3: 26, item4: 38, jan2: 90, say: 98, jan3: 158, tick: 178, done: 184, end: 236 } as const;
// He shuts his eyes; the clock runs on; one eye opens at `peek`, sees the 47th minute land and shuts again.
export const TP3 = { shut: 62, say: 68, out: 134, peek: 140, tick: 152, shut2: 164, end: 194 } as const;
// What the break clock shows: [frame, minutes]. It rushes while he watches and never stops while he does not.
export const TP3_CLOCK: readonly (readonly [number, number])[] = [
  [0, 5], [8, 8], [16, 11], [23, 15], [30, 19], [36, 23], [42, 27], [47, 31], [52, 34], [57, 37],
  [68, 39], [80, 40], [90, 41], [100, 42], [110, 43], [120, 44], [130, 45], [140, 46], [TP3.tick, 47],
];
export const tp3Tick = (frame: number) => TP3_CLOCK.filter(([at]) => frame >= at).pop()!; // the last tick so far
export const tp3Minutes = (frame: number): number => tp3Tick(frame)[1];
// Nods along, very sure; `quiet` is the silent second; at `slide` his eyes go to the desk next to him.
export const TP5 = { say: 20, quiet: 70, slide: 104, ask: 122, end: 190 } as const;
// The hand writes until frame 134 of the clip; at `hold` the pen hangs in the air and the clip stops.
export const MA2 = { say: 22, out: 92, hold: 137, slip: 146, end: 216 } as const;
// The bag opens, the room goes quiet, the owls look up, and then he has to eat the crisp.
export const TP6 = { open: 20, quiet: 62, crisp: 110, say: 124, end: 204 } as const;
// Pairs of eyes in the dark: x, y = middle of the pair, `size` = its width. Kept off his body and his bubble.
export const TP6_EYES: readonly { at: number; x: number; y: number; size: number }[] = [
  { at: 64, x: 930, y: 1010, size: 118 },
  { at: 70, x: 124, y: 880, size: 104 },
  { at: 75, x: 300, y: 478, size: 96 },
  { at: 80, x: 812, y: 470, size: 110 },
  { at: 84, x: 118, y: 1140, size: 114 },
  { at: 88, x: 560, y: 520, size: 88 },
  { at: 92, x: 986, y: 742, size: 92 },
  { at: 96, x: 110, y: 610, size: 100 },
  { at: 100, x: 940, y: 1270, size: 100 },
];
// The hand writes until frame 116 of the clip and pulls back; the clip stops at `hold`.
export const MA3 = { say: 54, out: 112, back: 117, hold: 133, just: 142, end: 206 } as const;
// The result lands at `ready`; one eye opens at `peek`, shuts at `shut`; from `tea` on he has his mug.
export const TP4 = { say: 8, ready: 60, peek: 66, stop: 72, shut: 122, no: 128, tea: 184, end: 238 } as const;

// "Puhu mezuna kaldı" (spec docs/plans/2026-12-25-mezun-series-design.md). The house calls at every `say`; he is in the
// costume by `at`. At `back` it is evening and he is at his desk again; at `look` his eyes find the camera
// and stay there, also when the shelf he put up comes off the wall (`fall`) and hits the floor (`crash`).
export const MZ1 = { say1: 8, say2: 72, say3: 110, back: 152, where: 156, again: 196, look: 208, fall: 212, crash: 225, end: 234 } as const;
// Boxes for the files in public/art/mz: whoever swaps a file sets its box so that his feet end near y 1490.
export const MZ1_COSTUMES: readonly { at: number; art: ArtKey; left: number; top: number; width: number }[] = [
  { at: 44, art: "mzTeacher", left: 20, top: 700, width: 940 },
  { at: 82, art: "mzHandyman", left: 122, top: 756, width: 820 },
  { at: 120, art: "mzDoctor", left: 136, top: 732, width: 800 },
];

export type Line = { at: number; out: number; text: string };
export const SKIT_LINES: Partial<Record<PieceId, Line[]>> = {
  TP1: [
    { at: TP1.fruit, out: TP1.wrong, text: COPY.TP1!.fruit! },
    { at: TP1.wrong, out: TP1.end, text: COPY.TP1!.wrong! },
  ],
  MA1: [{ at: MA1.say, out: MA1.out, text: COPY.MA1!.line! }],
  TP2: [
    { at: 0, out: TP2.jan2, text: COPY.TP2!.title1! },
    { at: 0, out: TP2.jan2, text: COPY.TP2!.item1! },
    { at: TP2.item2, out: TP2.jan2, text: COPY.TP2!.item2! },
    { at: TP2.item3, out: TP2.jan2, text: COPY.TP2!.item3! },
    { at: TP2.item4, out: TP2.jan2, text: COPY.TP2!.item4! },
    { at: TP2.jan2, out: TP2.jan3, text: COPY.TP2!.title2! },
    { at: TP2.say, out: TP2.jan3, text: COPY.TP2!.line! },
    { at: TP2.jan3, out: TP2.end, text: COPY.TP2!.title3! },
    { at: TP2.jan3, out: TP2.end, text: COPY.TP2!.left! },
    { at: TP2.done, out: TP2.end, text: COPY.TP2!.done! },
  ],
  TP3: [{ at: TP3.say, out: TP3.out, text: COPY.TP3!.line! }],
  TP5: [
    { at: TP5.say, out: TP5.quiet, text: COPY.TP5!.sure! },
    { at: TP5.ask, out: TP5.end, text: COPY.TP5!.ask! },
  ],
  MA2: [
    { at: MA2.say, out: MA2.out, text: COPY.MA2!.breath! },
    { at: MA2.slip, out: MA2.end, text: COPY.MA2!.slip! },
  ],
  TP6: [
    { at: TP6.open, out: TP6.quiet, text: COPY.TP6!.noise! },
    { at: TP6.say, out: TP6.end, text: COPY.TP6!.line! },
  ],
  MA3: [
    { at: MA3.say, out: MA3.out, text: COPY.MA3!.sure! },
    { at: MA3.just, out: MA3.end, text: COPY.MA3!.just! },
  ],
  TP4: [
    { at: TP4.say, out: TP4.ready, text: COPY.TP4!.dont! },
    { at: TP4.ready, out: TP4.end, text: COPY.TP4!.ready! },
    { at: TP4.stop, out: TP4.shut, text: COPY.TP4!.wait! },
    { at: TP4.no, out: TP4.tea, text: COPY.TP4!.tea! },
  ],
  MZ1: [
    { at: MZ1.say1, out: MZ1.say2, text: COPY.MZ1!.order1! },
    { at: MZ1.say2, out: MZ1.say3, text: COPY.MZ1!.order2! },
    { at: MZ1.say3, out: MZ1.back, text: COPY.MZ1!.order3! },
    { at: MZ1.where, out: MZ1.again, text: COPY.MZ1!.where! },
    { at: MZ1.again, out: MZ1.end, text: COPY.MZ1!.again! },
  ],
};

export const SKIT_CUES: Partial<Record<PieceId, DrCue[]>> = {
  TP1: [
    { at: TP1.handle, sound: "t1SfxClick", mix: 1 },
    { at: TP1.snap, sound: "t1SfxWhoosh", mix: 0.7 }, // the phone flies off
    { at: TP1.snap + 6, sound: "t1SfxThump", mix: 0.5 }, // the book is up
    { at: TP1.fruit, sound: "t1SfxPop", mix: 0.5 },
    { at: TP1.wrong, sound: "t1SfxPop", mix: 0.6 },
    { at: TP1.flip, sound: "t1SfxPage", mix: 0.8 },
  ],
  MA1: [
    { at: MA1.press, sound: "t1SfxClick", mix: 0.7 },
    { at: MA1.say, sound: "t1SfxPop", mix: 0.6 },
    { at: MA1.again, sound: "t1SfxClick", mix: 0.9 },
    { at: MA1.hop, sound: "t1SfxBlop", mix: 0.3 },
  ],
  TP2: [
    ...[TP2.item2, TP2.item3, TP2.item4].map((at) => ({ at, sound: "t1SfxPop" as const, mix: 0.45 })),
    { at: TP2.jan2, sound: "t1SfxThump", mix: 0.6 }, // the frame is on the wall, the music is off
    { at: TP2.say, sound: "t1SfxPop", mix: 0.5 },
    { at: TP2.jan3 + 1, sound: "t1SfxPage", mix: 0.7 }, // the small note
    { at: TP2.tick, sound: "t1SfxPin", mix: 0.6 },
    { at: TP2.done, sound: "t1SfxSparkle", mix: 0.6 },
  ],
  TP3: [
    ...TP3_CLOCK.slice(1, -1).map(([at]) => ({ at, sound: "t1SfxClick" as const, mix: at < TP3.shut ? 0.8 : 0.7 })),
    { at: TP3.say, sound: "t1SfxPop", mix: 0.5 },
    { at: TP3.peek, sound: "t1SfxBlop", mix: 0.4 }, // one eye opens
    { at: TP3.tick, sound: "t1SfxStamp", mix: 0.8 }, // 47
    { at: TP3.shut2, sound: "t1SfxSnap", mix: 0.6 }, // shut again
  ],
  TP5: [
    { at: TP5.say, sound: "t1SfxPop", mix: 0.6 },
    { at: TP5.quiet, sound: "t1SfxSwitch", mix: 0.6 }, // the music stops with him
    { at: TP5.slide, sound: "t1SfxBlop", mix: 0.4 },
    { at: TP5.ask, sound: "t1SfxPop", mix: 0.5 },
  ],
  MA2: [
    { at: MA2.say, sound: "t1SfxPop", mix: 0.5 },
    { at: MA2.hold - 3, sound: "t1SfxFlick", mix: 0.9 }, // the pen jumps off the paper
    { at: MA2.slip, sound: "t1SfxPop", mix: 0.6 },
  ],
  TP6: [
    { at: TP6.open, sound: "t1SfxRustle", mix: 1 },
    { at: TP6.open + 16, sound: "t1SfxRustle", mix: 0.8 },
    { at: TP6.open + 30, sound: "t1SfxRustle", mix: 0.6 },
    ...TP6_EYES.map((e) => ({ at: e.at, sound: "t1SfxBlop" as const, mix: 0.35 })),
    { at: TP6.crisp + 6, sound: "t1SfxClick", mix: 0.7 }, // the crisp reaches his beak
    { at: TP6.say, sound: "t1SfxPop", mix: 0.5 },
  ],
  MA3: [
    { at: MA3.say, sound: "t1SfxPop", mix: 0.6 },
    { at: MA3.back + 2, sound: "t1SfxFlick", mix: 0.9 },
    { at: MA3.just, sound: "t1SfxPop", mix: 0.6 },
  ],
  TP4: [
    { at: TP4.say, sound: "t1SfxPop", mix: 0.5 },
    { at: TP4.ready, sound: "t1SfxPing", mix: 0.7 }, // the result is in
    { at: TP4.peek, sound: "t1SfxBlop", mix: 0.4 },
    { at: TP4.stop, sound: "t1SfxPop", mix: 0.5 },
    { at: TP4.shut, sound: "t1SfxSnap", mix: 0.6 },
    { at: TP4.no, sound: "t1SfxPop", mix: 0.5 },
    { at: TP4.tea, sound: "t1SfxThump", mix: 0.4 }, // the mug
  ],
  MZ1: [
    ...[MZ1.say1, MZ1.say2, MZ1.say3, MZ1.again].map((at) => ({ at, sound: "t1SfxPop" as const, mix: 0.5 })),
    ...MZ1_COSTUMES.flatMap(({ at }) => [
      { at: at - 3, sound: "t1SfxWhoosh" as const, mix: 0.5 },
      { at, sound: "t1SfxStamp" as const, mix: 0.7 },
    ]),
    { at: MZ1_COSTUMES[1]!.at + 8, sound: "t1SfxThump", mix: 0.6 }, // the shelf lands on his helmet
    ...[8, 13, 18].map((n) => ({ at: MZ1_COSTUMES[2]!.at + n, sound: "t1SfxClick" as const, mix: 0.7 })), // the gauge
    { at: MZ1.back, sound: "t1SfxThump", mix: 0.7 }, // he drops into his chair, the music is off
    { at: MZ1.where, sound: "t1SfxPop", mix: 0.4 },
    { at: MZ1.look, sound: "t1SfxBlop", mix: 0.4 },
    { at: MZ1.crash, sound: "t1SfxThump", mix: 1 },
  ],
};
