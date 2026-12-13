import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

/** One tappable line where Puhu says something: a peeking Puhu, the sentence, the action word. */
export function PuhuBand({ text, action, image, peek = false, onPress }: {
  text: string;
  action: string;
  image: ImageSourcePropType;
  /** Puhu looks over the band's lower edge instead of standing on it. */
  peek?: boolean;
  onPress: () => void;
}) {
  const { palette } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${text} ${action}`} onPress={onPress}
      style={({ pressed }) => [styles.band, { backgroundColor: palette.playSelected, opacity: pressed ? 0.8 : 1 }]}>
      <View style={styles.mascot}>
        <Image source={image} accessible={false} resizeMode="contain" style={peek ? styles.peek : styles.stand} />
      </View>
      <AppText style={styles.text}>{text}</AppText>
      <View style={styles.action}>
        <AppText style={[styles.word, { color: palette.playSelectedInk }]}>{action}</AppText>
        <AltArrowRightIcon size={18} color={palette.playSelectedInk} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  band: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, paddingRight: 12 },
  mascot: { width: 46, alignSelf: "stretch", minHeight: 52, overflow: "hidden", alignItems: "center" },
  peek: { position: "absolute", top: 5, width: 50, height: 58 },
  stand: { position: "absolute", top: 4, width: 42, height: 44 },
  text: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: "800", paddingVertical: 8 },
  action: { flexDirection: "row", alignItems: "center", gap: 2 },
  word: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
});
