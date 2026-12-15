import { useLayoutEffect, useMemo, useRef } from "react";
import {
  useCompetingGestures, useExclusiveGestures, usePanGesture, usePinchGesture, useRotationGesture,
  useSimultaneousGestures, useTapGesture,
} from "react-native-gesture-handler";
import { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { cornerScale, hitCorner, hitItem, scaleLimits, type GestureDelta, type Point, type StageItem } from "../../../lib/board-editor.js";

/** The one item a running gesture moves, drawn on the UI thread until the gesture ends. */
export type LiveTransform = {
  id: SharedValue<string | null>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
  scale: SharedValue<number>;
  rotation: SharedValue<number>;
};

/** Where an item is drawn right now: its own angle, plus the running gesture when it is the one being moved. */
export function useLiveMotion(id: string, rotation: number, live?: LiveTransform) {
  return useAnimatedStyle(() => {
    const on = live !== undefined && live.id.get() === id;
    return { transform: [
      { translateX: on ? live.dx.get() : 0 }, { translateY: on ? live.dy.get() : 0 },
      { rotate: `${rotation + (on ? live.rotation.get() : 0)}deg` }, { scale: on ? live.scale.get() : 1 },
    ] };
  });
}

type Handlers = {
  items: readonly StageItem[];
  selectedId: string | null;
  /** Screen points per canvas unit. */
  scale: number;
  onTap: (id: string | null) => void;
  onDoubleTap: (id: string | null) => void;
  /** A move, pinch or turn is starting: anything mid-edit settles first, so the gesture is an undo step of its own. */
  onTransformStart: () => void;
  /** Called once per gesture, when the last finger lifts: one undo step. */
  onCommit: (id: string, delta: GestureDelta) => void;
  /** Off while something else owns the canvas (a notebook's pen). */
  enabled?: boolean;
  /** The selected item shows handles on its corners: dragging one scales it with a single finger. */
  corners?: boolean;
  onEmptyPan?: (dx: number, dy: number) => void;
  dragTarget?: {
    start: () => void;
    move: (x: number, y: number) => void;
    end: (id: string, x: number, y: number, canceled: boolean) => boolean;
  };
};

/** How far from a corner's dot a finger still takes it, in screen points. */
const CORNER_REACH = 24;

/**
 * One detector over the canvas. Tap selects (an empty spot clears), double tap opens what is under it,
 * a drag that starts on an item selects and moves it, two fingers scale and turn the selected item.
 * Callbacks run on JS (`runOnJS`): the hit test needs the item list, and only shared values
 * change per frame, so nothing re-renders mid-gesture.
 */
export function useBoardGestures(handlers: Handlers) {
  const enabled = handlers.enabled ?? true;
  const latest = useRef(handlers);
  useLayoutEffect(() => { latest.current = handlers; });
  const id = useSharedValue<string | null>(null);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const factor = useSharedValue(1);
  const turn = useSharedValue(0);
  // One object for good, so items that did not change are not drawn again.
  const live = useMemo<LiveTransform>(() => ({ id, dx, dy, scale: factor, rotation: turn }), [id, dx, dy, factor, turn]);
  const session = useRef({
    multi: false, dragging: false, active: 0, pendingReset: false, panTarget: null as string | null, corner: null as Point | null,
    limits: { low: 0, high: Number.POSITIVE_INFINITY }, joined: { pan: false, pinch: false, rotation: false },
  });

  function reset() {
    live.id.set(null);
    live.dx.set(0);
    live.dy.set(0);
    live.scale.set(1);
    live.rotation.set(0);
  }

  // Keep the live transform until the committed item has rendered, so it never jumps back a frame.
  useLayoutEffect(() => {
    if (!session.current.pendingReset) return;
    session.current.pendingReset = false;
    reset();
  }, [handlers.items]);

  // A finger that joins a running gesture moves the item the first finger holds.
  function join(kind: "pan" | "pinch" | "rotation", candidate: string | null) {
    const s = session.current;
    const id = s.active > 0 ? live.id.get() : candidate;
    if (!id) return;
    if (s.active === 0) {
      latest.current.onTransformStart();
      live.id.set(id);
      const item = latest.current.items.find(candidate => candidate.id === id);
      if (item) s.limits = scaleLimits(item);
    }
    s.active += 1;
    s.joined[kind] = true;
  }

  function leave(kind: "pan" | "pinch" | "rotation") {
    const s = session.current;
    if (!s.joined[kind]) return;
    s.joined[kind] = false;
    s.active -= 1;
    if (s.active > 0) return;
    const { items, scale, onCommit } = latest.current;
    const id = live.id.get();
    const delta = { dx: live.dx.get() / scale, dy: live.dy.get() / scale, scale: live.scale.get(), rotation: live.rotation.get() };
    const moved = Math.abs(delta.dx) >= 1 || Math.abs(delta.dy) >= 1 || Math.abs(delta.scale - 1) > 0.01 || Math.abs(delta.rotation) >= 1;
    if (id && moved && items.some(item => item.id === id)) {
      s.pendingReset = true;
      onCommit(id, delta);
    } else {
      reset();
    }
  }

  const pointAt = (x: number, y: number) => ({ x: x / latest.current.scale, y: y / latest.current.scale });

  const pan = usePanGesture({
    runOnJS: true,
    enabled,
    maxPointers: 2,
    // Android follows one finger by default; the midpoint keeps a pinched item under both fingers (as on iOS).
    averageTouches: true,
    onBegin: event => {
      const { corners, items, selectedId, scale } = latest.current;
      const point = pointAt(event.x, event.y);
      const selected = corners ? items.find(item => item.id === selectedId) : undefined;
      const corner = selected && hitCorner(selected, point, CORNER_REACH / scale);
      session.current.multi = event.numberOfPointers > 1;
      session.current.corner = corner ? point : null;
      session.current.panTarget = corner ? selectedId : hitItem(items, point);
    },
    onActivate: () => {
      const target = session.current.panTarget;
      if (target && target !== latest.current.selectedId) latest.current.onTap(target);
      join("pan", target);
      if (target && !session.current.corner && !session.current.multi && latest.current.dragTarget) {
        session.current.dragging = true;
        latest.current.dragTarget.start();
      }
    },
    onUpdate: event => {
      const { corner, joined, limits } = session.current;
      if (event.numberOfPointers > 1) session.current.multi = true;
      if (!joined.pan) return;
      if (session.current.dragging) latest.current.dragTarget?.move(event.absoluteX, event.absoluteY);
      if (corner) {
        const item = latest.current.items.find(candidate => candidate.id === live.id.get());
        // A second finger has joined: the pinch says the size now.
        if (item && !joined.pinch) live.scale.set(Math.min(limits.high, Math.max(limits.low, cornerScale(item, corner, pointAt(event.x, event.y)))));
        return;
      }
      live.dx.set(event.translationX);
      live.dy.set(event.translationY);
    },
    onDeactivate: event => {
      const s = session.current;
      if (!s.panTarget && !s.multi && !event.canceled && !s.active) {
        latest.current.onEmptyPan?.(event.translationX, event.translationY);
      }
      if (!s.dragging || !s.panTarget) return;
      s.dragging = false;
      const removed = latest.current.dragTarget?.end(s.panTarget, event.absoluteX, event.absoluteY, event.canceled || s.multi);
      if (removed || (event.canceled && !s.multi)) reset();
    },
    onFinalize: () => leave("pan"),
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    enabled,
    onActivate: () => join("pinch", latest.current.selectedId),
    onUpdate: event => {
      const { joined, limits } = session.current;
      if (joined.pinch) live.scale.set(Math.min(limits.high, Math.max(limits.low, event.scale)));
    },
    onFinalize: () => leave("pinch"),
  });
  const rotation = useRotationGesture({
    runOnJS: true,
    enabled,
    onActivate: () => join("rotation", latest.current.selectedId),
    onUpdate: event => { if (session.current.joined.rotation) live.rotation.set((event.rotation * 180) / Math.PI); },
    onFinalize: () => leave("rotation"),
  });
  const doubleTap = useTapGesture({
    runOnJS: true,
    enabled,
    numberOfTaps: 2,
    onDeactivate: event => {
      if (!event.canceled) latest.current.onDoubleTap(hitItem(latest.current.items, pointAt(event.x, event.y)));
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    enabled,
    onDeactivate: event => {
      if (!event.canceled) latest.current.onTap(hitItem(latest.current.items, pointAt(event.x, event.y)));
    },
  });

  const taps = useExclusiveGestures(doubleTap, tap);
  const transform = useSimultaneousGestures(pan, pinch, rotation);
  return { gesture: useCompetingGestures(taps, transform), live };
}
