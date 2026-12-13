import type { ComponentType, ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { TextAlignCenterIcon } from "@solar-icons/react-native/linear/text-align-center";
import { TextAlignLeftIcon } from "@solar-icons/react-native/linear/text-align-left";
import { TextAlignRightIcon } from "@solar-icons/react-native/linear/text-align-right";
import { TextBoldIcon } from "@solar-icons/react-native/linear/text-bold";
import { TextItalicIcon } from "@solar-icons/react-native/linear/text-italic";
import { COLOR_NAMES, TEXT_COLORS } from "@mentor/core/board-palettes";
import {
  VISION_IMAGE_FRAMES, VISION_TEXT_FONTS, type VisionBoardImageItem, type VisionBoardItem, type VisionBoardTextItem,
} from "@mentor/types";
import { AppText } from "../../ui/index.js";
import type { TranslationCatalog } from "../../../i18n/tr.ts";
import { useAuth } from "../../../providers/auth-provider.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { BoardItemArt, boardFont } from "../board-item.js";

type Key = keyof TranslationCatalog["visionBoard"];
type Patch = (patch: Partial<VisionBoardItem>) => void;
type IconType = ComponentType<{ size?: number; color?: string }>;

/** A choice with the 2 dp play-blue ring when it is the item's current value. */
export function Option({ label, selected, onPress, style, children }: {
  label: string; selected: boolean; onPress: () => void; style?: object; children: ReactNode;
}) {
  const { palette, radii } = useThemeTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [{
      minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radii.inner, borderWidth: 2,
      borderColor: selected ? palette.ctaPlayBg : palette.border,
      backgroundColor: selected ? palette.playSelected : palette.surface, opacity: pressed ? 0.75 : 1,
    }, style]}>
    {children}
  </Pressable>;
}

function IconOption({ label, Icon, selected, onPress }: { label: string; Icon: IconType; selected: boolean; onPress: () => void }) {
  const { palette } = useThemeTokens();
  return <Option label={label} selected={selected} onPress={onPress} style={{ width: 48 }}>
    <Icon size={22} color={selected ? palette.playSelectedInk : palette.main} />
  </Option>;
}

/** Each font name drawn in its own face, then bold, italic and alignment. */
export function FontPanel({ item, onPatch }: { item: VisionBoardTextItem; onPatch: Patch }) {
  const t = useTranslations("visionBoard");
  const { palette, space } = useThemeTokens();
  return <>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
      {VISION_TEXT_FONTS.map(font => <Option key={font} label={t(`font_${font}`)} selected={item.font === font}
        onPress={() => onPatch({ font })} style={{ width: "48%", flexGrow: 1 }}>
        {/* Plain Text: AppText always sets Nunito, and each name has to show its own face. */}
        <Text style={[{ fontSize: 18, color: palette.main }, boardFont({ font, bold: false, italic: false })]}>{t(`font_${font}`)}</Text>
      </Option>)}
    </View>
    <AppText variant="caption" tone="secondary" accessibilityRole="header">{t("textFormat")}</AppText>
    <View style={{ flexDirection: "row", gap: space.sm }}>
      <IconOption label={t("bold")} Icon={TextBoldIcon} selected={item.bold} onPress={() => onPatch({ bold: !item.bold })} />
      <IconOption label={t("italic")} Icon={TextItalicIcon} selected={item.italic} onPress={() => onPatch({ italic: !item.italic })} />
      <View style={{ width: space.md }} />
      <IconOption label={t("align_left")} Icon={TextAlignLeftIcon} selected={item.align === "left"} onPress={() => onPatch({ align: "left" })} />
      <IconOption label={t("align_center")} Icon={TextAlignCenterIcon} selected={item.align === "center"} onPress={() => onPatch({ align: "center" })} />
      <IconOption label={t("align_right")} Icon={TextAlignRightIcon} selected={item.align === "right"} onPress={() => onPatch({ align: "right" })} />
    </View>
  </>;
}

/** Named colour dots; the current one wears the ring. */
export function Swatches({ colors, value, onPick }: { colors: readonly string[]; value: string | undefined; onPick: (color: string) => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
    {colors.map(color => {
      const selected = value === color;
      return <Pressable key={color} accessibilityRole="button" accessibilityState={{ selected }}
        accessibilityLabel={t(`color_name_${COLOR_NAMES[color]}` as Key)} onPress={() => onPick(color)}
        style={{ width: touchTargets.comfortable, height: touchTargets.comfortable, padding: 3, borderRadius: radii.pill,
          borderWidth: 2, borderColor: selected ? palette.ctaPlayBg : "transparent" }}>
        <View style={{ flex: 1, borderRadius: radii.pill, backgroundColor: color, borderWidth: 1, borderColor: palette.border }} />
      </Pressable>;
    })}
  </View>;
}

export function ColorPanel({ item, onPatch }: { item: VisionBoardTextItem; onPatch: Patch }) {
  return <Swatches colors={TEXT_COLORS} value={item.color} onPick={color => onPatch({ color })} />;
}

/** The photo itself in each frame, so the choice is a picture, not a word. */
export function FramePanel({ item, onPatch }: { item: VisionBoardImageItem; onPatch: Patch }) {
  const t = useTranslations("visionBoard");
  const { space } = useThemeTokens();
  const { mediaImageSource } = useAuth();
  const source = mediaImageSource(item.url);
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
    {VISION_IMAGE_FRAMES.map(frame => <Option key={frame} label={t(`image_frame_${frame}`)} selected={(item.frame ?? "none") === frame}
      onPress={() => onPatch({ frame })} style={{ width: "30%", flexGrow: 1, paddingVertical: space.sm, gap: space.xs }}>
      <View style={{ width: 52, height: 52 }}>
        <BoardItemArt item={{ ...item, frame }} scale={0.12} source={source} />
      </View>
      <AppText variant="micro" tone="secondary" numberOfLines={1}>{t(`image_frame_${frame}`)}</AppText>
    </Option>)}
  </View>;
}

export function OpacityPanel({ item, onPatch }: { item: VisionBoardItem; onPatch: Patch }) {
  const { space } = useThemeTokens();
  return <View style={{ flexDirection: "row", gap: space.sm }}>
    {[0.25, 0.5, 0.75, 1].map(opacity => <Option key={opacity} label={`${opacity * 100}%`} selected={item.opacity === opacity}
      onPress={() => onPatch({ opacity })} style={{ flex: 1 }}>
      <AppText variant="cardTitle">{opacity * 100}%</AppText>
    </Option>)}
  </View>;
}
