import { CopyIcon } from "@solar-icons/react-native/linear/copy";
import { FrameIcon } from "@solar-icons/react-native/linear/frame";
import { LayerArrowDownIcon } from "@solar-icons/react-native/linear/layer-arrow-down";
import { LayerArrowUpIcon } from "@solar-icons/react-native/linear/layer-arrow-up";
import { PaletteIcon } from "@solar-icons/react-native/linear/palette";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { TextSquareIcon } from "@solar-icons/react-native/linear/text-square";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import { WaterdropIcon } from "@solar-icons/react-native/linear/waterdrop";
import type { VisionBoardItem } from "@mentor/types";
import type { TranslationCatalog } from "../../../i18n/tr.ts";
import type { LayerAction } from "./layer-bar.js";

/** Tools that open an option panel above the bar; `edit` opens the keyboard text row instead. */
export type LayerTool = "edit" | "font" | "color" | "frame" | "opacity";

const TOOLS: Record<VisionBoardItem["kind"], readonly LayerTool[]> = {
  text: ["edit", "font", "color", "opacity"],
  image: ["frame", "opacity"],
  sticker: ["opacity"],
};
const TOOL_ICON: Record<LayerTool, LayerAction["Icon"]> = { edit: Pen2Icon, font: TextSquareIcon, color: PaletteIcon, frame: FrameIcon, opacity: WaterdropIcon };
const TOOL_LABEL = { edit: "editTool", font: "font", color: "color", frame: "frame", opacity: "opacity" } as const;

/** What the collage can do with the selected item: its own tools, then the layer moves. */
export function boardLayerActions({ kind, active, t, onTool, onFront, onBack, onDuplicate, onDelete }: {
  kind: VisionBoardItem["kind"];
  active: LayerTool | null;
  t: (key: keyof TranslationCatalog["visionBoard"]) => string;
  onTool: (tool: LayerTool) => void;
  onFront: () => void;
  onBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}): LayerAction[] {
  return [
    ...TOOLS[kind].map(tool => ({ id: tool, label: t(TOOL_LABEL[tool]), Icon: TOOL_ICON[tool], onPress: () => onTool(tool), selected: active === tool })),
    { id: "front", label: t("front"), Icon: LayerArrowUpIcon, onPress: onFront },
    { id: "behind", label: t("behind"), Icon: LayerArrowDownIcon, onPress: onBack },
    { id: "duplicate", label: t("duplicate"), Icon: CopyIcon, onPress: onDuplicate },
    { id: "delete", label: t("delete"), Icon: TrashBinTrashIcon, onPress: onDelete, danger: true },
  ];
}
