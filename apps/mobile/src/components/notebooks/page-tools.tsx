import type { DragSourceHandlers } from "../vision-board/editor/drag-source.js";
import { memo, type ComponentType } from "react";
import { View } from "react-native";
import { AddCircleIcon } from "@solar-icons/react-native/linear/add-circle";
import { AddSquareIcon } from "@solar-icons/react-native/linear/add-square";
import { CopyIcon } from "@solar-icons/react-native/linear/copy";
import { DocumentTextIcon } from "@solar-icons/react-native/linear/document-text";
import { FullScreenSquareIcon } from "@solar-icons/react-native/linear/full-screen-square";
import { GalleryIcon } from "@solar-icons/react-native/linear/gallery";
import { LayerArrowUpIcon } from "@solar-icons/react-native/linear/layer-arrow-up";
import { MagnifierIcon } from "@solar-icons/react-native/linear/magnifier";
import { MinusCircleIcon } from "@solar-icons/react-native/linear/minus-circle";
import { PaletteIcon } from "@solar-icons/react-native/linear/palette";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { PenIcon } from "@solar-icons/react-native/linear/pen";
import { SquareAcademicCapIcon } from "@solar-icons/react-native/linear/square-academic-cap";
import { StickerSmileSquareIcon } from "@solar-icons/react-native/linear/sticker-smile-square";
import { TextSquareIcon } from "@solar-icons/react-native/linear/text-square";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import { PLATE_COLORS } from "@mentor/core/board-palettes";
import { NOTEBOOK_PAPERS, type NotebookKind, type NotebookPageItem, type NotebookPaper as PaperKind } from "@mentor/types";
import { dockTools, layerTools, type DockTool, type LayerToolId } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Chip } from "../ui/index.js";
import { EditorDock } from "../vision-board/editor/editor-dock.js";
import { LayerBar } from "../vision-board/editor/layer-bar.js";
import { ColorPanel, FontPanel, Option, Swatches } from "../vision-board/editor/layer-options.js";
import { PaperLines, SHEET } from "./notebook-paper.js";

type Icon = ComponentType<{ size?: number; color?: string }>;
type TextItem = Extract<NotebookPageItem, { kind: "text" }>;
type Patch = (patch: Partial<NotebookPageItem>) => void;
/** The half sheet over the dock: a tool of the page, or of the note in hand. */
export type PagePanel = "photo" | "sticker" | "paper" | "font" | "color";

const DOCK = {
  add: { Icon: AddSquareIcon, label: "toolAdd", expands: false },
  index: { Icon: MagnifierIcon, label: "toolIndex", expands: false },
  photo: { Icon: GalleryIcon, label: "toolPhoto", expands: true },
  sticker: { Icon: StickerSmileSquareIcon, label: "toolSticker", expands: true },
  paper: { Icon: DocumentTextIcon, label: "paper", expands: true },
  draw: { Icon: PenIcon, label: "toolDraw", expands: false },
  note: { Icon: TextSquareIcon, label: "toolNote", expands: false },
} as const satisfies Record<DockTool, { Icon: Icon; label: string; expands: boolean }>;

/** The page's tools. `photo` is false when the free photos are used up and there is no store to buy more in. */
export const PageDock = memo(function PageDock({ kind, photo, active, onPress, noteDrag }: {
  noteDrag?: DragSourceHandlers;
  kind: NotebookKind; photo: boolean; active: DockTool | null; onPress: (tool: DockTool) => void;
}) {
  const t = useTranslations("notebooks");
  return <EditorDock active={active} onPress={onPress} tabs={dockTools(kind).filter(id => photo || id !== "photo")
    .map(id => ({ id, label: t(DOCK[id].label), Icon: DOCK[id].Icon, expands: DOCK[id].expands, drag: id === "note" ? noteDrag : undefined }))} />;
});

const LAYER = {
  edit: { Icon: Pen2Icon, label: "toolEdit" },
  font: { Icon: TextSquareIcon, label: "toolFont" },
  color: { Icon: PaletteIcon, label: "toolColor" },
  study: { Icon: SquareAcademicCapIcon, label: "toolStudy" },
  enlarge: { Icon: FullScreenSquareIcon, label: "toolEnlarge" },
  duplicate: { Icon: CopyIcon, label: "toolDuplicate" },
  front: { Icon: LayerArrowUpIcon, label: "toolFront" },
  remove: { Icon: TrashBinTrashIcon, label: "toolRemove" },
} as const satisfies Record<LayerToolId, { Icon: Icon; label: string }>;

/** What can be done with the thing in hand, where the dock was. */
export function PageLayerBar({ kind, active, onPress, onDeselect }: {
  kind: NotebookPageItem["kind"]; active: PagePanel | null; onPress: (tool: LayerToolId) => void; onDeselect: () => void;
}) {
  const t = useTranslations("notebooks");
  return <LayerBar onDeselect={onDeselect} actions={layerTools(kind).map(id => ({ id, label: t(LAYER[id].label), Icon: LAYER[id].Icon,
    onPress: () => onPress(id), selected: active === id, danger: id === "remove" }))} />;
}

/** Each paper as a corner of itself. */
export function PaperPanel({ value, onPick }: { value: PaperKind; onPick: (paper: PaperKind) => void }) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  return <View style={{ flexDirection: "row", gap: space.sm }}>
    {NOTEBOOK_PAPERS.map(paper => <Option key={paper} label={t(paper)} selected={paper === value} onPress={() => onPick(paper)}
      style={{ flex: 1, paddingVertical: space.sm, gap: space.xs }}>
      <View style={{ width: 56, height: 72, borderRadius: 6, overflow: "hidden", backgroundColor: SHEET.paper }}>
        <PaperLines width={320} height={72} paper={paper} coil={false} />
      </View>
      <AppText variant="micro" numberOfLines={1}>{t(paper)}</AppText>
    </Option>)}
  </View>;
}

/** The server's own range for a text's letters. */
const TEXT_SIZE = { min: 12, max: 160, step: 4 };

export function NoteFontPanel({ item, onPatch }: { item: TextItem; onPatch: Patch }) {
  const t = useTranslations("notebooks");
  const b = useTranslations("visionBoard");
  const { palette, space } = useThemeTokens();
  const size = Math.round(item.size);
  const resize = (by: number) => onPatch({ size: Math.max(TEXT_SIZE.min, Math.min(TEXT_SIZE.max, size + by)) });
  return <>
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <AppText variant="caption" tone="secondary" style={{ flex: 1 }}>{t("fontSize")}</AppText>
      {([["smaller", MinusCircleIcon, -TEXT_SIZE.step], ["larger", AddCircleIcon, TEXT_SIZE.step]] as const).map(([key, Icon, by]) =>
        <Option key={key} label={`${b(key)}, ${t("fontSize")} ${size}`} selected={false} onPress={() => resize(by)} style={{ width: 64 }}>
          <Icon size={24} color={palette.main} />
        </Option>)}
    </View>
    <FontPanel item={item} onPatch={onPatch} />
  </>;
}

/** Web note tools: the letters' colour, and the coloured plate behind them. */
export function NoteColorPanel({ item, onPatch }: { item: TextItem; onPatch: Patch }) {
  const t = useTranslations("notebooks");
  const plate = item.background;
  return <>
    <ColorPanel item={item} onPatch={onPatch} />
    <AppText variant="caption" tone="secondary" accessibilityRole="header">{t("plate")}</AppText>
    <View style={{ flexDirection: "row" }}><Chip label={t("plateNone")} selected={!plate} onPress={() => onPatch({ background: null })} /></View>
    <Swatches colors={PLATE_COLORS} value={plate?.color} onPick={color =>
      onPatch({ background: plate?.color === color ? null : { opacity: 1, padding: 24, radius: 8, ...plate, color } })} />
  </>;
}
