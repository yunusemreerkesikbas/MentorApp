import { Pressable, View } from "react-native";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { haptics } from "../../lib/haptics.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

export function SignupConsent({
  checked,
  label,
  linkLabel,
  linkText,
  statement,
  error,
  onToggle,
  onOpen,
}: {
  checked: boolean;
  label: string;
  linkLabel: string;
  linkText: string;
  statement: string;
  /** Shown under this row while the box is unticked. */
  error?: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { palette, space } = useThemeTokens();
  const [start, end] = statement.split("{link}");

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={label}
          accessibilityState={{ checked }}
          onPress={() => {
            haptics.selection();
            onToggle();
          }}
          // Compact row; hitSlop keeps the 44dp touch target.
          hitSlop={space.md}
          style={{ width: space["2xl"] + space.xs, paddingVertical: space.xs }}
        >
          <View
            style={{
              width: space.lg + space.xs,
              height: space.lg + space.xs,
              borderRadius: space.xs,
              borderWidth: 1,
              borderColor: checked ? palette.ctaPlayBg : palette.secondary,
              backgroundColor: checked ? palette.ctaPlayBg : palette.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {checked ? (
              <CheckIcon color={palette.ctaPlayInk} size={12} />
            ) : null}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={linkLabel}
          onPress={onOpen}
          style={{ flex: 1, paddingVertical: space.xs }}
        >
          <AppText variant="caption" tone="secondary">
            {start}
            <AppText
              variant="caption"
              style={{
                color: palette.playSelectedInk,
                textDecorationLine: "underline",
              }}
            >
              {linkText}
            </AppText>
            {end}
          </AppText>
        </Pressable>
      </View>
      {error ? (
        <AppText
          variant="caption"
          tone="danger"
          accessibilityLiveRegion="polite"
          style={{ marginLeft: space["2xl"] + space.xs }}
        >
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
