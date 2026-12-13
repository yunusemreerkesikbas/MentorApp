import { useEffect, useState } from "react";
import { BackHandler, ScrollView, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GalleryIcon } from "@solar-icons/react-native/linear/gallery";
import { LayersMinimalisticIcon } from "@solar-icons/react-native/linear/layers-minimalistic";
import { StickerSmileSquareIcon } from "@solar-icons/react-native/linear/sticker-smile-square";
import { TextSquareIcon } from "@solar-icons/react-native/linear/text-square";
import { Widget2Icon } from "@solar-icons/react-native/linear/widget-2";
import { createStickerItem, createTextItem, duplicateItem } from "@mentor/core/board-document";
import { applyTemplate, type BoardTemplateId } from "@mentor/core/board-templates";
import type { VisionBoardItem, VisionDto } from "@mentor/types";
import { A11Y_STEP, boardIsEmpty, editorBackStep, transformItem } from "../../../lib/board-editor.js";
import { haptics } from "../../../lib/haptics.js";
import { newRequestId } from "../../../lib/request-id.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { BoardStage, type BoardA11yAction } from "../board-stage.js";
import { useBoardDraft } from "../use-board-draft.js";
import { useBoardGestures } from "./board-gestures.js";
import { BoardPanel } from "./board-panel.js";
import { EditorDock } from "./editor-dock.js";
import { EditorPanel } from "./editor-panel.js";
import { EditorTopBar } from "./editor-top-bar.js";
import { ImagePanel } from "./image-panel.js";
import { boardLayerActions, type LayerTool } from "./board-layer-actions.js";
import { LayerBar } from "./layer-bar.js";
import { ColorPanel, FontPanel, FramePanel, OpacityPanel } from "./layer-options.js";
import { StickerPanel } from "./sticker-panel.js";
import { ShareSheet } from "./share-sheet.js";
import { TemplatePanel } from "./template-panel.js";
import { TextRow, useTextEdit, type TextSession } from "./text-row.js";
import { useBoardPhoto } from "./use-board-photo.js";
import { DraftLedge, WelcomeCard } from "./welcome-card.js";

const TABS = [
  { id: "image", label: "navImage", Icon: GalleryIcon },
  // Metin has no panel: it puts a text on the board at once.
  { id: "text", label: "navText", Icon: TextSquareIcon, expands: false },
  { id: "sticker", label: "navSticker", Icon: StickerSmileSquareIcon },
  { id: "template", label: "navTemplate", Icon: Widget2Icon },
  { id: "board", label: "navBoard", Icon: LayersMinimalisticIcon },
] as const;
type EditorTab = (typeof TABS)[number]["id"];
const TOOL_TITLE = { font: "font", color: "color", frame: "frame", opacity: "opacity" } as const;
const A11Y_DELTA: Record<Exclude<BoardA11yAction, "remove">, { scale: number; rotation: number }> = {
  larger: { scale: A11Y_STEP.scale, rotation: 0 },
  smaller: { scale: 1 / A11Y_STEP.scale, rotation: 0 },
  rotate: { scale: 1, rotation: A11Y_STEP.rotation },
};

/** "Kolajı düzenle": the board fixed on top, tools in a dock below, one panel at a time. */
export function BoardEditorScreen({ vision }: { vision: VisionDto }) {
  const t = useTranslations("visionBoard");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { palette, space } = useThemeTokens();
  const [panel, setPanel] = useState<EditorTab | null>(null);
  const [template, setTemplate] = useState<BoardTemplateId | null>(null);
  const [uploading, setUploading] = useState(false);
  const [boardBottom, setBoardBottom] = useState(0);
  const [scale, setScale] = useState(1);
  // The open option panel belongs to one item: selecting another closes it without an effect.
  const [tool, setTool] = useState<{ id: string; tool: LayerTool } | null>(null);
  const [textSession, setTextSession] = useState<TextSession | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const draft = useBoardDraft(vision, uploading, shareOpen, textSession !== null);
  const { state, dispatch } = draft;
  const text = useTextEdit(textSession, setTextSession, dispatch);
  const doc = state.doc;
  const photo = useBoardPhoto({ doc, template, insert: draft.insert, onUploading: setUploading, onPlaced: () => setPanel(null) });
  const selected = doc.items.find(item => item.id === state.selectedId) ?? null;
  const activeTool = selected && tool?.id === selected.id ? tool.tool : null;
  const optionTool = activeTool && activeTool !== "edit" ? activeTool : null;

  function transform(id: string, delta: { dx: number; dy: number; scale: number; rotation: number }) {
    const item = doc.items.find(candidate => candidate.id === id);
    if (item) dispatch({ type: "patch", id, patch: transformItem(item, delta) });
  }

  function select(id: string | null) {
    text.close();
    setPanel(null);
    if (id) haptics.selection();
    dispatch({ type: "select", id });
  }

  const { gesture, live } = useBoardGestures({
    items: doc.items, selectedId: state.selectedId, scale,
    onTap: select,
    onDoubleTap: id => {
      const item = doc.items.find(candidate => candidate.id === id);
      if (item?.kind === "text") text.open(item);
      else select(id);
    },
    onTransformStart: text.close,
    onCommit: transform,
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      const step = editorBackStep({ panelOpen: panel !== null || optionTool !== null, selectedId: state.selectedId });
      if (step === "closePanel") { setPanel(null); setTool(null); }
      if (step === "deselect") dispatch({ type: "select", id: null });
      return step !== "leave";
    });
    return () => subscription.remove();
  }, [panel, optionTool, state.selectedId, dispatch]);

  function openTab(tab: EditorTab) {
    if (tab !== "text") return setPanel(current => current === tab ? null : tab);
    // Metin has no panel: a new text lands selected with the keyboard row open.
    const item = createTextItem(newRequestId(), t("newText"), doc.items);
    if (!draft.insert(item)) return;
    setPanel(null);
    text.open(item, true);
  }

  const dock = <EditorDock tabs={TABS.map(tab => ({ ...tab, label: t(tab.label) }))} active={panel} onPress={openTab} />;
  const layerBar = selected && <LayerBar actions={boardLayerActions({ kind: selected.kind, active: activeTool, t,
    onTool: next => {
      if (next === "edit" && selected.kind === "text") return text.open(selected);
      setTool(activeTool === next ? null : { id: selected.id, tool: next });
    },
    onFront: () => dispatch({ type: "bringToFront", id: selected.id }),
    onBack: () => dispatch({ type: "sendToBack", id: selected.id }),
    onDuplicate: () => { if (draft.insert(duplicateItem(selected, newRequestId(), doc.items))) haptics.selection(); },
    onDelete: () => dispatch({ type: "remove", id: selected.id }),
  })} onDeselect={() => dispatch({ type: "select", id: null })} />;
  const onPatch = (patch: Partial<VisionBoardItem>) => {
    if (selected) dispatch({ type: "patch", id: selected.id, patch });
  };
  const status = draft.error ? "error" : draft.saving || draft.dirty ? "saving" : "saved";

  return <View style={{ flex: 1, backgroundColor: palette.bg }}>
    <View style={{ paddingTop: insets.top }}>
      <EditorTopBar status={status} onRetry={draft.retry}
        onBack={() => router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)/dashboard")}
        canUndo={draft.canUndo && !textSession} canRedo={draft.canRedo && !textSession}
        onUndo={() => dispatch({ type: "undo" })} onRedo={() => dispatch({ type: "redo" })}
        onShare={textSession || uploading ? undefined : () => { setPanel(null); dispatch({ type: "select", id: null }); setShareOpen(true); }} />
    </View>
    <View style={{ paddingHorizontal: space.md }}
      onLayout={event => setBoardBottom(event.nativeEvent.layout.y + event.nativeEvent.layout.height)}>
      <BoardStage doc={doc} selectedId={state.selectedId} gesture={gesture} live={live} onScale={setScale}
        onSelect={id => dispatch({ type: "select", id })}
        onA11yAction={(id, action) => {
          text.close();
          if (action === "remove") dispatch({ type: "remove", id });
          else transform(id, { dx: 0, dy: 0, ...A11Y_DELTA[action] });
        }} />
    </View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{
      gap: space.md, padding: space.md, paddingBottom: insets.bottom + 96,
    }}>
      {doc.status === "DRAFT" && <DraftLedge onPublish={draft.publish} disabled={uploading || draft.saving} />}
      {boardIsEmpty(doc) && !panel && !state.selectedId && <WelcomeCard onAddPhoto={() => setPanel("image")} />}
    </ScrollView>
    {textSession
      ? <TextRow value={textSession.value} selectAll={textSession.fresh && textSession.value === textSession.original}
        onChange={text.change} onDone={text.close} />
      : selected && optionTool
      ? <EditorPanel title={t(TOOL_TITLE[optionTool])} top={Math.max(boardBottom + space.sm, windowHeight / 2)}
        onClose={() => setTool(null)} footer={layerBar}>
        {optionTool === "font" && selected.kind === "text" && <FontPanel item={selected} onPatch={onPatch} />}
        {optionTool === "color" && selected.kind === "text" && <ColorPanel item={selected} onPatch={onPatch} />}
        {optionTool === "frame" && selected.kind === "image" && <FramePanel item={selected} onPatch={onPatch} />}
        {optionTool === "opacity" && <OpacityPanel item={selected} onPatch={onPatch} />}
      </EditorPanel>
      : selected
      ? <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + space.sm }}>{layerBar}</View>
      : panel && panel !== "text"
      ? <EditorPanel title={t(TABS.find(tab => tab.id === panel)!.label)} top={Math.max(boardBottom + space.sm, windowHeight / 2)} onClose={() => setPanel(null)} footer={dock}>
        {panel === "image" && <ImagePanel busy={photo.busy} issue={photo.issue} onPick={source => void photo.pick(source)} />}
        {panel === "sticker" && <StickerPanel onPick={asset => {
          if (!draft.insert(createStickerItem(newRequestId(), asset, doc.items))) return;
          haptics.selection();
          setPanel(null);
        }} />}
        {panel === "template" && <TemplatePanel active={template} onPick={id => {
          dispatch({ type: "replace", doc: applyTemplate(doc, id) });
          setTemplate(id);
        }} />}
        {panel === "board" && <BoardPanel doc={doc} selectedId={state.selectedId}
          onFrame={frame => dispatch({ type: "setFrame", frame })}
          onBackground={background => dispatch({ type: "setBackground", background })}
          onSelect={id => { dispatch({ type: "select", id }); setPanel(null); }} />}
      </EditorPanel>
      : <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + space.sm }}>{dock}</View>}
    {shareOpen && <ShareSheet doc={doc} onClose={() => setShareOpen(false)} />}
  </View>;
}
