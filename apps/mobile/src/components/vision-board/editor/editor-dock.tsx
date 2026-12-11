import { Pressable, View } from "react-native";
import { GalleryIcon } from "@solar-icons/react-native/linear/gallery";
import { LayersMinimalisticIcon } from "@solar-icons/react-native/linear/layers-minimalistic";
import { StickerSmileSquareIcon } from "@solar-icons/react-native/linear/sticker-smile-square";
import { TextSquareIcon } from "@solar-icons/react-native/linear/text-square";
import { Widget2Icon } from "@solar-icons/react-native/linear/widget-2";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export type EditorTab = "image" | "text" | "sticker" | "template" | "board";

const TABS = [
  { id: "image", label: "navImage", Icon: GalleryIcon },
  { id: "text", label: "navText", Icon: TextSquareIcon },
  { id: "sticker", label: "navSticker", Icon: StickerSmileSquareIcon },
  { id: "template", label: "navTemplate", Icon: Widget2Icon },
  { id: "board", label: "navBoard", Icon: LayersMinimalisticIcon },
] as const;

/** The editor's five tools, the web rail laid along the bottom of the phone. */
export function EditorDock({ active, onPress }: { active: EditorTab | null; onPress: (tab: EditorTab) => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <View style={{
    flexDirection: "row", gap: space.xs, marginHorizontal: space.md, padding: space.xs,
    borderRadius: radii.card + 4, backgroundColor: palette.surface,
    shadowColor: palette.main, shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  }}>
    {TABS.map(({ id, label, Icon }) => {
      const on = active === id;
      return <Pressable key={id} accessibilityRole="button" accessibilityLabel={t(label)}
        accessibilityState={{ selected: on, expanded: id === "text" ? undefined : on }} onPress={() => onPress(id)}
        style={({ pressed }) => ({
          flex: 1, minHeight: touchTargets.comfortable + 8, alignItems: "center", justifyContent: "center", gap: 2,
          borderRadius: radii.button, opacity: pressed ? 0.75 : 1,
          backgroundColor: on ? palette.playSelected : "transparent",
          borderWidth: 1.5, borderColor: on ? palette.ctaPlayBg : "transparent",
        })}>
        <Icon size={22} color={on ? palette.playSelectedInk : palette.secondary} />
        <AppText variant="micro" style={{ color: on ? palette.playSelectedInk : palette.secondary }}>{t(label)}</AppText>
      </Pressable>;
    })}
  </View>;
}
