import { useLayoutEffect, useRef } from "react";
import {
  useCompetingGestures, useExclusiveGestures, usePanGesture, usePinchGesture, useRotationGesture,
  useSimultaneousGestures, useTapGesture,
} from "react-native-gesture-handler";
import { useSharedValue, type SharedValue } from "react-native-reanimated";
import type { VisionBoardItem } from "@mentor/types";
import { hitItem, scaleLimits, type GestureDelta } from "../../../lib/board-editor.js";

/** The one item a running gesture moves, drawn on the UI thread until the gesture ends. */
export type LiveTransform = {
  id: SharedValue<string | null>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
  scale: SharedValue<number>;
  rotation: SharedValue<number>;
};

type Handlers = {
  items: readonly VisionBoardItem[];
  selectedId: string | null;
  /** Screen points per canvas unit. */
  scale: number;
  onTap: (id: string | null) => void;
  onEditText: (id: string) => void;
  /** A move, pinch or turn is starting: anything mid-edit settles first, so the gesture is an undo step of its own. */
  onTransformStart: () => void;
  /** Called once per gesture, when the last finger lifts: one undo step. */
  onCommit: (id: string, delta: GestureDelta) => void;
};

/**
 * One detector over the board. Tap selects (empty board clears), double tap on text edits it,
 * a drag that starts on an item selects and moves it, two fingers scale and turn the selected item.
 * Callbacks run on JS (`runOnJS`): the hit test needs the item list, and only shared values
 * change per frame, so nothing re-renders mid-gesture.
 */
export function useBoardGestures(handlers: Handlers) {
  const latest = useRef(handlers);
  useLayoutEffect(() => { latest.current = handlers; });
  const live: LiveTransform = {
    id: useSharedValue<string | null>(null),
    dx: useSharedValue(0),
    dy: useSharedValue(0),
    scale: useSharedValue(1),
    rotation: useSharedValue(0),
  };
  const session = useRef({
    active: 0, pendingReset: false, panTarget: null as string | null,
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
    maxPointers: 2,
    // Android follows one finger by default; the midpoint keeps a pinched item under both fingers (as on iOS).
    averageTouches: true,
    onBegin: event => { session.current.panTarget = hitItem(latest.current.items, pointAt(event.x, event.y)); },
    onActivate: () => {
      const target = session.current.panTarget;
      if (target && target !== latest.current.selectedId) latest.current.onTap(target);
      join("pan", target);
    },
    onUpdate: event => {
      if (!session.current.joined.pan) return;
      live.dx.set(event.translationX);
      live.dy.set(event.translationY);
    },
    onFinalize: () => leave("pan"),
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    onActivate: () => join("pinch", latest.current.selectedId),
    onUpdate: event => {
      const { joined, limits } = session.current;
      if (joined.pinch) live.scale.set(Math.min(limits.high, Math.max(limits.low, event.scale)));
    },
    onFinalize: () => leave("pinch"),
  });
  const rotation = useRotationGesture({
    runOnJS: true,
    onActivate: () => join("rotation", latest.current.selectedId),
    onUpdate: event => { if (session.current.joined.rotation) live.rotation.set((event.rotation * 180) / Math.PI); },
    onFinalize: () => leave("rotation"),
  });
  const doubleTap = useTapGesture({
    runOnJS: true,
    numberOfTaps: 2,
    onDeactivate: event => {
      if (event.canceled) return;
      const { items, onTap, onEditText } = latest.current;
      const id = hitItem(items, pointAt(event.x, event.y));
      if (items.find(item => item.id === id)?.kind === "text") onEditText(id as string);
      else onTap(id);
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    onDeactivate: event => {
      if (!event.canceled) latest.current.onTap(hitItem(latest.current.items, pointAt(event.x, event.y)));
    },
  });

  const taps = useExclusiveGestures(doubleTap, tap);
  const transform = useSimultaneousGestures(pan, pinch, rotation);
  return { gesture: useCompetingGestures(taps, transform), live };
}
