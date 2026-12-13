import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { woodTiles } from "./notebooks-view.ts";

const folder = fileURLToPath(new URL("../../assets/notebooks/", import.meta.url));

test("wood tiles cover the desk with no gap", () => {
  assert.deepEqual(woodTiles(390, 1000), [{ x: 0, y: 0 }, { x: 0, y: 840 }]);
  assert.deepEqual(woodTiles(700, 840), [{ x: 0, y: 0 }, { x: 640, y: 0 }]);
  assert.deepEqual(woodTiles(390, 0), []);
});

test("every baked notebook picture is there and the set stays inside its 400 KB budget", () => {
  const pictures = readdirSync(folder).filter(name => name.endsWith(".webp")).sort();
  assert.deepEqual(pictures, ["blur-day.webp", "blur-night.webp", "cover-cloth.webp", "cover-kraft.webp", "cover-leather.webp",
    "cover-matte.webp", "room-day.webp", "room-night.webp", "sun.webp", "wood-day.webp", "wood-night.webp"]);
  assert.ok(pictures.reduce((total, name) => total + statSync(folder + name).size, 0) <= 400 * 1024);
});

/** Reads the font's format 4 character map: enough to ask whether a letter has a glyph. */
function hasGlyph(font: Buffer, char: string): boolean {
  const tables = font.readUInt16BE(4);
  const entry = Array.from({ length: tables }, (_, i) => 12 + i * 16).find(at => font.toString("latin1", at, at + 4) === "cmap")!;
  const cmap = font.readUInt32BE(entry + 8);
  const subtables = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, i) => cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4));
  const map = subtables.find(at => font.readUInt16BE(at) === 4)!;
  const segments = font.readUInt16BE(map + 6) / 2;
  const code = char.codePointAt(0)!;
  for (let i = 0; i < segments; i += 1) {
    const end = font.readUInt16BE(map + 14 + i * 2);
    const start = font.readUInt16BE(map + 16 + (segments + i) * 2);
    if (code >= start && code <= end) return true;
  }
  return false;
}

test("the printed notebook font has every Turkish letter", () => {
  const font = readFileSync(folder + "Fraunces-Notebook.ttf");
  for (const letter of "DefterlerimYanlış ğüşıöçĞÜŞİÖÇ…’1234") assert.ok(hasGlyph(font, letter), letter);
  assert.equal(hasGlyph(font, "Ж"), false);
  assert.ok(font.length < 80 * 1024);
});
