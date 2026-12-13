import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { haptics } from "../../lib/haptics.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

/** A choice in the community: outlined, filled black once chosen or when it is the main one. 36dp to see, 44dp to touch. */
export function Pill({ label, icon, selected = false, strong = false, role = "button", onPress, disabled = false }: {
  label: string;
  icon?: (color: string) => ReactNode;
  selected?: boolean;
  strong?: boolean;
  role?: "button" | "radio";
  onPress: () => void;
  disabled?: boolean;
}) {
  const { palette } = useThemeTokens();
  const filled = selected || strong;
  const ink = filled ? palette.bg : palette.main;
  return (
    <Pressable accessibilityRole={role} accessibilityState={role === "radio" ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled} onPress={() => { haptics.selection(); onPress(); }} style={({ pressed }) => [styles.touch, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}>
      <View style={[styles.pill, {
        backgroundColor: filled ? palette.main : palette.bg, borderColor: filled ? palette.main : palette.border,
      }]}>
        {icon?.(filled ? palette.bg : palette.secondary)}
        <AppText numberOfLines={1} style={[styles.label, { color: ink }]}>{label}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: 44, justifyContent: "center" },
  pill: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, borderWidth: 1, borderRadius: 999 },
  label: { fontSize: 13.5, lineHeight: 18, fontWeight: "700" },
});
