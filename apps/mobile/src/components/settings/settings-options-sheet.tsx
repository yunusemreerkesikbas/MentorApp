import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText } from "../ui/index.js";

interface SettingsOption {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
}

export function SettingsOptionsSheet({ title, options, onClose }: {
  title: string;
  options: SettingsOption[];
  onClose: () => void;
}) {
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const t = useTranslations("common");

  return (
    <FormSheet visible title={title} closeLabel={t("close")} onClose={onClose}>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: space.xs }}>
        {options.map(({ label, selected, onPress, icon }) => (
          <Pressable key={label} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }}
            onPress={() => { haptics.selection(); onPress(); }}
            style={({ pressed }) => ({
              minHeight: touchTargets.min, borderRadius: radii.inner, flexDirection: "row", alignItems: "center",
              gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm,
              backgroundColor: pressed ? palette.surfaceAlt : selected ? palette.playSelected : palette.surface,
            })}>
            {icon}
            <AppText variant="body" style={{ flex: 1 }}>{label}</AppText>
            {selected ? <CheckCircleIcon size={18} color={palette.playSelectedInk} /> : null}
          </Pressable>
        ))}
      </View>
    </FormSheet>
  );
}
