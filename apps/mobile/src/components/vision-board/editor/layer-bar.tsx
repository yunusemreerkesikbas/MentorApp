import type { ComponentType } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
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
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

/** Tools that open an option panel above the bar; `edit` opens the keyboard text row instead. */
export type LayerTool = "edit" | "font" | "color" | "frame" | "opacity";

type IconType = ComponentType<{ size?: number; color?: string }>;
type Action = { id: string; label: string; Icon: IconType; onPress: () => void; selected?: boolean; danger?: boolean };

const TOOLS: Record<VisionBoardItem["kind"], readonly LayerTool[]> = {
  text: ["edit", "font", "color", "opacity"],
  image: ["frame", "opacity"],
  sticker: ["opacity"],
};
const TOOL_ICON: Record<LayerTool, IconType> = { edit: Pen2Icon, font: TextSquareIcon, color: PaletteIcon, frame: FrameIcon, opacity: WaterdropIcon };
const TOOL_LABEL = { edit: "editTool", font: "font", color: "color", frame: "frame", opacity: "opacity" } as const;

/** Stands in for the dock while an item is selected: ✕, then the item's tools and layer moves. */
export function LayerBar({ item, active, onTool, onFront, onBack, onDuplicate, onDelete, onDeselect }: {
  item: VisionBoardItem;
  active: LayerTool | null;
  onTool: (tool: LayerTool) => void;
  onFront: () => void;
  onBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDeselect: () => void;
}) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const actions: Action[] = [
    ...TOOLS[item.kind].map(tool => ({ id: tool, label: t(TOOL_LABEL[tool]), Icon: TOOL_ICON[tool], onPress: () => onTool(tool), selected: active === tool })),
    { id: "front", label: t("front"), Icon: LayerArrowUpIcon, onPress: onFront },
    { id: "behind", label: t("behind"), Icon: LayerArrowDownIcon, onPress: onBack },
    { id: "duplicate", label: t("duplicate"), Icon: CopyIcon, onPress: onDuplicate },
    { id: "delete", label: t("delete"), Icon: TrashBinTrashIcon, onPress: onDelete, danger: true },
  ];
  return <View style={{
    flexDirection: "row", alignItems: "center", marginHorizontal: space.md, padding: space.xs,
    borderRadius: radii.card + 4, backgroundColor: palette.surface,
    shadowColor: palette.main, shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  }}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("deselect")} onPress={onDeselect}
      style={{ width: touchTargets.comfortable, minHeight: touchTargets.comfortable + 8, alignItems: "center", justifyContent: "center" }}>
      <CloseCircleIcon size={24} color={palette.secondary} />
    </Pressable>
    <View style={{ width: 1, alignSelf: "stretch", marginVertical: space.sm, backgroundColor: palette.border }} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs, paddingHorizontal: space.xs }}>
      {actions.map(({ id, label, Icon, onPress, selected, danger }) => {
        const ink = danger ? palette.danger : selected ? palette.playSelectedInk : palette.secondary;
        return <Pressable key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
          style={({ pressed }) => ({
            minWidth: 64, minHeight: touchTargets.comfortable + 8, paddingHorizontal: space.sm, gap: 2,
            alignItems: "center", justifyContent: "center", borderRadius: radii.button, opacity: pressed ? 0.75 : 1,
            backgroundColor: selected ? palette.playSelected : "transparent",
            borderWidth: 1.5, borderColor: selected ? palette.ctaPlayBg : "transparent",
          })}>
          <Icon size={22} color={ink} />
          <AppText variant="micro" numberOfLines={1} style={{ color: ink }}>{label}</AppText>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
