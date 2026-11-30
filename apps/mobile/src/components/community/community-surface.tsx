import { Image, Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { art } from "../../lib/art.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

export function CommunityPuhuNote({ text }: { text: string }) {
  const { palette, radii, space } = useThemeTokens();
  return (
    <View style={[styles.row, { gap: space.md }]}>
      <Image source={art.puhuEncouraging} style={styles.mascot} resizeMode="contain" accessible={false} />
      <View style={{ flex: 1, minWidth: 0, backgroundColor: palette.playSelected, borderRadius: radii.button, padding: space.md }}>
        <AppText>{text}</AppText>
      </View>
    </View>
  );
}

export function CommunityTextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette, space, touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.link, { gap: space.xs, minHeight: touchTargets.min, opacity: pressed ? 0.7 : 1 }]}>
      <AppText style={{ color: palette.playSelectedInk, fontWeight: "800", flexShrink: 1 }}>{label}</AppText>
      <AltArrowRightIcon size={16} color={palette.playSelectedInk} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  mascot: { width: 68, height: 68 },
  link: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", flexShrink: 1 },
});
