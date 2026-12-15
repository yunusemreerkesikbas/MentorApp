import { NOTEBOOK_PAGE_CANVAS } from "@mentor/types";

export type Bounds = { x: number; y: number; width: number; height: number };

export function contains(box: Bounds | null, x: number, y: number) {
  return !!box && box.width > 0 && box.height > 0 && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

export function positionOnPaper(box: Bounds | null, item: Pick<Bounds, "width" | "height">, x: number, y: number) {
  if (!box || !contains(box, x, y)) return null;
  const { width, height } = NOTEBOOK_PAGE_CANVAS;
  return {
    x: Math.max(0, Math.min(width - item.width, Math.round((x - box.x) * width / box.width - item.width / 2))),
    y: Math.max(0, Math.min(height - item.height, Math.round((y - box.y) * height / box.height - item.height / 2))),
  };
}

export function pageSwipe(dx: number, dy: number) {
  "worklet";
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 1 : -1;
}
