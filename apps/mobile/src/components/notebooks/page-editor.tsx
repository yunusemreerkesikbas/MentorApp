import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Alert, BackHandler, useWindowDimensions, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import { useMutation } from "@tanstack/react-query";
import { UndoLeftIcon } from "@solar-icons/react-native/linear/undo-left";
import { UndoRightIcon } from "@solar-icons/react-native/linear/undo-right";
import { createNoteItem, createStickerItem, topZ } from "@mentor/core/notebook-layout";
import { hasBlankNote, initialNotebookPageState, notebookPageReducer, pageLimit, type NotebookPageLimit } from "@mentor/core/notebook-page-reducer";
import type { NotebookEntryDto, NotebookPageDto, NotebookPageItem } from "@mentor/types";
import { deleteNotebookEntry } from "../../lib/analysis-api.js";
import { transformItem } from "../../lib/board-editor.js";
import { usePageDrag, type DropPosition } from "./page-drag.js";
import { pageSwipe } from "../../lib/notebook-drag.js";
import { haptics } from "../../lib/haptics.js";
import { uploadPagePhoto } from "../../lib/notebook-api.js";
import { bookBackStep, photoItem, placeCards, withoutCard, withoutGoneCards, type DockTool, type LayerToolId } from "../../lib/notebooks-view.js";
import { notebookLimit } from "../../lib/paywall.js";
import { newRequestId } from "../../lib/request-id.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { usePaywall } from "../premium/use-paywall.js";
import { EditorPanel } from "../vision-board/editor/editor-panel.js";
import { ImagePanel } from "../vision-board/editor/image-panel.js";
import { StickerPanel } from "../vision-board/editor/sticker-panel.js";
import { TextRow, useTextEdit, type TextSession } from "../vision-board/editor/text-row.js";
import { BookFrame } from "./book-scene.js";
import { useDeskRoom } from "./desk-scene.js";
import { NotebookLightbox, NotebookPage, type PageHandlers } from "./notebook-page.js";
import { NotebookPager } from "./notebook-pager.js";
import { NoteColorPanel, NoteFontPanel, PageDock, PageLayerBar, PaperPanel, type PagePanel } from "./page-tools.js";
import { PenTray } from "./pen-tray.js";
import { SceneButton } from "./scene-button.js";
import { Leaf, SaveNote } from "./page-frame.js";
import type { OpenPageApi, PageProps } from "./open-page.js";

const LIMIT_COPY = { entries: "pageFullEntries", items: "pageFullItems", strokes: "pageFullInk", points: "pageFullInk" } as const satisfies Record<NotebookPageLimit, string>;


export function Page({ book, page, save: { saver, status }, pens, pager, turn, dir, onBack, onSheet, onPage, onRefresh, server }: PageProps & { turn: SharedValue<number>; server: NotebookPageDto }) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  const room = useDeskRoom();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const toast = useToast();
  const paywall = usePaywall();
  const [now] = useState(Date.now);
  const [state, dispatch] = useReducer(notebookPageReducer, null, () => {
    const copy = saver.open(page, server.doc);
    const doc = withoutGoneCards(copy, server.entries);
    // A copy still waiting to be saved would be refused again with the gone card on it.
    return initialNotebookPageState(doc, copy !== server.doc && doc !== copy);
  });
  const { doc, selectedId, dirty } = state;
  // Cards put here that the server's copy of the page does not carry yet.
  const [placed, setPlaced] = useState<NotebookEntryDto[]>([]);
  const entries = [...server.entries, ...placed.filter(entry => !server.entries.some(known => known.id === entry.id))];
  const [panel, setPanel] = useState<PagePanel | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [large, setLarge] = useState<string | null>(null);
  const [textSession, setTextSession] = useState<TextSession | null>(null);
  const text = useTextEdit(textSession, setTextSession, dispatch);
  const selected = doc.items.find(item => item.id === selectedId);
  const ofNote = panel === "font" || panel === "color";
  const shown = ofNote && selected?.kind !== "text" ? null : panel;

  // The saver keeps the newest copy from here on; a note with no words yet is not one to keep.
  useEffect(() => { if (dirty && !hasBlankNote(doc)) saver.change(page, doc); }, [saver, page, doc, dirty]);

  const latest = useRef({ ...state, entries });
  useLayoutEffect(() => { latest.current = { ...state, entries }; });
  const read = useRef(server);
  useEffect(() => {
    if (read.current === server) return;
    read.current = server;
    const { doc: mine, past, dirty: edited, entries: known } = latest.current;
    // From its first answer on, the server alone says whether a card still exists.
    setPlaced(old => old.filter(entry => !server.entries.some(saved => saved.id === entry.id)));
    // A page nobody touched follows the server. An edited one keeps its edits and only loses the
    // cards deleted meanwhile: the server takes no page that still holds one.
    const untouched = !edited && past.length === 0;
    const kept = withoutGoneCards(untouched ? server.doc : mine, known);
    if (untouched || kept !== mine) dispatch({ type: "replace", doc: kept, dirty: edited });
  }, [server]);

  const upload = useMutation({
    mutationFn: ({ source }: { source: "gallery" | "camera"; position?: DropPosition }) => uploadPagePhoto(source),
    onSuccess: (photo, { position }) => {
      if (!photo) return;
      const item = photoItem(newRequestId(), photo, latest.current.doc.items);
      dispatch({ type: "add", item: { ...item, ...position?.(item) } });
      setPanel(null);
    },
  });
  const photoLimit = notebookLimit(book.limits, "photo");
  const removeCard = useMutation({ mutationFn: deleteNotebookEntry, onSuccess: (_, entryId) => {
    haptics.success();
    drop(entryId);
    void onRefresh();
  }, onError: () => toast.show(t("cardDeleteError")) });

  /** False, with the reason said once, when the page has no room for it. */
  function fits(add: Parameters<typeof pageLimit>[1]) {
    const limit = pageLimit(doc, add);
    if (limit) toast.show(t(LIMIT_COPY[limit]));
    return !limit;
  }
  function place(item: NotebookPageItem) {
    if (!fits({ item })) return false;
    dispatch({ type: "add", item });
    haptics.selection();
    return true;
  }
  function placeEntries(cards: Parameters<OpenPageApi["place"]>[0]) {
    const { items, limit } = placeCards(latest.current.doc, cards.map(({ entry, aspect }) => ({ id: entry.id, aspect })), newRequestId);
    setPlaced(old => [...old, ...cards.map(card => card.entry)]);
    for (const item of items) dispatch({ type: "add", item });
    if (items.length) haptics.selection();
    return limit && t(LIMIT_COPY[limit]);
  }
  function drop(entryId: string) {
    setPlaced(old => old.filter(entry => entry.id !== entryId));
    const kept = withoutCard(latest.current.doc, entryId);
    if (kept !== latest.current.doc) dispatch({ type: "replace", doc: kept, dirty: true });
  }
  const patch = (next: Partial<NotebookPageItem>) => { if (selected) dispatch({ type: "patch", id: selected.id, patch: next }); };

  function select(id: string | null) {
    text.close();
    setPanel(null);
    if (id) haptics.selection();
    dispatch({ type: "select", id });
  }

  function remove(item: NotebookPageItem) {
    const drop = () => dispatch({ type: "remove", id: item.id });
    if (item.kind !== "entry") return drop();
    Alert.alert(t("cardRemoveTitle"), t("cardRemoveBody"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("cardRemoveFromPage"), onPress: drop },
      { text: t("cardDelete"), style: "destructive", onPress: () => Alert.alert(t("cardDelete"), t("cardDeleteConfirm"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("cardDelete"), style: "destructive", onPress: () => removeCard.mutate(item.entryId) },
      ]) },
    ]);
  }

  /** What a second tap on a thing does, and the first button of its bar. */
  function openItem(item: NotebookPageItem) {
    if (item.kind === "text") text.open(item);
    else if (item.kind === "entry") onSheet({ entryId: item.entryId });
    else if (item.kind === "image" && item.url) setLarge(item.url);
  }

  const find = (id: string | null) => doc.items.find(item => item.id === id);
  const removeById = (id: string) => { const item = find(id); if (item) remove(item); };
  const drag = usePageDrag((asset, position) => {
    if (asset === "gallery" || asset === "camera") {
      if (!upload.isPending && position({ width: 0, height: 0 })) upload.mutate({ source: asset, position });
      return;
    }
    const item = asset === "note" ? createNoteItem(newRequestId(), "", doc.items) : createStickerItem(newRequestId(), asset, doc.items);
    const point = position(item);
    if (!point || !place({ ...item, ...point })) return;
    setPanel(null);
    if (item.kind === "text") text.open(item, true);
  }, removeById);
  const on: PageHandlers = {
    drag,
    onEmptyPan: (dx, dy) => {
      if (shown || textSession || upload.isPending) return;
      const way = pageSwipe(dx, dy);
      const go = way === 1 ? pager.next : way === -1 ? pager.prev : null;
      if (go) { haptics.selection(); go(); }
    },
    onTap: select,
    onDoubleTap: id => { const item = find(id); select(id); if (item) openItem(item); },
    onTransformStart: text.close,
    onTransform: (id, delta) => { const item = find(id); if (item) dispatch({ type: "patch", id, patch: transformItem(item, delta) }); },
    onRemove: removeById,
    // The note in hand makes room for what is written into it. Others stay as they were left, so looking at a page never edits it.
    onTextHeight: (id, height) => {
      const item = find(id);
      if (id === selectedId && item && height > item.height + 1) dispatch({ type: "patch", id, patch: { height: Math.ceil(height) }, transient: true });
    },
    onStroke: stroke => {
      if (!fits({ stroke })) return false;
      dispatch({ type: "addStroke", stroke });
      return true;
    },
    onErase: ids => dispatch({ type: "eraseStrokes", ids }),
  };

  function pickTool(tool: DockTool) {
    if (tool === "add" || tool === "index") return onSheet(tool);
    if (tool === "draw") { setPanel(null); setDrawing(true); return; }
    if (tool === "note") {
      const item = createNoteItem(newRequestId(), "", doc.items);
      setPanel(null);
      if (item.kind === "text" && place(item)) text.open(item, true);
      return;
    }
    if (tool === "photo" && photoLimit) return paywall.open(undefined, photoLimit);
    setPanel(panel === tool ? null : tool);
  }

  function pickLayer(tool: LayerToolId) {
    if (!selected) return;
    if (tool === "font" || tool === "color") return setPanel(panel === tool ? null : tool);
    setPanel(null);
    if (tool === "front") patch({ z: topZ(doc.items) + 1 });
    else if (tool === "remove") remove(selected);
    else if (tool === "duplicate") place({ ...selected, id: newRequestId(), x: selected.x + 40, y: selected.y + 40, z: topZ(doc.items) + 1 });
    else openItem(selected);
  }

  const api = useRef({ place: placeEntries, drop, pick: pickTool });
  useLayoutEffect(() => { api.current = { place: placeEntries, drop, pick: pickTool }; });
  const held = doc.items.flatMap(item => item.kind === "entry" ? [item.entryId] : []).join();
  const hideDock = !!(selected || drawing || shown || textSession);
  const { noteDrag } = drag;
  useLayoutEffect(() => {
    onPage({ hideDock, noteDrag, cards: new Set(held.split(",")), place: cards => api.current.place(cards), drop: id => api.current.drop(id), pick: tool => api.current.pick(tool) });
    return () => onPage(null);
  }, [held, hideDock, noteDrag, onPage]);

  /** One thing at a time: the panel, the pen, the thing in hand, then the notebook itself. */
  const back = useCallback(() => {
    const step = bookBackStep({ panelOpen: shown !== null, drawing, selectedId });
    if (step === "closePanel") setPanel(null);
    if (step === "stopDrawing") setDrawing(false);
    if (step === "deselect") dispatch({ type: "select", id: null });
    return step !== "leave";
  }, [shown, drawing, selectedId]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", back);
    return () => subscription.remove();
  }, [back]));

  const canUndo = state.past.length > 0 && !textSession;
  const canRedo = state.future.length > 0 && !textSession;
  const undo = () => dispatch({ type: "undo" });
  const redo = () => dispatch({ type: "redo" });
  // A page turned away from mid-upload would have nowhere to put the photo.
  const turns = upload.isPending ? { ...pager, prev: null, next: null, onLabel: null } : pager;
  const tools = selected
    ? <PageLayerBar kind={selected.kind} active={shown} onPress={pickLayer} onDeselect={() => select(null)} />
    : <PageDock kind={book.kind} photo={!photoLimit || paywall.canSell} noteDrag={drag.noteDrag} active={panel === "font" || panel === "color" ? null : panel} onPress={pickTool} />;
  const panelTop = Math.round(windowHeight * 0.54);

  return (
    <>
      <BookFrame title={book.title ?? t("coverTitle")} wide onBack={() => { text.close(); if (!back()) onBack(); }}
        note={<SaveNote status={status} />} onNote={status === "error" ? () => void saver.retry() : undefined}
        floor={textSession || shown ? 0 : hideDock ? insets.bottom + space.sm : 10}
        actions={drawing ? null : <>
          <SceneButton label={t("undo")} disabled={!canUndo} onPress={undo}><UndoLeftIcon size={20} color={room.chipInk} /></SceneButton>
          <SceneButton label={t("redo")} disabled={!canRedo} onPress={redo}><UndoRightIcon size={20} color={room.chipInk} /></SceneButton>
        </>}
        footer={textSession
          ? <TextRow label={t("noteText")} value={textSession.value} selectAll={false} onChange={text.change} onDone={text.close} />
          // The page is laid out again in what the panel leaves of the screen, never under it.
          : shown ? <View style={{ height: windowHeight - panelTop }} />
            : drawing ? <PenTray pens={pens} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} onDone={() => setDrawing(false)} />
              : <View style={{ gap: 10 }}><NotebookPager {...turns} />{selected ? tools : null}</View>}>
        <Leaf turn={turn} dir={dir}>{size => <NotebookPage {...size} doc={doc} entries={entries} now={now}
          selectedId={selectedId} pen={pens.pen} drawing={drawing} on={on} />}</Leaf>
      </BookFrame>
      {shown && !textSession ? <EditorPanel draggable top={panelTop} onClose={() => setPanel(null)} footer={tools}
        title={t(({ photo: "toolPhoto", sticker: "toolSticker", paper: "paper", font: "toolFont", color: "toolColor" } as const)[shown])}>
        {shown === "photo" ? <ImagePanel drag={drag.source} busy={upload.isPending} issue={upload.error instanceof ApiClientError ? upload.error.message : upload.isError ? t("imageError") : ""} onPick={source => upload.mutate({ source })} /> : null}
        {shown === "sticker" ? <StickerPanel drag={drag.source} onPick={asset => { if (place(createStickerItem(newRequestId(), asset, doc.items))) setPanel(null); }} /> : null}
        {shown === "paper" ? <PaperPanel value={doc.paper}
          onPick={paper => { if (paper !== doc.paper) { haptics.selection(); dispatch({ type: "setPaper", paper }); } }} /> : null}
        {shown === "font" && selected?.kind === "text" ? <NoteFontPanel item={selected} onPatch={patch} /> : null}
        {shown === "color" && selected?.kind === "text" ? <NoteColorPanel item={selected} onPatch={patch} /> : null}
      </EditorPanel> : null}
      {drag.layer}
      {large ? <NotebookLightbox uri={large} close={() => setLarge(null)} /> : null}
    </>
  );
}
