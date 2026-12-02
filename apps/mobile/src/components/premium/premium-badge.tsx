import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { AppText } from "../ui/text.js";

/** The web's PremiumBadge: the aurora pill (`#7eb6e8 → #c4b8e0 → #f3a6c8`) with dark ink. */
export function PremiumBadge({ label }: { label: string }) {
  // Several badges can share a screen; each gradient needs its own id.
  const id = `aurora${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <View style={styles.badge}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 22">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#7eb6e8" />
            <Stop offset="0.52" stopColor="#c4b8e0" />
            <Stop offset="1" stopColor="#f3a6c8" />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="22" fill={`url(#${id})`} />
      </Svg>
      <AppText style={styles.badgeText}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { height: 22, paddingHorizontal: 10, borderRadius: 11, overflow: "hidden", justifyContent: "center" },
  badgeText: { color: "#12141a", fontSize: 11, lineHeight: 14, fontWeight: "900", letterSpacing: 0.66 },
});
