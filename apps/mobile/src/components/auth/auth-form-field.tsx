import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { EyeIcon } from "@solar-icons/react-native/linear/eye";
import { EyeClosedIcon } from "@solar-icons/react-native/linear/eye-closed";
import { radius, shadow } from "@mentor/ui/tokens";
import { authFormEn } from "../../i18n/auth-en.js";
import { authFormTr } from "../../i18n/auth-tr.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

export function AuthFormField({ label, errorMessage, revealPassword = false, secureTextEntry,
  onFocus, onBlur, ...inputProps }: Omit<TextInputProps, "style" | "accessibilityLabel"> & {
  label: string;
  errorMessage?: string | null;
  revealPassword?: boolean;
}) {
  const { locale } = useLocale();
  const copy = locale === "en" ? authFormEn : authFormTr;
  const { mode, palette, space, touchTargets } = useThemeTokens();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const Eye = revealed ? EyeClosedIcon : EyeIcon;

  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption" tone="secondary">{label}</AppText>
      <View style={{
        minHeight: touchTargets.comfortable + 2,
        borderRadius: Number.parseInt(radius, 10),
        borderWidth: 1,
        borderColor: errorMessage ? palette.danger : focused ? palette.playSelectedInk : mode === "dark" ? palette.border : palette.surface,
        backgroundColor: palette.surface,
        boxShadow: shadow,
        flexDirection: "row",
        alignItems: "center",
      }}>
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          secureTextEntry={secureTextEntry && !revealed}
          placeholderTextColor={palette.muted}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={{
            flex: 1, paddingHorizontal: space.md, paddingVertical: space.md,
            color: palette.main, fontSize: space.lg, fontFamily: fontFamilyFor("500"),
          }}
        />
        {revealPassword ? (
          <Pressable
            accessibilityRole="togglebutton"
            accessibilityLabel={revealed ? copy.hidePassword : copy.showPassword}
            accessibilityState={{ checked: revealed }}
            onPress={() => setRevealed((current) => !current)}
            style={{
              width: touchTargets.min, minHeight: touchTargets.min,
              alignItems: "center", justifyContent: "center",
            }}
          >
            <Eye size={20} color={palette.secondary} />
          </Pressable>
        ) : null}
      </View>
      {errorMessage ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">{errorMessage}</AppText>
      ) : null}
    </View>
  );
}
