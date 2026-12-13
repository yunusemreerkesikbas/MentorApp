import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { usePanGesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { ERASER_RADIUS, hitStroke } from "@mentor/core";
import { finalizeStroke } from "@mentor/core/notebook-pen";
import { NOTEBOOK_PAGE_CANVAS, type NotebookInkStroke } from "@mentor/types";
import { newRequestId } from "../../lib/request-id.js";
import { growLine, strokePoints } from "../../lib/notebooks-view.js";
import type { Pen } from "./use-pens.js";

const NOTHING: ReadonlySet<string> = new Set();
/** Page units a finger has to travel before the next sample: less than this is the finger trembling. */
const STEP = 1.5;

/**
 * Web `useInkDraw` for a finger: samples in page units, one stroke out when the finger lifts. The running
 * line is built on the UI thread (`live` is its path), so a busy screen never holds it back; React hears
 * of it once, at the end. A tap leaves a dot, and a stroke cut short keeps what was drawn.
 */
export function useInkDraw({ scale, pen, strokes, enabled, onStroke, onErase }: {
  /** Screen points per page unit. */
  scale: number;
  pen: Pen;
  strokes: readonly NotebookInkStroke[];
  enabled: boolean;
  /** False when the page has no room for the stroke. */
  onStroke: (stroke: NotebookInkStroke) => boolean;
  onErase: (ids: string[]) => void;
}) {
  const live = useSharedValue("");
  const samples = useSharedValue<number[]>([]);
  /** Which stroke the running line belongs to. A finished one may only wipe its own: the next may be under the finger already. */
  const run = useSharedValue(0);
  const placed = useRef(0);
  const swept = useRef<{ ids: Set<string>; at: { x: number; y: number } | null }>({ ids: new Set(), at: null });
  const [erasing, setErasing] = useState<ReadonlySet<string>>(NOTHING);
  const eraser = pen.tool === "eraser";
  const { width, height } = NOTEBOOK_PAGE_CANVAS;

  // The running line stays until its finished stroke is on the page, so the ink never blinks.
  const wipe = useCallback((stroke: number) => scheduleOnUI(() => {
    "worklet";
    if (run.get() === stroke) live.set("");
  }), [run, live]);
  useLayoutEffect(() => { wipe(placed.current); }, [strokes, wipe]);

  function sweep(x: number, y: number) {
    const { ids, at } = swept.current;
    const before = ids.size;
    for (const spot of strokePoints(at, { x, y }, ERASER_RADIUS)) {
      for (const stroke of strokes) if (!ids.has(stroke.id) && hitStroke(stroke, spot.x, spot.y, ERASER_RADIUS)) ids.add(stroke.id);
    }
    swept.current.at = { x, y };
    if (ids.size !== before) setErasing(new Set(ids));
  }

  function finish(points: number[], stroke: number) {
    if (eraser) {
      const { ids } = swept.current;
      swept.current = { ids: new Set(), at: null };
      setErasing(NOTHING);
      if (ids.size > 0) onErase([...ids]);
      return;
    }
    const finished = finalizeStroke(points);
    const { tool, color, size, opacity } = pen;
    if (finished && tool !== "eraser" && onStroke({ id: newRequestId(), tool, color, size, opacity, points: finished })) placed.current = stroke;
    else wipe(stroke);
  }

  const sample = (x: number, y: number) => {
    "worklet";
    // Off the paper: the pen is over the desk and leaves nothing there.
    if (x < 0 || y < 0 || x > width || y > height) return;
    const list = samples.get();
    const from = list.length - 3;
    if (from >= 0 && Math.abs(x - list[from]!) < STEP && Math.abs(y - list[from + 1]!) < STEP) return;
    samples.modify(all => { "worklet"; all.push(x, y, 0.5); return all; }, false);
    if (eraser) scheduleOnRN(sweep, x, y);
    else live.set(growLine(live.get(), x, y));
  };

  const gesture = usePanGesture({
    enabled,
    minDistance: 0,
    maxPointers: 1,
    onBegin: event => {
      "worklet";
      run.set(run.get() + 1);
      live.set("");
      samples.set([]);
      sample(event.x / scale, event.y / scale);
    },
    onUpdate: event => {
      "worklet";
      sample(event.x / scale, event.y / scale);
    },
    onFinalize: event => {
      "worklet";
      // A quick stroke has moved on since its last sample: it ends where the finger left the glass.
      if (!event.canceled) sample(event.x / scale, event.y / scale);
      const points = samples.get();
      samples.set([]);
      if (points.length > 0) scheduleOnRN(finish, points, run.get());
    },
  });
  return { gesture, live, erasing };
}
