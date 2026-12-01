import type { NotebookInkStroke } from "@mentor/types";

const STRIDE = 3;

/** How far from the cursor the eraser bites, before the stroke's own width is added. */
export const ERASER_RADIUS = 14;

export interface InkBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Perpendicular distance from a point to a segment — the eraser's whole geometry. */
export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSquared = abx * abx + aby * aby;
  // A zero-length segment is a dot (a tap), so fall back to the distance to the point itself.
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lengthSquared),
        );
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

/** The stroke's samples padded by its own half-width — the cheap reject before `hitStroke`. */
export function strokeBounds(stroke: NotebookInkStroke): InkBounds {
  const pad = stroke.size / 2;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + STRIDE <= stroke.points.length; i += STRIDE) {
    const x = stroke.points[i]!;
    const y = stroke.points[i + 1]!;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {
    minX: minX - pad,
    minY: minY - pad,
    maxX: maxX + pad,
    maxY: maxY + pad,
  };
}

/**
 * Does the eraser at `(x, y)` touch this stroke?
 *
 * Segment distance, not sample distance: a fast stroke can leave its samples 40 design-px apart,
 * and comparing against samples alone would let the eraser pass straight through the gaps.
 */
export function hitStroke(
  stroke: NotebookInkStroke,
  x: number,
  y: number,
  radius: number,
): boolean {
  const { points } = stroke;
  if (points.length < STRIDE) return false;

  const bounds = strokeBounds(stroke);
  if (
    x < bounds.minX - radius ||
    x > bounds.maxX + radius ||
    y < bounds.minY - radius ||
    y > bounds.maxY + radius
  ) {
    return false;
  }

  // The nib's half-width counts: a wide highlighter should be catchable anywhere on the band it
  // actually painted, not only along its centre line.
  const reach = radius + stroke.size / 2;
  if (points.length < STRIDE * 2) {
    return Math.hypot(x - points[0]!, y - points[1]!) <= reach;
  }
  for (let i = STRIDE; i + STRIDE <= points.length; i += STRIDE) {
    if (distanceToSegment(x, y, points[i - STRIDE]!, points[i - STRIDE + 1]!, points[i]!, points[i + 1]!) <= reach) return true;
  }
  return false;
}
