import { Pressable, View } from "react-native";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { haptics } from "../../lib/haptics.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

export function SignupConsent({ checked, label, linkLabel, linkText, statement, onToggle, onOpen }: {
  checked: boolean;
  label: string;
  linkLabel: string;
  linkText: string;
  statement: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { palette, space, touchTargets } = useThemeTokens();
  const [start, end] = statement.split("{link}");

  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => { haptics.selection(); onToggle(); }}
        style={{ width: touchTargets.min, height: touchTargets.min, justifyContent: "center" }}
      >
        <View style={{
          width: space.xl, height: space.xl, borderRadius: space.xs, borderWidth: 1,
          borderColor: checked ? palette.ctaPlayBg : palette.secondary,
          backgroundColor: checked ? palette.ctaPlayBg : palette.surface,
          alignItems: "center", justifyContent: "center",
        }}>
          {checked ? <CheckIcon color={palette.ctaPlayInk} size={14} /> : null}
        </View>
      </Pressable>
      <Pressable accessibilityRole="link" accessibilityLabel={linkLabel} onPress={onOpen}
        style={{ flex: 1, minHeight: touchTargets.min, justifyContent: "center" }}>
        <AppText>
          {start}
          <AppText style={{ color: palette.playSelectedInk, textDecorationLine: "underline" }}>{linkText}</AppText>
          {end}
        </AppText>
      </Pressable>
    </View>
  );
}
