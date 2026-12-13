import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, BackHandler, useWindowDimensions, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { UndoLeftIcon } from "@solar-icons/react-native/linear/undo-left";
import { UndoRightIcon } from "@solar-icons/react-native/linear/undo-right";
import { createNoteItem, createStickerItem, topZ } from "@mentor/core/notebook-layout";
import { hasBlankNote, initialNotebookPageState, notebookPageReducer, pageLimit, type NotebookPageLimit } from "@mentor/core/notebook-page-reducer";
import type { NotebookEntryDto, NotebookPageDto, NotebookPageItem, NotebookSummaryDto } from "@mentor/types";
import { deleteNotebookEntry } from "../../lib/analysis-api.js";
import { transformItem } from "../../lib/board-editor.js";
import { haptics } from "../../lib/haptics.js";
import { getPage, uploadPagePhoto } from "../../lib/notebook-api.js";
import type { SaveStatus } from "../../lib/notebook-saver.js";
import { bookBackStep, fitPage, photoItem, placeCards, withoutCard, withoutGoneCards, type DockTool, type LayerToolId } from "../../lib/notebooks-view.js";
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
import { BookFrame, BookSlot } from "./book-scene.js";
import { DeskNotice, SnugText, useDeskRoom } from "./desk-scene.js";
import { NotebookLightbox, NotebookPage, type PageHandlers } from "./notebook-page.js";
import { NotebookPager, TurningLeaf, useLeafTurn } from "./notebook-pager.js";
import { NotebookPaper } from "./notebook-paper.js";
import { NoteColorPanel, NoteFontPanel, PageDock, PageLayerBar, PaperPanel, type PagePanel } from "./page-tools.js";
import { PenTray } from "./pen-tray.js";
import { SceneButton } from "./scene-button.js";
import { pageKey, type PageSaver } from "./use-page-saver.js";
import type { Pens } from "./use-pens.js";

/** What the sheets over an open page can ask of it. */
export type OpenPageApi = {
  /** The cards lying on the page. */
  cards: ReadonlySet<string>;
  /** Lays cards in the first free spots. Gives the words to say when they did not all fit. */
  place: (cards: readonly { entry: NotebookEntryDto; aspect: number | null }[]) => string | null;
  /** The card is gone from the notebook, so from the page too. */
  drop: (entryId: string) => void;
  /** Another tool of the dock, picked while a sheet covers it. */
  pick: (tool: DockTool) => void;
};
const LIMIT_COPY = { entries: "pageFullEntries", items: "pageFullItems", strokes: "pageFullInk", points: "pageFullInk" } as const satisfies Record<NotebookPageLimit, string>;

type Pager = { label: string; prev: (() => void) | null; next: (() => void) | null; onLabel: (() => void) | null };
type Props = {
  book: NotebookSummaryDto; bookId: string | undefined; page: number; save: PageSaver; pens: Pens; pager: Pager;
  dir: 1 | -1 | 0; still: boolean; onBack: () => void;
  /** Opens what lies over the page: the form for a new mistake, the list, or one card to look at. */
  onSheet: (open: "add" | "index" | { entryId: string }) => void;
  /** The page in hand, for those sheets; null once it is turned away from. */
  onPage: (page: OpenPageApi | null) => void;
  /** A card was deleted from here: the book, the contents and the analysis hear of it. */
  onRefresh: () => Promise<void>;
};

const SAVE_COPY = { saved: "saved", saving: "saving", error: "unsaved" } as const;
const SAVE_INK = { saved: "#2e7d54", saving: "#5d5348", error: "#b42318" } as const;
/** The line under the notebook's name. Only a failure is read aloud by itself. */
export function SaveNote({ status }: { status: SaveStatus }) {
  const t = useTranslations("notebooks");
  return (
    <View accessibilityLiveRegion={status === "error" ? "assertive" : "none"} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      {status === "saved" ? <CheckCircleIcon size={13} color={SAVE_INK.saved} /> : null}
      <SnugText numberOfLines={1} style={{ fontSize: 12, fontWeight: "700", color: SAVE_INK[status] }}>{t(SAVE_COPY[status])}</SnugText>
    </View>
  );
}

/** One page of the open notebook with everything that can be done to it. */
export function OpenPage(props: Props) {
  const { bookId, page, book, pager, dir, still, save } = props;
  // One turn for the waiting sheet and the page that takes its place.
  const turn = useLeafTurn(still || dir === 0);
  const t = useTranslations("notebooks");
  const room = useDeskRoom();
  const query = useQuery({ queryKey: pageKey(bookId, page), queryFn: () => getPage(page, bookId) });
  if (query.data) return <Page {...props} turn={turn} server={query.data} />;
  return (
    <BookFrame title={book.title ?? t("coverTitle")} wide onBack={props.onBack} footer={<NotebookPager {...pager} />}
      note={<SaveNote status={save.status} />} onNote={save.status === "error" ? () => void save.saver.retry() : undefined}>
      {query.isError ? <View style={{ flex: 1, justifyContent: "center" }}>
        <DeskNotice room={room} message={t("error")} action={t("retry")} onAction={() => void query.refetch()} />
      </View> : <Leaf turn={turn} dir={dir}>{size => <NotebookPaper {...size}>
        <View accessibilityLabel={t("loading")} style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator color={SAVE_INK.saving} /></View>
      </NotebookPaper>}</Leaf>}
    </BookFrame>
  );
}

/** The sheet itself turns in; the bars around it stand still. */
function Leaf({ turn, dir, children }: {
  turn: SharedValue<number>; dir: 1 | -1 | 0; children: (size: { width: number; height: number }) => ReactNode;
}) {
  const { space } = useThemeTokens();
  return (
    <TurningLeaf turn={turn} dir={dir} swipe={false} onTurn={() => undefined}>
      <View style={{ flex: 1, paddingTop: space.md, paddingHorizontal: space.md }}>
        {/* Hung from the top: while a panel comes up the sheet may outgrow the slot for a frame, and must not climb over the bar. */}
        <BookSlot>{size => <View style={{ flex: 1, alignItems: "center" }}>{children(fitPage(size))}</View>}</BookSlot>
      </View>
    </TurningLeaf>
  );
}

function Page({ book, page, save: { saver, status }, pens, pager, turn, dir, onBack, onSheet, onPage, onRefresh, server }: Props & { turn: SharedValue<number>; server: NotebookPageDto }) {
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

  const upload = useMutation({ mutationFn: uploadPagePhoto, onSuccess: photo => {
    if (!photo) return;
    dispatch({ type: "add", item: photoItem(newRequestId(), photo, latest.current.doc.items) });
    setPanel(null);
  } });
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
  const on: PageHandlers = {
    onTap: select,
    onDoubleTap: id => { const item = find(id); select(id); if (item) openItem(item); },
    onTransformStart: text.close,
    onTransform: (id, delta) => { const item = find(id); if (item) dispatch({ type: "patch", id, patch: transformItem(item, delta) }); },
    onRemove: id => { const item = find(id); if (item) remove(item); },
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
  useEffect(() => {
    onPage({ cards: new Set(held.split(",")), place: cards => api.current.place(cards), drop: id => api.current.drop(id), pick: tool => api.current.pick(tool) });
    return () => onPage(null);
  }, [held, onPage]);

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
    : <PageDock kind={book.kind} photo={!photoLimit || paywall.canSell} active={panel === "font" || panel === "color" ? null : panel} onPress={pickTool} />;
  const panelTop = Math.round(windowHeight * 0.54);

  return (
    <>
      <BookFrame title={book.title ?? t("coverTitle")} wide onBack={() => { text.close(); if (!back()) onBack(); }}
        note={<SaveNote status={status} />} onNote={status === "error" ? () => void saver.retry() : undefined}
        floor={textSession || shown ? 0 : insets.bottom + space.sm}
        actions={drawing ? null : <>
          <SceneButton label={t("undo")} disabled={!canUndo} onPress={undo}><UndoLeftIcon size={20} color={room.chipInk} /></SceneButton>
          <SceneButton label={t("redo")} disabled={!canRedo} onPress={redo}><UndoRightIcon size={20} color={room.chipInk} /></SceneButton>
        </>}
        footer={textSession
          ? <TextRow label={t("noteText")} value={textSession.value} selectAll={false} onChange={text.change} onDone={text.close} />
          // The page is laid out again in what the panel leaves of the screen, never under it.
          : shown ? <View style={{ height: windowHeight - panelTop }} />
            : drawing ? <PenTray pens={pens} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} onDone={() => setDrawing(false)} />
              : <View style={{ gap: 10 }}><NotebookPager {...turns} />{tools}</View>}>
        <Leaf turn={turn} dir={dir}>{size => <NotebookPage {...size} doc={doc} entries={entries} now={now}
          selectedId={selectedId} pen={pens.pen} drawing={drawing} on={on} />}</Leaf>
      </BookFrame>
      {shown && !textSession ? <EditorPanel top={panelTop} onClose={() => setPanel(null)} footer={tools}
        title={t(({ photo: "toolPhoto", sticker: "toolSticker", paper: "paper", font: "toolFont", color: "toolColor" } as const)[shown])}>
        {shown === "photo" ? <ImagePanel busy={upload.isPending} issue={upload.isError ? t("imageError") : ""} onPick={source => upload.mutate(source)} /> : null}
        {shown === "sticker" ? <StickerPanel onPick={asset => { if (place(createStickerItem(newRequestId(), asset, doc.items))) setPanel(null); }} /> : null}
        {shown === "paper" ? <PaperPanel value={doc.paper}
          onPick={paper => { if (paper !== doc.paper) { haptics.selection(); dispatch({ type: "setPaper", paper }); } }} /> : null}
        {shown === "font" && selected?.kind === "text" ? <NoteFontPanel item={selected} onPatch={patch} /> : null}
        {shown === "color" && selected?.kind === "text" ? <NoteColorPanel item={selected} onPatch={patch} /> : null}
      </EditorPanel> : null}
      {large ? <NotebookLightbox uri={large} close={() => setLarge(null)} /> : null}
    </>
  );
}
