import { centredAt, ENTRY_HEIGHT, ENTRY_WIDTH, entrySlot, topZ } from "@mentor/core/notebook-layout";
import { pageLimit, type NotebookPageLimit } from "@mentor/core/notebook-page-reducer";
import { NOTEBOOK_PAGE_CANVAS, type NotebookContentsPageDto, type NotebookEntryDto, type NotebookKind, type NotebookPageDoc, type NotebookPageItem } from "@mentor/types";
import { notebookPageIndexSchema } from "@mentor/validation";
import type { MistakeScope } from "./analysis-api.js";

export function nextPageIndex(pages: Pick<NotebookContentsPageDto, "pageIndex">[]) {
  return pages.reduce((next, page) => Math.max(next, page.pageIndex + 1), 0);
}
export function readPageParam(raw?: string) {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const page = notebookPageIndexSchema.safeParse(raw);
  return page.success ? page.data : null;
}

// ---- A page and its tools.

/** What the dock offers. A subject notebook has no mistakes to add or look up (web hides those tools there too). */
export type DockTool = "add" | "index" | "photo" | "sticker" | "paper" | "draw" | "note";
export function dockTools(kind: NotebookKind): readonly DockTool[] {
  return [...(kind === "MISTAKE" ? ["add", "index"] as const : ["photo"] as const), "sticker", "paper", "draw", "note"];
}

export type LayerToolId = "edit" | "font" | "color" | "study" | "enlarge" | "duplicate" | "front" | "remove";
const LAYER_TOOLS: Record<NotebookPageItem["kind"], readonly LayerToolId[]> = {
  text: ["edit", "font", "color", "front", "remove"],
  entry: ["study", "front", "remove"],
  image: ["enlarge", "front", "remove"],
  sticker: ["duplicate", "front", "remove"],
};
export const layerTools = (kind: NotebookPageItem["kind"]) => LAYER_TOOLS[kind];

/** The round back button and Android's back peel a page one layer at a time before they leave the notebook. */
export function bookBackStep({ panelOpen, drawing, selectedId }: { panelOpen: boolean; drawing: boolean; selectedId: string | null }) {
  return panelOpen ? "closePanel" : drawing ? "stopDrawing" : selectedId ? "deselect" : "leave";
}

/** Cards whose mistake was deleted from the notebook go with it: the server refuses a page that still points at one. */
export function withoutGoneCards(doc: NotebookPageDoc, entries: readonly { id: string }[]): NotebookPageDoc {
  return dropItems(doc, item => item.kind === "entry" && !entries.some(entry => entry.id === item.entryId));
}

export const withoutCard = (doc: NotebookPageDoc, entryId: string) => dropItems(doc, item => item.kind === "entry" && item.entryId === entryId);

function dropItems(doc: NotebookPageDoc, gone: (item: NotebookPageItem) => boolean): NotebookPageDoc {
  return doc.items.some(gone) ? { ...doc, items: doc.items.filter(item => !gone(item)) } : doc;
}

/** The server's due rule: still being worked on, and its review moment has come. */
export function entryDue(entry: Pick<NotebookEntryDto, "status" | "nextReviewAt">, now: number): boolean {
  return entry.status === "ACTIVE" && entry.nextReviewAt !== null && Date.parse(entry.nextReviewAt) <= now;
}

/**
 * Cards from the notebook put on a page, each in its first free spot (the web's rule). A card that is
 * already there is left alone; when the page is full the rest stay off it and `limit` says why.
 */
export function placeCards(doc: NotebookPageDoc, cards: readonly { id: string; aspect: number | null }[], newId: () => string): { items: NotebookPageItem[]; limit: NotebookPageLimit | null } {
  const items: NotebookPageItem[] = [];
  for (const { id, aspect } of cards) {
    const page = { ...doc, items: [...doc.items, ...items] };
    if (page.items.some(item => item.kind === "entry" && item.entryId === id)) continue;
    const item: NotebookPageItem = { ...entrySlot(page.items, aspect), id: newId(), kind: "entry", entryId: id, opacity: 1 };
    const limit = pageLimit(page, { item });
    if (limit) return { items, limit };
    items.push(item);
  }
  return { items, limit: null };
}

// ---- The list of mistakes.

/** Lower case with no marks on the letters: "İŞÇİ" is found by "işçi" and by "isci", an English "ISSUE" by "issue". */
const fold = (text: string) => text.toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Web search over the loaded rows; a phone keyboard without Turkish letters finds them too. */
export function matchesEntry(entry: Pick<NotebookEntryDto, "subjectName" | "topicName" | "note" | "solutionNote">, query: string, errorLabel: string): boolean {
  const needle = fold(query.trim());
  return [entry.subjectName, entry.topicName, entry.note, entry.solutionNote, errorLabel].some(text => fold(text ?? "").includes(needle));
}

export type FilterChip = { key: "examId" | "mockExamId" | "revisit"; /** The scope's fields that go with the chip. */ without: Partial<MistakeScope> };
/** Filters an analysis link brings along that no filter chip of the list stands for: each is shown, and can be taken off. */
export function activeFilters(scope: MistakeScope): FilterChip[] {
  const chips: FilterChip[] = [
    { key: "examId", without: { examId: undefined } },
    { key: "mockExamId", without: { mockExamId: undefined } },
    { key: "revisit", without: { revisit: undefined, days: undefined } },
  ];
  return chips.filter(chip => scope[chip.key]);
}

/** A written card's measures, in page units at `unit` 1: the writing follows the card's size, whatever its shape. */
export const ENTRY_CARD = { pad: 22, chip: 48, gap: 4, topic: 46, note: 52, foot: 36 } as const;
export function entryCard({ width, height }: { width: number; height: number }) {
  const unit = Math.sqrt((width * height) / (ENTRY_WIDTH * ENTRY_HEIGHT));
  const { pad, chip, gap, topic, note, foot } = ENTRY_CARD;
  const room = height / unit - 2 * pad - chip - topic - foot - 2 * gap;
  return { unit, noteLines: Math.max(0, Math.floor(room / note)) };
}

/** A photo on a subject notebook's page: its own shape, never larger than this, in the middle and on top. */
const PHOTO_MAX = 640;
export function photoItem(id: string, photo: { key: string; uri: string; width: number; height: number }, items: NotebookPageItem[]) {
  // The document takes sides from 8 to 5000: a strip thinner than 1:20 is cropped rather than refused.
  const aspect = photo.width > 0 && photo.height > 0 ? Math.max(0.05, Math.min(20, photo.width / photo.height)) : 1;
  const size = { width: Math.round(Math.min(PHOTO_MAX, PHOTO_MAX * aspect)), height: Math.round(Math.min(PHOTO_MAX, PHOTO_MAX / aspect)) };
  const middle = { x: NOTEBOOK_PAGE_CANVAS.width / 2, y: NOTEBOOK_PAGE_CANVAS.height / 2 };
  return { id, kind: "image" as const, ...centredAt(middle, size), ...size, rotation: 0, opacity: 1, z: topZ(items) + 1,
    storageKey: photo.key, frame: "none" as const, url: photo.uri };
}

type Spot = { x: number; y: number };
/** The spots a fast finger passed between two touches, so an eraser misses no stroke on the way. */
export function strokePoints(from: Spot | null, to: Spot, step: number): Spot[] {
  if (!from) return [to];
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step));
  return Array.from({ length: count }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / count, y: from.y + ((to.y - from.y) * (i + 1)) / count }));
}

/**
 * The SVG path of the line under the finger, one sample longer. It starts itself whenever it is empty:
 * Android's path reader brings the app down on a path without a beginning.
 */
export function growLine(path: string, x: number, y: number): string {
  "worklet";
  const spot = `${x.toFixed(1)} ${y.toFixed(1)}`;
  return path ? `${path}L${spot}` : `M${spot}L${spot}`;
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

/** One baked piece of desk wood (`scripts/bake-notebook-textures.mjs`), in dp; it closes on itself on every side. */
export const WOOD_TILE = { width: 640, height: 840 } as const;

/** Where the wood pieces go so a desk of this size has no bare spot. */
export function woodTiles(width: number, height: number): { x: number; y: number }[] {
  const tiles: { x: number; y: number }[] = [];
  for (let y = 0; y < height; y += WOOD_TILE.height) {
    for (let x = 0; x < width; x += WOOD_TILE.width) tiles.push({ x, y });
  }
  return tiles;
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

/** The largest page (1080 × 1527, A4) that fits a space: the same shape on every phone, only smaller. */
export function fitPage(space: { width: number; height: number }) {
  const width = Math.max(0, Math.min(space.width, (space.height * NOTEBOOK_PAGE_CANVAS.width) / NOTEBOOK_PAGE_CANVAS.height));
  return { width: Math.round(width), height: Math.round((width * NOTEBOOK_PAGE_CANVAS.height) / NOTEBOOK_PAGE_CANVAS.width) };
}

/** Web `contentsLineTitle` and its dot: the student's own words first, then their filing, then what lies on the page. */
export function contentsRow(page: NotebookContentsPageDto, t: Translate) {
  const number = page.pageIndex + 1;
  const title = page.noteTitle || page.topicName || page.subjectName
    || (page.entryCount > 0 ? t("contentsCards", { count: page.entryCount })
      : page.inkCount > 0 ? t("contentsInk")
        : page.stickerCount > 0 ? t("contentsStickers") : t("page", { n: number }));
  return { title, number, due: page.dueCount, dot: page.subjectRef ? tapeColor(page.subjectRef) : "#d8cdb8" };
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
