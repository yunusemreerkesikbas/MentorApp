import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

export function MentorshipAction({
  label,
  onPress,
  disabled = false,
  busy = false,
  tone = "link",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "link" | "quiet" | "danger";
}) {
  const { palette, touchTargets, space } = useThemeTokens();
  const ink = tone === "danger" ? palette.danger : tone === "quiet" ? palette.secondary : palette.playSelectedInk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { minHeight: touchTargets.min, minWidth: touchTargets.min, paddingHorizontal: space.xs },
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={ink} /> : (
        <AppText variant="caption" style={[styles.label, { color: ink }]}>{label}</AppText>
      )}
    </Pressable>
  );
}

export function MentorshipActions({ children }: { children: React.ReactNode }) {
  const { space } = useThemeTokens();
  return <View style={[styles.row, { gap: space.sm }]}>{children}</View>;
}

const styles = StyleSheet.create({
  action: {
    alignSelf: "flex-start",
    justifyContent: "center",
    alignItems: "center",
    maxWidth: "100%",
  },
  label: { fontWeight: "800", textAlign: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  dimmed: { opacity: 0.55 },
});
