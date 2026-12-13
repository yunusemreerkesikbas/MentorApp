"use client";

import { useCallback, useReducer } from "react";
import type {
  NotebookInkStroke,
  NotebookPageDoc,
  NotebookPageItem,
} from "@mentor/types";
import {
  initialNotebookPageState,
  notebookPageReducer,
} from "@mentor/core/notebook-page-reducer";

/** One open page: the shared reducer with its stable callbacks. */
export function useNotebookPage(initial: NotebookPageDoc) {
  const [state, dispatch] = useReducer(
    notebookPageReducer,
    initial,
    (doc) => initialNotebookPageState(doc),
  );

  // Every caller takes its own checkpoint first: a drag, the note controls, typing in place.
  const patch = useCallback(
    (id: string, next: Partial<NotebookPageItem>) =>
      dispatch({ type: "patch", id, patch: next, transient: true }),
    [],
  );
  const checkpoint = useCallback(() => dispatch({ type: "checkpoint" }), []);
  // Referentially stable: `use-ink-draw` holds this across a whole gesture.
  const addStroke = useCallback(
    (stroke: NotebookInkStroke) => dispatch({ type: "addStroke", stroke }),
    [],
  );
  const eraseStrokes = useCallback(
    (ids: string[]) => dispatch({ type: "eraseStrokes", ids }),
    [],
  );

  const selected =
    state.doc.items.find((item) => item.id === state.selectedId) ?? null;

  return {
    state,
    dispatch,
    patch,
    checkpoint,
    addStroke,
    eraseStrokes,
    selected,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
