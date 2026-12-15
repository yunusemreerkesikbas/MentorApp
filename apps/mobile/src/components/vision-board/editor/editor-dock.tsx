import { DragSource, type DragSourceHandlers } from "./drag-source.js";
import type { ComponentType } from "react";
import { Pressable, View } from "react-native";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { AppText } from "../../ui/index.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export type DockTab<T extends string> = {
  id: T; label: string; Icon: ComponentType<{ size?: number; color?: string }>;
  /** False when the tool acts at once instead of opening a panel. */
  expands?: boolean; drag?: DragSourceHandlers;
};

/** An editor's tools, the web rail laid along the bottom of the phone (the collage, a notebook's page). */
export function EditorDock<T extends string>({ tabs, active, onPress }: {
  tabs: readonly DockTab<T>[]; active: T | null; onPress: (tab: T) => void;
}) {
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <View style={{
    flexDirection: "row", gap: space.xs, marginHorizontal: space.md, padding: space.xs,
    borderRadius: radii.card + 4, backgroundColor: palette.surface,
    shadowColor: lightThemeTokens.main, shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  }}>
    {tabs.map(({ id, label, Icon, drag, expands = true }) => {
      const on = active === id;
      const button = <Pressable key={id} accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ selected: on, expanded: expands ? on : undefined }} onPress={() => onPress(id)}
        style={({ pressed }) => ({
          flex: 1, minHeight: touchTargets.comfortable + 8, alignItems: "center", justifyContent: "center", gap: 2,
          borderRadius: radii.button, opacity: pressed ? 0.75 : 1,
          backgroundColor: on ? palette.playSelected : "transparent",
          borderWidth: 1.5, borderColor: on ? palette.ctaPlayBg : "transparent",
        })}>
        <Icon size={22} color={on ? palette.playSelectedInk : palette.secondary} />
        {/* As in a tab bar: the label grows only as far as its sixth of the screen allows; the button is read out by name. */}
        <AppText variant="micro" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: on ? palette.playSelectedInk : palette.secondary }}>{label}</AppText>
      </Pressable>;
      return drag ? <DragSource key={id} drag={drag}>{button}</DragSource> : button;
    })}
  </View>;
}
