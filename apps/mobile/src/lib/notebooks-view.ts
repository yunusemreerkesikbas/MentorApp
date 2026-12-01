import type { NotebookContentsPageDto, NotebookInkStroke, NotebookPageDoc, NotebookPageItem, VisionBoardTextItem } from "@mentor/types";
import { NOTEBOOK_INK_MAX_TOTAL_POINTS, NOTEBOOK_PAGE_MAX_STROKES, notebookPageIndexSchema } from "@mentor/validation";

export function nextPageIndex(pages: Pick<NotebookContentsPageDto, "pageIndex">[]) {
  return pages.reduce((next, page) => Math.max(next, page.pageIndex + 1), 0);
}
export function readPageParam(raw?: string) {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const page = notebookPageIndexSchema.safeParse(raw);
  return page.success ? page.data : null;
}
export function itemPlacement(doc: NotebookPageDoc, id: string) {
  const row = doc.items.length % 4;
  return { id, x: 52, y: 68 + row * 350, width: 968, height: 320, rotation: 0, opacity: 1,
    z: doc.items.reduce((top, item) => Math.max(top, item.z + 1), 0) };
}
export function newWriting(doc: NotebookPageDoc, id: string, color: string): VisionBoardTextItem {
  return { ...itemPlacement(doc, id), kind: "text", text: "", font: "body", size: 44,
    color, bold: false, italic: false, align: "left", lineHeight: 1.3, letterSpacing: 0, background: null };
}
export function replacePageItem(doc: NotebookPageDoc, item: NotebookPageItem): NotebookPageDoc {
  return { ...doc, items: doc.items.map((old) => old.id === item.id ? item : old) };
}
export function strokeCoordinates(points: number[]) {
  const pairs: string[] = [];
  for (let pos = 0; pos < points.length; pos += 3) pairs.push(points[pos] + "," + points[pos + 1]);
  return pairs.join(" ");
}

export function appendStroke(doc: NotebookPageDoc, stroke: NotebookInkStroke, maxStrokes: number, maxPoints: number): NotebookPageDoc {
  if (doc.ink.length >= maxStrokes) return doc;
  const usedPoints = doc.ink.reduce((total, line) => total + line.points.length / 3, 0);
  const remaining = maxPoints - usedPoints;
  if (remaining < 2) return doc;
  const points = stroke.points.slice(0, remaining * 3);
  return { ...doc, ink: [...doc.ink, { ...stroke, points }] };
}

type Ink = NotebookPageDoc["ink"];
export type NotebookInkHistory = { doc: NotebookPageDoc; past: Ink[]; future: Ink[] };
export type NotebookInkEdit =
  | { type: "draw"; stroke: NotebookInkStroke }
  | { type: "erase"; ids: ReadonlySet<string> }
  | { type: "undo" }
  | { type: "redo" };

const MAX_INK_HISTORY = 30;

export function editNotebookInk(state: NotebookInkHistory, action: NotebookInkEdit): NotebookInkHistory {
  const { doc, past, future } = state;
  if (action.type === "undo") {
    const ink = past.at(-1);
    return ink ? { doc: { ...doc, ink }, past: past.slice(0, -1), future: [...future, doc.ink] } : state;
  }
  if (action.type === "redo") {
    const ink = future.at(-1);
    return ink ? { doc: { ...doc, ink }, past: [...past, doc.ink], future: future.slice(0, -1) } : state;
  }
  let next: NotebookPageDoc;
  if (action.type === "draw") {
    next = appendStroke(doc, action.stroke, NOTEBOOK_PAGE_MAX_STROKES, NOTEBOOK_INK_MAX_TOTAL_POINTS);
  } else {
    const ink = doc.ink.filter(stroke => !action.ids.has(stroke.id));
    next = ink.length === doc.ink.length ? doc : { ...doc, ink };
  }
  return next === doc ? state : { doc: next, past: [...past, doc.ink].slice(-MAX_INK_HISTORY), future: [] };
}

/** Web `due_strip`: only the mistake book has a review schedule, and nothing due means no chip. */
export function dueChipCount(book: { kind: string; dueCount?: number } | undefined): number | null {
  return book?.kind === "MISTAKE" && book.dueCount ? book.dueCount : null;
}

// ---- Desk book: the web desk's arithmetic (`apps/web/src/lib/notebook-desk.ts`), kept identical.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any namespace's typed `t` fits
type Translate = (key: any, params?: Record<string, string | number>) => string;
type BookSummary = { kind: string; title: string | null; pageCount: number; dueCount: number; subjectName: string | null; subjectRef: string | null };

/** What is printed on a closed book: label, page count, the sticky due note, the subject tape. */
export function bookFace(item: BookSummary, t: Translate) {
  const mistake = item.kind === "MISTAKE";
  return {
    title: item.title ?? t("coverTitle"),
    meta: t("pages", { n: item.pageCount }),
    dueLabel: mistake && item.dueCount > 0 ? t("deskDue", { count: item.dueCount }) : null,
    tape: !mistake && item.subjectName ? { key: item.subjectRef ?? item.subjectName, name: item.subjectName } : null,
    tabs: mistake ? Math.max(0, Math.min(5, Math.floor(item.dueCount))) : 0,
  };
}

/** Page-block thickness as a share of the book's width (percent): grows with pages, stops before a brick. */
export function bookThickness(pageCount: number) {
  return Number(Math.min(7.2, 2.6 + Math.max(0, Math.floor(pageCount)) * 0.36).toFixed(2));
}

export const TAPE_COLORS = ["#8fbef0", "#9fd6ad", "#f0aab3", "#f0cd8c", "#c3b5f2", "#9ad8d0"] as const;

/** FNV-1a: a book keeps the same tape and pose on every visit. */
export function hashSeed(value: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function tapeColor(subjectKey: string) {
  return TAPE_COLORS[hashSeed(subjectKey) % TAPE_COLORS.length];
}

/** Mixes `#rrggbb` towards black (negative) or white (positive): boards and edges are the cover in other light. */
export function shadeHex(hex: string, amount: number) {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(value)) return hex;
  const target = amount < 0 ? 0 : 255;
  const share = Math.min(1, Math.abs(amount));
  const channel = (shift: number) => {
    const current = (value >> shift) & 255;
    return Math.round(current + (target - current) * share);
  };
  return `#${((1 << 24) + (channel(16) << 16) + (channel(8) << 8) + channel(0)).toString(16).slice(1)}`;
}

/** A deterministic 0…1 stream from one seed (mulberry32), as on the web desk. */
function seeded(seed: number) {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Web `deskBookPose`: the desk's 34° tilt and a small stable spin, never perfectly square. */
export function deskBookPose(id: string, lifted: boolean) {
  const spin = (seeded(hashSeed(id))() * 2 - 1) * 5;
  const rotate = Math.abs(spin) < 1 ? (spin < 0 ? -1.2 : 1.2) : Number(spin.toFixed(2));
  return { rotateX: lifted ? 30 : 34, rotateZ: lifted ? rotate * 0.6 : rotate };
}

/** Where an open notebook is: its closed cover, the contents page, or the n-th written page (0-based, in contents order). */
export type Place = "cover" | "contents" | number;

/** Web `turnTarget` on a phone, one page at a time: cover ↔ contents ↔ pages; null past either end. */
export function turnTarget(place: Place, dir: 1 | -1, pageCount: number): Place | null {
  if (place === "cover") return dir === 1 ? "contents" : null;
  if (place === "contents") return dir === -1 ? "cover" : pageCount > 0 ? 0 : null;
  const next = place + dir;
  if (next < 0) return "contents";
  return next < pageCount ? next : null;
}

export function placeLabel(place: Place, t: Translate) {
  return place === "cover" ? t("cover") : place === "contents" ? t("contents") : t("page", { n: place + 1 });
}

export type DeskArrival = { kind: "idle" } | { kind: "hold" | "open" | "drop"; id: string };

/**
 * What the desk does with the notebook its form just created. The list refresh and the form closing
 * land in either order, so the desk waits for both: until the book is listed nothing happens, while
 * the form is still up the book is held off the desk, then the first custom one opens (web) and any
 * later one falls in.
 */
export function deskArrival(createdId: string | null, items: ReadonlyArray<{ id: string; kind: string }>, formOpen: boolean): DeskArrival {
  const made = createdId ? items.find(item => item.id === createdId) : undefined;
  if (!made) return { kind: "idle" };
  if (formOpen) return { kind: "hold", id: made.id };
  const custom = items.filter(item => item.kind === "CUSTOM").length;
  return { kind: made.kind === "CUSTOM" && custom === 1 ? "open" : "drop", id: made.id };
}
