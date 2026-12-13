import { VISION_BOARD_CANVAS, type VisionBoardDoc } from "@mentor/types";

/** The collage editor's pure maths, shared with a notebook's pages: hit testing, gesture results, text-edit endings. */

/** A thing lying on a canvas, whichever document keeps it: a collage's item or a notebook page's. */
export type StageItem = {
  id: string; kind: string; x: number; y: number; width: number; height: number; rotation: number; z: number;
  /** Letter size, on a text. */
  size?: number;
};

export type Point = { x: number; y: number };
/** A finished gesture in canvas units and degrees: move, pinch factor, twist. */
export type GestureDelta = { dx: number; dy: number; scale: number; rotation: number };

/** What a screen-reader "Büyüt / Küçült / Döndür" action does in one step. */
export const A11Y_STEP = { scale: 1.1, rotation: 15 } as const;

const SIZE = { min: 8, max: 5_000 };
const TEXT_SIZE = { min: 12, max: 160 };
const COORD = 5_000;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Degrees into [-180, 180), the range the schema keeps. */
export function normalizeRotation(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/** The topmost item under a point (canvas units), turned boxes included; ties go to the later one. */
export function hitItem(items: readonly StageItem[], point: Point): string | null {
  const order = items.map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.z - a.item.z || b.index - a.index);
  for (const { item } of order) {
    const rad = (-item.rotation * Math.PI) / 180;
    const px = point.x - (item.x + item.width / 2);
    const py = point.y - (item.y + item.height / 2);
    const lx = px * Math.cos(rad) - py * Math.sin(rad);
    const ly = px * Math.sin(rad) + py * Math.cos(rad);
    if (Math.abs(lx) <= item.width / 2 && Math.abs(ly) <= item.height / 2) return item.id;
  }
  return null;
}

const centre = (item: StageItem): Point => ({ x: item.x + item.width / 2, y: item.y + item.height / 2 });

/** Whether a finger takes one of the item's corners: within reach of it, and nearer to it than to the middle. */
export function hitCorner(item: StageItem, point: Point, reach: number): boolean {
  const rad = (item.rotation * Math.PI) / 180;
  const { x, y } = centre(item);
  const middle = Math.hypot(point.x - x, point.y - y);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([sx, sy]) => {
    const dx = (sx! * item.width) / 2;
    const dy = (sy! * item.height) / 2;
    const gap = Math.hypot(point.x - (x + dx * Math.cos(rad) - dy * Math.sin(rad)), point.y - (y + dx * Math.sin(rad) + dy * Math.cos(rad)));
    return gap <= reach && gap < middle;
  });
}

/** How much dragging a corner grows the item: by the finger's distance from its centre. Two fingers turn it. */
export function cornerScale(item: StageItem, from: Point, to: Point): number {
  const { x, y } = centre(item);
  return Math.hypot(to.x - x, to.y - y) / Math.max(1, Math.hypot(from.x - x, from.y - y));
}

/** The pinch factors an item can take before the schema would refuse it; the live gesture stops here too. */
export function scaleLimits(item: StageItem): { low: number; high: number } {
  return {
    low: Math.max(SIZE.min / item.width, SIZE.min / item.height, item.size ? TEXT_SIZE.min / item.size : 0),
    high: Math.min(SIZE.max / item.width, SIZE.max / item.height,
      item.size ? TEXT_SIZE.max / item.size : Number.POSITIVE_INFINITY),
  };
}

/**
 * Where a gesture leaves an item: scaled around its centre, moved, turned. The pinch factor is
 * clamped so the result always passes the document's schema and autosave never gets refused.
 */
export function transformItem<T extends StageItem>(item: T, delta: GestureDelta): T {
  const { low, high } = scaleLimits(item);
  const factor = clamp(delta.scale, low, high);
  const width = clamp(Math.round(item.width * factor), SIZE.min, SIZE.max);
  const height = clamp(Math.round(item.height * factor), SIZE.min, SIZE.max);
  const centreX = item.x + item.width / 2 + delta.dx;
  const centreY = item.y + item.height / 2 + delta.dy;
  return {
    ...item,
    width,
    height,
    x: clamp(Math.round(centreX - width / 2), -COORD, COORD),
    y: clamp(Math.round(centreY - height / 2), -COORD, COORD),
    rotation: normalizeRotation(item.rotation + delta.rotation),
    ...(item.size ? { size: clamp(Math.round(item.size * factor), TEXT_SIZE.min, TEXT_SIZE.max) } : null),
  };
}

/** What an open text edit may do to its document; the collage's and the notebook's reducers both take these. */
export type TextEditAction =
  | { type: "select"; id: string | null }
  | { type: "checkpoint" }
  | { type: "patch"; id: string; patch: { text: string; source?: undefined }; transient: true }
  | { type: "remove"; id: string }
  | { type: "undo" };

/**
 * The action that closes a text edit. The board was patched live while typing, so only the
 * ending is decided here: an emptied text goes (the schema needs a character), the original
 * stays as it was, new words lose the goal marker so a later goal change leaves them alone.
 */
export function finishTextEdit(id: string, current: string, original: string): TextEditAction | null {
  const text = current.trim();
  if (!text) return { type: "remove", id };
  if (text === original) {
    return current === original ? null : { type: "patch", id, patch: { text: original }, transient: true };
  }
  return { type: "patch", id, patch: { text, source: undefined }, transient: true };
}

/** True while the board holds nothing the user added: only the seeded goal lines, or nothing. */
export function boardIsEmpty(doc: VisionBoardDoc): boolean {
  return doc.items.every((item) => item.kind === "text" && item.source === "goal");
}

export type BackStep = "closePanel" | "deselect" | "leave";

/** Android back peels the editor one layer at a time before it leaves. */
export function editorBackStep(state: { panelOpen: boolean; selectedId: string | null }): BackStep {
  if (state.panelOpen) return "closePanel";
  if (state.selectedId) return "deselect";
  return "leave";
}

/*
 * Mirrors web `board-export-layout.ts` `wallpaperLayout` (1170×2532, board 0.856 wide, top 0.38,
 * nail 0.07 above, cord 0.19 in) so both apps hand out the same wallpaper. Change both together.
 */
const WALLPAPER = { width: 1170, height: 2532, boardWidth: 0.856, boardTop: 0.38, nailRise: 0.07, cordInset: 0.19 };

/**
 * The hung-board wallpaper laid out at any width. `frameEdge` is the frame's border + mat as a
 * share of the framed width (`boardFrames[frame]`), which sets the framed board's height.
 */
export function wallpaperGeometry(width: number, frameEdge: number) {
  const height = (width * WALLPAPER.height) / WALLPAPER.width;
  const boardWidth = width * WALLPAPER.boardWidth;
  const ratio = (1 - 2 * frameEdge) * (VISION_BOARD_CANVAS.height / VISION_BOARD_CANVAS.width) + 2 * frameEdge;
  const board = { x: (width - boardWidth) / 2, y: height * WALLPAPER.boardTop, width: boardWidth, height: boardWidth * ratio };
  // The cord runs behind the board, so it ends a little way inside the top edge.
  const cordY = board.y + board.height * 0.02;
  return {
    height,
    board,
    nail: { x: width / 2, y: board.y - height * WALLPAPER.nailRise },
    cordLeft: { x: board.x + board.width * WALLPAPER.cordInset, y: cordY },
    cordRight: { x: board.x + board.width * (1 - WALLPAPER.cordInset), y: cordY },
  };
}
