import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { expect, it } from "vitest";
import { ART, CLIPS } from "../src/art";
import { PIECES, type PieceId } from "../src/pieces";
import { MA1, MA2, MA3, MZ1, MZ1_COSTUMES, SKIT_CUES, SKIT_LINES, TP1, TP2, TP3, TP3_CLOCK, TP4, TP5, TP6, TP6_EYES, tp3Minutes } from "../src/skits";
import { SFX } from "../src/t1/sfx";

// "Puhu oynuyor" skits (spec docs/plans/2026-12-24-social-espri-series-design.md) and the graduate's series, MZ
// (docs/plans/2026-12-25-mezun-series-design.md).
const skits = PIECES.filter((p) => /^(TP|MA|MZ)\d$/.test(p.id));

it("lists the videos in posting order", () => {
  expect(skits.map((p) => p.id)).toEqual(["TP1", "MA1", "TP2", "TP3", "TP5", "MA2", "TP6", "MA3", "TP4", "MZ1"]);
});

it.each(skits.map((p) => [p.id, p] as const))("%s is a 6–8 s reel without an end card", (_, p) => {
  expect(p.format).toBe("reel");
  expect(p.video!.fps).toBe(30);
  expect(p.video!.durationInFrames).toBeGreaterThanOrEqual(180);
  expect(p.video!.durationInFrames).toBeLessThanOrEqual(240);
  expect(p.video!.endCardFrom).toBe(p.video!.durationInFrames);
  expect(p.video!.music).toBeUndefined();
});

it.each(skits.map((p) => [p.id, p] as const))("%s keeps every sound cue inside the video", (id, p) => {
  const cues = SKIT_CUES[id as PieceId]!;
  expect(cues.length).toBeGreaterThan(2);
  for (const c of cues) {
    expect(c.at - SFX[c.sound].hit, `${c.sound}@${c.at}`).toBeGreaterThanOrEqual(0);
    expect(c.at, `${c.sound}@${c.at}`).toBeLessThan(p.video!.durationInFrames);
    expect(c.mix).toBeGreaterThan(0);
    expect(c.mix).toBeLessThanOrEqual(1);
  }
});

// Sound off, first watch: 1,2 s for a short line, 0,05 s more for each letter over 15.
it.each(skits.map((p) => [p.id, p] as const))("%s leaves every line up long enough to read", (id, p) => {
  const lines = SKIT_LINES[id as PieceId]!;
  expect(lines.length).toBeGreaterThan(0);
  for (const l of lines) {
    expect(l.text, id).toBeTruthy();
    expect(l.out - l.at, l.text).toBeGreaterThanOrEqual(36 + 1.5 * Math.max(0, l.text.length - 15));
    expect(l.out, l.text).toBeLessThanOrEqual(p.video!.durationInFrames);
  }
});

it("matches each video's length to its beats", () => {
  const length = (id: PieceId) => PIECES.find((p) => p.id === id)!.video!.durationInFrames;
  expect(length("TP1")).toBe(TP1.end);
  expect(length("MA1")).toBe(MA1.end);
  expect(length("TP2")).toBe(TP2.end);
  expect(length("TP3")).toBe(TP3.end);
  expect(length("TP5")).toBe(TP5.end);
  expect(length("MA2")).toBe(MA2.end);
  expect(length("TP6")).toBe(TP6.end);
  expect(length("MA3")).toBe(MA3.end);
  expect(length("TP4")).toBe(TP4.end);
  expect(length("MZ1")).toBe(MZ1.end);
});

it("lands each of MZ1's costumes while the order for it is still up", () => {
  expect(MZ1_COSTUMES).toHaveLength(3);
  MZ1_COSTUMES.forEach((c, i) => {
    const order = SKIT_LINES.MZ1![i]!;
    expect(c.at, order.text).toBeGreaterThan(order.at);
    expect(c.at, order.text).toBeLessThan(order.out);
  });
});

// The files are swapped when new art arrives. Another shape must not end up blown up, off the frame, under the
// bubbles, or with its feet in the air.
it("draws MZ1's costumes at their own size or smaller, standing in the frame", async () => {
  for (const c of MZ1_COSTUMES) {
    const file = path.resolve("public", ART[c.art]);
    const { width } = await sharp(file).metadata();
    const { info } = await sharp(file).trim({ threshold: 10 }).toBuffer({ resolveWithObject: true });
    const k = c.width / width!;
    const [left, top] = [c.left - info.trimOffsetLeft! * k, c.top - info.trimOffsetTop! * k];
    expect(k, c.art).toBeLessThanOrEqual(1);
    expect(left, c.art).toBeGreaterThanOrEqual(0);
    expect(left + info.width * k, c.art).toBeLessThanOrEqual(1080);
    expect(top, c.art).toBeGreaterThanOrEqual(690);
    expect(Math.abs(top + info.height * k - 1490), c.art).toBeLessThanOrEqual(30);
  }
});

it("runs TP3's break from 5 to 47 minutes, and lands the last one while the eye is open", () => {
  expect(tp3Minutes(0)).toBe(5);
  expect(tp3Minutes(TP3.tick - 1)).toBe(46);
  expect(tp3Minutes(TP3.tick)).toBe(47);
  expect(tp3Minutes(TP3.end)).toBe(47);
  for (let i = 1; i < TP3_CLOCK.length; i++) {
    expect(TP3_CLOCK[i]![0]).toBeGreaterThan(TP3_CLOCK[i - 1]![0]);
    expect(TP3_CLOCK[i]![1]).toBeGreaterThan(TP3_CLOCK[i - 1]![1]);
  }
  expect(TP3.tick).toBeGreaterThan(TP3.peek);
  expect(TP3.tick).toBeLessThan(TP3.shut2);
});

it("opens every pair of eyes in TP6 in the silence between the bag and his line, clear of the title", () => {
  expect(TP6_EYES.length).toBeGreaterThanOrEqual(8);
  for (const e of TP6_EYES) {
    expect(e.at).toBeGreaterThanOrEqual(TP6.quiet);
    expect(e.at).toBeLessThan(TP6.say - 10);
    expect(e.x).toBeGreaterThanOrEqual(e.size); // the whole pair is in the frame
    expect(e.x).toBeLessThanOrEqual(1080 - e.size);
    expect(e.y).toBeGreaterThan(400);
  }
});

// The hand stops in mid-air: the clip must still have the frame it is held on.
it.each([["ma2Desk", MA2.hold], ["ma3Desk", MA3.hold]] as const)("holds %s on a frame the clip has", (key, hold) => {
  const mp4 = readFileSync(path.resolve("public", CLIPS[key]));
  const stsz = mp4.indexOf("stsz"); // MP4 sample sizes: version, common size, then the number of frames
  expect(mp4.readUInt32BE(stsz + 12)).toBeGreaterThan(hold);
});

it.each(["KA1", "KA2", "KA3"] as const)("makes %s a 7-card feed carousel", (id) => {
  expect(PIECES.find((p) => p.id === id)).toMatchObject({ format: "feed", cards: 7 });
});

// A crop at an odd width makes ffmpeg write a 1214:1215 pixel shape, and the browser then leaves a white line at each side.
it("cuts the stock clips with square pixels", () => {
  const clips = Object.entries(CLIPS).filter(([key]) => /^ma\d/.test(key));
  expect(clips.length).toBeGreaterThan(0);
  for (const [key, file] of clips) {
    const mp4 = readFileSync(path.resolve("public", file));
    const pasp = mp4.indexOf("pasp"); // MP4 pixel aspect ratio box: two 32-bit numbers after the name
    if (pasp >= 0) expect(mp4.readUInt32BE(pasp + 4), key).toBe(mp4.readUInt32BE(pasp + 8));
  }
});
