import type { ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DESK_LIFT, useDeskRoom } from "./desk-scene.js";

/** The round paper button of every notebook scene (back, undo, redo). There is no app bar there. */
export function SceneButton({ label, onPress, disabled, style, children }: {
  label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const { touchTargets } = useThemeTokens();
  const room = useDeskRoom();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ width: touchTargets.min, height: touchTargets.min, borderRadius: 999, alignItems: "center", justifyContent: "center",
        backgroundColor: room.chip, boxShadow: DESK_LIFT, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }, style]}>
      {children}
    </Pressable>
  );
}
