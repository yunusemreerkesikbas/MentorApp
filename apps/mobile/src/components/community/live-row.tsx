import { Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";

/** One quiet line between posts: how many people study right now, and the way to a table. */
export function LiveRow({ count, onPress }: { count: number; onPress: () => void }) {
  const { palette } = useThemeTokens();
  const copy = useCommunityCopy();
  const text = copy("live_now", { count });
  const action = copy("live_sit");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${text}. ${action}`} onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border, backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
      <View style={styles.lead}><View style={[styles.dot, { backgroundColor: palette.success }]} /></View>
      <AppText tabularNums style={styles.text}>{text}</AppText>
      <AppText style={[styles.word, { color: palette.playSelectedInk }]}>{action}</AppText>
      <AltArrowRightIcon size={18} color={palette.playSelectedInk} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 16, paddingRight: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  lead: { width: 40, alignItems: "center", marginRight: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  word: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
});
