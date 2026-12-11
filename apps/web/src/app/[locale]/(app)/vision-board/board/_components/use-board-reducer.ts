"use client";

import { useCallback, useMemo, useReducer } from "react";
import type { VisionBoardDoc, VisionBoardItem } from "@mentor/types";
import { boardReducer, initialBoardState } from "@mentor/core/board-reducer";

// The pure reducer lives in @mentor/core so the mobile editor shares the same undo and layer rules.
export {
  boardReducer,
  initialBoardState,
  type BoardAction,
  type BoardState,
} from "@mentor/core/board-reducer";

export function useBoardReducer(initial: VisionBoardDoc, dirty = false) {
  const [state, dispatch] = useReducer(boardReducer, initial, (doc) =>
    initialBoardState(doc, dirty),
  );

  const selected = useMemo(
    () => state.doc.items.find((item) => item.id === state.selectedId) ?? null,
    [state.doc.items, state.selectedId],
  );

  const patchSelected = useCallback(
    (patch: Partial<VisionBoardItem>, transient = false) => {
      if (!state.selectedId) return;
      dispatch({ type: "patch", id: state.selectedId, patch, transient });
    },
    [state.selectedId],
  );

  return {
    state,
    dispatch,
    selected,
    patchSelected,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
