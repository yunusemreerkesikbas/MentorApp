import type { ComponentType } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export type LayerAction = {
  id: string; label: string; Icon: ComponentType<{ size?: number; color?: string }>; onPress: () => void;
  selected?: boolean; danger?: boolean;
};

/** Stands in for the dock while an item is selected: ✕, then what can be done with the item. */
export function LayerBar({ actions, onDeselect }: { actions: readonly LayerAction[]; onDeselect: () => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <View style={{
    flexDirection: "row", alignItems: "center", marginHorizontal: space.md, padding: space.xs,
    borderRadius: radii.card + 4, backgroundColor: palette.surface,
    shadowColor: lightThemeTokens.main, shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  }}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("deselect")} onPress={onDeselect}
      style={{ width: touchTargets.comfortable, minHeight: touchTargets.comfortable + 8, alignItems: "center", justifyContent: "center" }}>
      <CloseCircleIcon size={24} color={palette.secondary} />
    </Pressable>
    <View style={{ width: 1, alignSelf: "stretch", marginVertical: space.sm, backgroundColor: palette.border }} />
    {/* The buttons share the bar, close enough that a small phone still shows the last one, "Sil". */}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: 2, paddingHorizontal: space.xs }}>
      {actions.map(({ id, label, Icon, onPress, selected, danger }) => {
        const ink = danger ? palette.danger : selected ? palette.playSelectedInk : palette.secondary;
        return <Pressable key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
          style={({ pressed }) => ({
            flexGrow: 1, minWidth: touchTargets.min, maxWidth: 80, minHeight: touchTargets.comfortable + 8, paddingHorizontal: 2, gap: 2,
            alignItems: "center", justifyContent: "center", borderRadius: radii.button, opacity: pressed ? 0.75 : 1,
            backgroundColor: selected ? palette.playSelected : "transparent",
            borderWidth: 1.5, borderColor: selected ? palette.ctaPlayBg : "transparent",
          })}>
          <Icon size={22} color={ink} />
          <AppText variant="micro" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: ink }}>{label}</AppText>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
