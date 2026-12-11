import {
  VISION_BOARD_CANVAS,
  type VisionBoardDoc,
  type VisionBoardImageItem,
  type VisionBoardItem,
  type VisionBoardStickerItem,
  type VisionBoardTextItem,
  type VisionDto,
} from "@mentor/types";

/**
 * Defaults and factories for the collage document. Pure — no React, no fetching — so the reducer,
 * the stage and the canvas exporter can all agree on what a fresh item looks like without any of
 * them owning the shape.
 */

export const EMPTY_BOARD: VisionBoardDoc = {
  version: 1,
  status: "DRAFT",
  frame: "wood",
  background: { kind: "texture", value: "cork" },
  items: [],
};

/** Placed items start centred-ish and a touch tilted; a perfect grid does not read as a collage. */
const DEFAULT_IMAGE_SIZE = { width: 360, height: 480 };
const DEFAULT_TEXT_SIZE = { width: 520, height: 120 };
const DEFAULT_STICKER_SIZE = { width: 180, height: 180 };

export function nextZ(items: readonly VisionBoardItem[]): number {
  return items.reduce((max, item) => Math.max(max, item.z), 0) + 1;
}

/**
 * A small deterministic tilt from the item's own id, so re-rendering never reshuffles the board
 * and two items dropped in a row do not land at the same angle.
 */
function tiltFor(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(hash) % 11) - 5) / 1.2; // roughly -4.2°..+4.2°
}

const { width: W, height: H } = VISION_BOARD_CANVAS;

/** Where a new item may land, best first: centre, then above/below, then the sides and corners. */
const DROP_CENTRES: readonly (readonly [number, number])[] = [
  [0.5, 0.5], [0.5, 0.25], [0.5, 0.75], [0.2, 0.5], [0.8, 0.5],
  [0.2, 0.25], [0.8, 0.25], [0.2, 0.75], [0.8, 0.75],
];

/**
 * The first spot where the new item covers nothing, so a sticker does not land on the goal line.
 * When the board is full, the centre, offset so successive drops stagger instead of stacking.
 */
function dropPosition(
  items: readonly VisionBoardItem[],
  size: { width: number; height: number },
) {
  for (const [cx, cy] of DROP_CENTRES) {
    const x = Math.min(Math.max(W * cx - size.width / 2, 0), W - size.width);
    const y = Math.min(Math.max(H * cy - size.height / 2, 0), H - size.height);
    // ponytail: axis-aligned boxes, rotation ignored
    const covers = items.some((item) =>
      x < item.x + item.width && item.x < x + size.width &&
      y < item.y + item.height && item.y < y + size.height);
    if (!covers) return { x, y };
  }
  const step = 28 * (items.length % 6);
  return {
    x: (W - size.width) / 2 + step,
    y: (H - size.height) / 2 + step,
  };
}

export function createImageItem(
  id: string,
  storageKey: string,
  items: readonly VisionBoardItem[],
  naturalRatio?: number,
): VisionBoardImageItem {
  // Keep the photo's own proportions at its default size — cropping should be the user's choice,
  // not something the editor does to every upload on the way in.
  const height = naturalRatio
    ? Math.round(DEFAULT_IMAGE_SIZE.width / naturalRatio)
    : DEFAULT_IMAGE_SIZE.height;
  const size = { width: DEFAULT_IMAGE_SIZE.width, height };
  return {
    id,
    kind: "image",
    storageKey,
    frame: "polaroid",
    ...size,
    ...dropPosition(items, size),
    rotation: tiltFor(id),
    opacity: 1,
    z: nextZ(items),
  };
}

export function createTextItem(
  id: string,
  text: string,
  items: readonly VisionBoardItem[],
): VisionBoardTextItem {
  return {
    id,
    kind: "text",
    text,
    font: "heading",
    size: 48,
    color: "#111111",
    bold: true,
    italic: false,
    align: "center",
    lineHeight: 1.2,
    letterSpacing: 0,
    background: null,
    ...DEFAULT_TEXT_SIZE,
    ...dropPosition(items, DEFAULT_TEXT_SIZE),
    rotation: 0,
    opacity: 1,
    z: nextZ(items),
  };
}

export function createStickerItem(
  id: string,
  asset: VisionBoardStickerItem["asset"],
  items: readonly VisionBoardItem[],
): VisionBoardStickerItem {
  return {
    id,
    kind: "sticker",
    asset,
    ...DEFAULT_STICKER_SIZE,
    ...dropPosition(items, DEFAULT_STICKER_SIZE),
    rotation: tiltFor(id),
    opacity: 1,
    z: nextZ(items),
  };
}

/** A copy dropped a step down and right, on top of everything, no longer tied to the goal. */
export function duplicateItem(
  item: VisionBoardItem,
  id: string,
  items: readonly VisionBoardItem[],
): VisionBoardItem {
  const copy = { ...item, id, x: item.x + 40, y: item.y + 40, z: nextZ(items) };
  if (copy.kind === "text") delete copy.source;
  return copy;
}

/**
 * The line the board opens with: the goal the user already chose on the map, placed centre stage.
 *
 * Marked `source: "goal"` so a later goal change can refresh it — but only while it is still the
 * seeded text. The moment the user edits those words they are theirs, the marker drops, and
 * nothing overwrites them. Deleting or moving it is ordinary editing; this is a starting point,
 * not a fixed header.
 */
export function createSeedItems(
  goalTitle: string,
  subtitle: string | null,
): VisionBoardItem[] {
  // Wide and two lines tall, so a long field name ("Yazılım & Bilişim") wraps instead of clipping.
  const title: VisionBoardTextItem = {
    ...createTextItem("00000000-0000-4000-8000-000000000001", goalTitle, []),
    x: 210,
    y: 380,
    width: 1200,
    height: 173,
    size: 72,
    source: "goal",
  };
  if (!subtitle) return [title];
  const where: VisionBoardTextItem = {
    ...createTextItem("00000000-0000-4000-8000-000000000002", subtitle, [title]),
    x: 210,
    y: 570,
    width: 1200,
    height: 87,
    size: 36,
    bold: false,
    source: "goal",
  };
  return [title, where];
}

/** Board photo keys, for the upload/orphan bookkeeping the editor mirrors from the server. */
export function imageKeysOf(doc: VisionBoardDoc): string[] {
  return doc.items.flatMap((item) => (item.kind === "image" ? [item.storageKey] : []));
}

export function countByKind(doc: VisionBoardDoc, kind: VisionBoardItem["kind"]): number {
  return doc.items.filter((item) => item.kind === kind).length;
}

/**
 * Board for a user who has a goal but has never opened the editor. Kept out of the reducer so the
 * shell can decide between "seed a fresh board" and "load the saved one" before any state exists.
 */
export function seededBoard(vision: VisionDto, subtitle: string | null): VisionBoardDoc {
  return { ...EMPTY_BOARD, items: createSeedItems(vision.goalTitle, subtitle) };
}
