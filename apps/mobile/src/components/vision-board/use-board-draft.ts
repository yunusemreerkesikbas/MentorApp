import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Alert } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import { usePreventRemove } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { boardReducer, initialBoardState, type BoardAction } from "@mentor/core/board-reducer";
import { visionBoardDocSchema } from "@mentor/validation";
import type { VisionBoardDoc, VisionBoardItem, VisionDto } from "@mentor/types";
import { openBoard } from "../../lib/vision-board-view.js";
import { saveBoard } from "../../lib/vision-board-api.js";
import { markBoardHung } from "./hung-board.js";
import { useTranslations } from "../../providers/i18n-provider.js";

const AUTOSAVE_MS = 2000;

/**
 * The editor's document: the shared web reducer (undo/redo, layer order) plus autosave.
 * Dirty is "differs from what the server last acknowledged", by reference, so undoing back to
 * the saved board leaves nothing to save.
 */
export function useBoardDraft(vision: VisionDto, uploading: boolean, sharing: boolean, editing = false) {
  const client = useQueryClient();
  const t = useTranslations("visionBoard");
  // Start from the board as history zero: an undo on a freshly opened board does nothing.
  const [state, rawDispatch] = useReducer(boardReducer, vision, v => initialBoardState(openBoard(v)));
  const [saved, setSaved] = useState<VisionBoardDoc | null>(vision.board);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urgent = useRef(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  const dirty = saved !== state.doc;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const dispatch = useCallback((action: BoardAction) => {
    setError(null);
    rawDispatch(action);
  }, []);

  const persist = useCallback(async (snapshot: VisionBoardDoc) => {
    if (busy.current) return;
    busy.current = true;
    urgent.current = false;
    setSaving(true);
    setError(null);
    try {
      const response = await saveBoard(snapshot);
      client.setQueryData(["coaching", "vision"], response);
      if (snapshot.status === "PUBLISHED") markBoardHung();
      if (mounted.current) setSaved(snapshot);
    } catch (failure) {
      if (mounted.current) setError(failure instanceof ApiClientError ? failure.body.message : t("failure"));
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [client, t]);

  useEffect(() => {
    // A half-typed text can be empty, which the schema refuses: wait until the row closes.
    if (!dirty || saving || error || confirming || editing) return;
    const timer = setTimeout(() => void persist(state.doc), urgent.current ? 0 : AUTOSAVE_MS);
    autosaveTimer.current = timer;
    return () => clearTimeout(timer);
  }, [dirty, saving, error, confirming, editing, state.doc, persist]);

  usePreventRemove(!sharing && (dirty || saving || uploading), ({ repeat }) => {
    if (busy.current || uploading || confirming) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    setConfirming(true);
    Alert.alert(t("savePending"), undefined, [
      { text: t("stay"), style: "cancel", onPress: () => setConfirming(false) },
      { text: t("discard"), style: "destructive", onPress: repeat },
    ], { cancelable: true, onDismiss: () => setConfirming(false) });
  });

  /** Adds an item unless the board is at a schema limit; returns whether it went in. */
  const insert = useCallback((item: VisionBoardItem) => {
    if (!visionBoardDocSchema.safeParse({ ...state.doc, items: [...state.doc.items, item] }).success) return false;
    dispatch({ type: "add", item });
    return true;
  }, [dispatch, state.doc]);

  return {
    state,
    dispatch,
    insert,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    dirty,
    saving,
    error,
    retry: () => void persist(state.doc),
    /** Show the board on the home screen, saved straight away rather than after the pause. */
    publish: () => {
      urgent.current = true;
      dispatch({ type: "setStatus", status: "PUBLISHED" });
    },
  };
}
