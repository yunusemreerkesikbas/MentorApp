import { Pressable, StyleSheet } from "react-native";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { haptics } from "../../lib/haptics.js";
import { cardShadow } from "../../lib/layout.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useCommunityCopy } from "./community-copy.js";

/** The one way to start a post: a ledge square over the list's bottom right corner. */
export function WriteButton({ bottom, onPress }: { bottom: number; onPress: () => void }) {
  const { palette } = useThemeTokens();
  const copy = useCommunityCopy();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={copy("write")} onPressIn={() => haptics.lightImpact()} onPress={onPress}
      style={({ pressed }) => [styles.button, cardShadow, {
        bottom, backgroundColor: palette.ctaPlayBg, borderColor: palette.ctaPlayEdge,
        borderBottomWidth: pressed ? 1 : 3, transform: [{ translateY: pressed ? 2 : 0 }],
      }]}>
      <Pen2Icon size={25} color={palette.ctaPlayInk} strokeWidth={2} />
    </Pressable>
  );
}

/** Bottom padding a list needs so its last row clears the button. */
export const WRITE_BUTTON_SPACE = 72;

const styles = StyleSheet.create({
  button: { position: "absolute", right: 16, width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
