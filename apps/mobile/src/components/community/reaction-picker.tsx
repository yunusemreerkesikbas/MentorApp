import { Pressable, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { FORUM_REACTION_EMOJIS } from "@mentor/types";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

const ENTER = FadeIn.duration(150);
const EXIT = FadeOut.duration(120);

/** The five reactions the server knows, in one pill. */
export function ReactionPicker({ mine, onPick }: { mine: string[]; onPick: (emoji: string) => void }) {
  const { palette, radii } = useThemeTokens();
  return (
    <Animated.View entering={ENTER} exiting={EXIT}
      style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radii.pill }]}>
      {FORUM_REACTION_EMOJIS.map((emoji) => {
        const selected = mine.includes(emoji);
        return (
          <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={emoji} accessibilityState={{ selected }}
            onPress={() => onPick(emoji)}
            style={[styles.emoji, { borderRadius: radii.pill, backgroundColor: selected ? palette.playSelected : "transparent" }]}>
            <AppText style={styles.glyph}>{emoji}</AppText>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignSelf: "flex-start", borderWidth: 1, padding: 2 },
  emoji: { width: 48, height: 44, alignItems: "center", justifyContent: "center" },
  glyph: { fontSize: 20, lineHeight: 26 },
});
