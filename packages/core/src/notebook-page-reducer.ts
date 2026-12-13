import type {
  NotebookInkStroke,
  NotebookPageDoc,
  NotebookPageItem,
} from "@mentor/types";
import {
  NOTEBOOK_INK_MAX_TOTAL_POINTS,
  NOTEBOOK_PAGE_MAX_ENTRIES,
  NOTEBOOK_PAGE_MAX_ITEMS,
  NOTEBOOK_PAGE_MAX_STROKES,
} from "@mentor/validation";

/**
 * Page document state: place, move, delete, draw, undo, redo.
 *
 * A separate, much smaller thing than `board-reducer`, on purpose. That reducer carries the
 * vision board's own vocabulary — frame, background, publish status — none of which a notebook page
 * has, and making it generic over both documents would cost more than the lines below.
 *
 * History used to be a single stack, on the reasoning that a page is arranged in seconds and redo
 * would be a button nobody presses. Drawing changed that: arranging is a handful of deliberate
 * placements, but drawing is dozens of strokes a minute, and undoing three of them to rescue one
 * is an ordinary thing to want. So there is a redo stack now — and, as always, any new edit
 * discards it.
 */

export interface NotebookPageState {
  doc: NotebookPageDoc;
  past: NotebookPageDoc[];
  future: NotebookPageDoc[];
  selectedId: string | null;
  /** True when the document differs from what the server last acknowledged. */
  dirty: boolean;
}

export type NotebookPageAction =
  /**
   * Swap in another page. `dirty` marks a copy that is newer than the server's, one turned away from
   * before its save landed, so autosave picks it up again instead of treating it as saved.
   */
  | { type: "replace"; doc: NotebookPageDoc; dirty?: boolean }
  | { type: "checkpoint" }
  | { type: "add"; item: NotebookPageItem }
  /** `transient` is a gesture or a keystroke: its one undo step is the `checkpoint` taken before it. */
  | { type: "patch"; id: string; patch: Partial<NotebookPageItem>; transient?: boolean }
  | { type: "remove"; id: string }
  | { type: "select"; id: string | null }
  | { type: "setPaper"; paper: NotebookPageDoc["paper"] }
  | { type: "addStroke"; stroke: NotebookInkStroke }
  | { type: "eraseStrokes"; ids: string[] }
  | { type: "clearInk" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "saved" };

/** Bounded so a long editing session cannot grow the history without limit. */
const MAX_HISTORY = 30;

/** The room a page has left: what the server would refuse, named, before it gets there. */
export type NotebookPageLimit = "entries" | "items" | "strokes" | "points";

const samples = (stroke: NotebookInkStroke) => stroke.points.length / 3;

/**
 * Which cap this addition would break, or null when it fits.
 *
 * The server refuses a whole page over any of these, so one thing too many would not only be lost
 * itself: nothing on that page would save again. `add` and `addStroke` refuse it here, and the
 * caller asks first so it can say why.
 */
export function pageLimit(
  doc: NotebookPageDoc,
  add: { item?: NotebookPageItem; stroke?: NotebookInkStroke },
): NotebookPageLimit | null {
  if (add.item) {
    const entries = doc.items.filter((item) => item.kind === "entry").length;
    if (add.item.kind === "entry" && entries >= NOTEBOOK_PAGE_MAX_ENTRIES) return "entries";
    if (doc.items.length >= NOTEBOOK_PAGE_MAX_ITEMS) return "items";
  }
  if (add.stroke) {
    if (doc.ink.length >= NOTEBOOK_PAGE_MAX_STROKES) return "strokes";
    const used = doc.ink.reduce((total, stroke) => total + samples(stroke), 0);
    if (used + samples(add.stroke) > NOTEBOOK_INK_MAX_TOTAL_POINTS) return "points";
  }
  return null;
}

/**
 * A note is added empty and typed into. Until it has words the page is not a step to return to:
 * the schema refuses a blank note, and undoing to one looks like an undo that did nothing.
 */
export const hasBlankNote = (doc: NotebookPageDoc) =>
  doc.items.some((item) => item.kind === "text" && !item.text.trim());

function push(stack: NotebookPageDoc[], doc: NotebookPageDoc): NotebookPageDoc[] {
  return hasBlankNote(doc) ? stack : [...stack, doc].slice(-MAX_HISTORY);
}

const pushHistory = (state: NotebookPageState) => push(state.past, state.doc);

export function initialNotebookPageState(doc: NotebookPageDoc, dirty = false): NotebookPageState {
  return { doc, past: [], future: [], selectedId: null, dirty };
}

export function notebookPageReducer(
  state: NotebookPageState,
  action: NotebookPageAction,
): NotebookPageState {
  switch (action.type) {
    case "replace":
      // Loading a page is not an edit — it resets history rather than becoming undoable.
      return initialNotebookPageState(action.doc, action.dirty);

    /*
     * Every editing case below clears `future`. Undoing and then drawing something else makes the
     * branch you undid unreachable, and a redo button that resurrects it would drop a stroke into
     * a page that has moved on.
     */
    case "checkpoint":
      return { ...state, past: pushHistory(state), future: [] };

    case "add":
      if (pageLimit(state.doc, { item: action.item })) return state;
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: { ...state.doc, items: [...state.doc.items, action.item] },
        selectedId: action.item.id,
        dirty: true,
      };

    /*
     * A drag fires this on every frame, and snapshotting each one would fill the history with a
     * hundred near-identical documents: those are `transient`, and the gesture takes exactly one
     * checkpoint when it starts moving.
     */
    case "patch":
      return {
        ...state,
        past: action.transient ? state.past : pushHistory(state),
        future: [],
        doc: {
          ...state.doc,
          items: state.doc.items.map((item) =>
            item.id === action.id
              ? ({ ...item, ...action.patch } as NotebookPageItem)
              : item,
          ),
        },
        dirty: true,
      };

    case "remove":
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: {
          ...state.doc,
          items: state.doc.items.filter((item) => item.id !== action.id),
        },
        selectedId: state.selectedId === action.id ? null : state.selectedId,
        dirty: true,
      };

    case "select":
      return { ...state, selectedId: action.id };

    case "setPaper":
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: { ...state.doc, paper: action.paper },
        dirty: true,
      };

    /*
     * One checkpoint per finished stroke, unlike a transient `patch`. A stroke is a whole gesture already —
     * the pointer plumbing accumulates samples in its own state and only reaches the reducer when
     * the pen lifts — so one undo step per stroke is exactly what a drawer expects.
     */
    case "addStroke":
      if (pageLimit(state.doc, { stroke: action.stroke })) return state;
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: { ...state.doc, ink: [...state.doc.ink, action.stroke] },
        dirty: true,
      };

    /*
     * The whole erase gesture, not one stroke per swipe. Dragging the eraser across five strokes
     * is one action to the person doing it, so it should be one undo.
     */
    case "eraseStrokes": {
      if (action.ids.length === 0) return state;
      const doomed = new Set(action.ids);
      const remaining = state.doc.ink.filter(
        (stroke) => !doomed.has(stroke.id),
      );
      // Erasing over blank paper is a no-op, not an undo step that appears to do nothing.
      if (remaining.length === state.doc.ink.length) return state;
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: { ...state.doc, ink: remaining },
        dirty: true,
      };
    }

    case "clearInk":
      if (state.doc.ink.length === 0) return state;
      return {
        ...state,
        past: pushHistory(state),
        future: [],
        doc: { ...state.doc, ink: [] },
        dirty: true,
      };

    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        doc: previous,
        past: state.past.slice(0, -1),
        future: push(state.future, state.doc),
        // Selection can point at an item the undone document never had.
        selectedId: previous.items.some((item) => item.id === state.selectedId)
          ? state.selectedId
          : null,
        dirty: true,
      };
    }

    case "redo": {
      const next = state.future.at(-1);
      if (!next) return state;
      return {
        ...state,
        doc: next,
        past: pushHistory(state),
        future: state.future.slice(0, -1),
        // Same reason as undo, in the other direction.
        selectedId: next.items.some((item) => item.id === state.selectedId)
          ? state.selectedId
          : null,
        dirty: true,
      };
    }

    case "saved":
      return { ...state, dirty: false };
  }
}
