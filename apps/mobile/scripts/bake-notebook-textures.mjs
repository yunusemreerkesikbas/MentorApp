/**
 * Bakes the web notebook's procedural textures into small pictures for the app.
 *
 * The web draws wood, cloth, kraft and leather with SVG `feTurbulence` and CSS gradients, and
 * react-native-svg has neither turbulence nor blur. So the same recipes are rendered once here, in
 * the web's own browser engine. Run again when the web changes one of them, from `apps/mobile`:
 * `node scripts/bake-notebook-textures.mjs`
 *
 * Sources to keep in step: `desk-backdrop.tsx` (woodTile), `notebook-surface.tsx` (COVER_MATERIALS)
 * and `notebook-desk.css`, which is loaded as it is.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const { chromium } = createRequire(at("../../web/package.json"))("@playwright/test");
const OUT = at("../assets/notebooks/");
const css = readFileSync(at("../../web/src/components/notebook-desk/notebook-desk.css"), "utf8");

// encodeURIComponent leaves ' alone, and it would close the style attribute the picture sits in.
const uri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replaceAll("'", "%27")}")`;
const wood = (width, height, frequency, octaves, seed, matrix) => uri(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'><filter id='w' x='0' y='0' width='1' height='1'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='matrix' values='${matrix}'/></filter><rect width='100%' height='100%' filter='url(#w)'/></svg>`);
const grain = (frequency, opacity) => uri(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='3'/></filter><rect width='120' height='120' filter='url(#g)' opacity='${opacity}'/></svg>`);

// The web lays a 640×420 and a 900×520 tile over each other. Both are generated on one 640×840 tile
// here, so a single opaque picture per theme repeats without a seam in either layer.
const FINE = wood(640, 420, "0.0035 0.1", 4, 3, "0 0 0 0 0.09  0 0 0 0 0.05  0 0 0 0 0.02  2.2 0 0 0 -0.95");
const BROAD = wood(640, 840, "0.0022 0.045", 2, 8, "0 0 0 0 0.86  0 0 0 0 0.62  0 0 0 0 0.42  0 1.8 0 0 -0.82");
const COVERS = {
  cloth: "radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,0.16), transparent 60%), repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.05) 0 2px, transparent 2px 4px)",
  kraft: `radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,0.12), transparent 55%), ${grain(0.9, 0.5)}`,
  leather: `radial-gradient(130% 100% at 20% 0%, rgba(255,255,255,0.2), transparent 62%), linear-gradient(160deg, rgba(0,0,0,0.18), transparent 45%), ${grain(1.6, 0.35)}`,
  matte: "radial-gradient(120% 90% at 18% 0%, rgba(255,255,255,0.13), transparent 58%)",
};

const woodHtml = `<div class="desk-wood-grain" data-grain="broad" style='background-image:${BROAD};background-size:640px 840px'></div>
<div class="desk-wood-grain" data-grain="fine" style='background-image:${FINE}'></div>`;
const layer = (kind, body) => `<div class="desk-${kind}-only" style="position:absolute;inset:0">${body}</div>`;
const roomHtml = `<div class="desk-wall"></div><div class="desk-window">
${layer("day", '<span class="desk-sun"></span><span class="desk-cloud" style="left:10%;top:26%"></span>')}${layer("night", '<span class="desk-moon"></span>')}
<span class="desk-hill" style="left:-16%;top:62%;width:76%;height:70%;background:var(--desk-hill-far)"></span>
<span class="desk-hill" style="left:38%;top:68%;width:82%;height:64%;background:var(--desk-hill-near)"></span>
<span class="desk-window-mullion-v"></span><span class="desk-window-mullion-h"></span></div><div class="desk-sill"></div><div class="desk-wall-shade"></div>
<div class="desk-wood">${woodHtml}<div class="desk-wood-edge"></div></div>${layer("day", '<div class="desk-sunpatch"><div class="desk-sunpatch-panes"></div></div>')}`;
// The web phone's scene numbers (`notebooks-shell.tsx`): wall 214, window at 67 %.
const PHONE = "--desk-wall-h:214px;--desk-window-x:261px;--desk-window-w:113px";
const scene = (inner, style = "") => `<div class="mentor-notebook-desk" style="position:absolute;inset:0;${PHONE};${style}">${inner}</div>`;
const SCRIM = '<div class="nb-cover-room-scrim"></div>';

/** name, theme, size on screen, scale of the picture, WebP quality, what to draw. */
const JOBS = [
  ...["day", "night"].flatMap((theme) => [
    [`wood-${theme}`, theme, 640, 840, 1.5, 0.62, scene(`<div style="position:absolute;inset:0;background:var(--desk-wood)">${woodHtml}</div>`)],
    [`room-${theme}`, theme, 390, 844, 0.5, 0.8, scene(`<div class="nb-cover-room"><div class="desk-backdrop">${roomHtml}</div></div>${SCRIM}`)],
    [`blur-${theme}`, theme, 390, 844, 0.5, 0.8, scene(`<div style="position:absolute;inset:-40px;background:var(--desk-wood);filter:blur(6px)">${woodHtml}</div>${SCRIM}`)],
  ]),
  ...Object.entries(COVERS).map(([name, image]) => [`cover-${name}`, "day", 240, 339, 1.3, 0.6,
    // With the cover's own edge shadow (`.nb-book-front`), in px of a 240 px wide book.
    `<div style='position:absolute;inset:0;background-image:${image};box-shadow:inset -6.5px 0 14px rgba(0,0,0,0.16)'></div>`]),
  // The window's light on the wood. The web blends it soft-light; over this wood a plain veil at 0.42 lands on the same colours.
  ["sun", "day", 260, 190, 1, 0.8, `<div class="desk-sunpatch" style="--desk-wall-h:0px;--desk-window-w:113px;top:20px;left:78px;width:127px;height:150px;mix-blend-mode:normal;opacity:.42"><div class="desk-sunpatch-panes"></div></div>`],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
let total = 0;
for (const [name, theme, width, height, scale, quality, body] of JOBS) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><html class="${theme === "night" ? "dark" : ""}"><style>${css}</style><body style="margin:0;background:transparent">${body}</body></html>`);
  await page.waitForTimeout(700); // the theme's 600 ms cross-fade
  const png = await page.screenshot({ omitBackground: true });
  const webp = await page.evaluate(async ([data, w, h, q]) => {
    const image = new Image();
    image.src = data;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, w, h);
    return canvas.toDataURL("image/webp", q).split(",")[1];
  }, [`data:image/png;base64,${png.toString("base64")}`, Math.round(width * scale), Math.round(height * scale), quality]);
  const bytes = Buffer.from(webp, "base64");
  total += bytes.length;
  writeFileSync(`${OUT}${name}.webp`, bytes);
  console.log(name, `${(bytes.length / 1024).toFixed(1)} KB`);
}
console.log("total", `${(total / 1024).toFixed(1)} KB`);
await browser.close();
