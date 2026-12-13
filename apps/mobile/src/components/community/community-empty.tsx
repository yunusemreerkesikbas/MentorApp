import { Image, StyleSheet, View } from "react-native";
import { art } from "../../lib/art.js";
import { AppText, Button } from "../ui/index.js";

/** An empty list. Puhu cheers on a fresh one; a filtered one stays calm and offers the way out. */
export function CommunityEmpty({ text, puhu = true, action, onAction }: {
  text: string;
  puhu?: boolean;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      {puhu ? <Image source={art.puhuEncouraging} accessible={false} resizeMode="contain" style={styles.puhu} /> : null}
      <AppText tone="secondary" style={styles.text}>{text}</AppText>
      {action && onAction ? <Button label={action} variant={puhu ? "primary" : "secondary"} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 14, paddingHorizontal: 32, paddingVertical: 40 },
  puhu: { width: 96, height: 96 },
  text: { fontSize: 15.5, lineHeight: 22, fontWeight: "700", textAlign: "center" },
});
