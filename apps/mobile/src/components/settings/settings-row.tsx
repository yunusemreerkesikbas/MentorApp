import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard } from "../panel/primitives.js";
import { AppText } from "../ui/index.js";

/** The web's settings `ListRow`: 44dp row, optional description under the label, chevron when it opens something. */
export function SettingsRow({ label, description, detail, icon, trailing, onPress, danger, chevron = Boolean(onPress) }: {
  label: string;
  description?: string;
  detail?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
}) {
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const row = {
    minHeight: touchTargets.min, paddingHorizontal: space.md, paddingVertical: space.xs,
    flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radii.inner,
  } as const;
  const content = (
    <>
      {icon ? <View style={{ width: 28, alignItems: "center" }} pointerEvents="none">{icon}</View> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AppText variant="body" tone={danger ? "danger" : "main"} style={{ fontSize: 16, lineHeight: 20 }}>{label}</AppText>
        {description ? <AppText variant="caption" tone="secondary" style={{ fontWeight: "500" }}>{description}</AppText> : null}
      </View>
      {detail ? <AppText variant="caption" tone="secondary" style={{ maxWidth: "54%", textAlign: "right" }}>{detail}</AppText> : null}
      {trailing}
      {chevron ? <AltArrowRightIcon size={16} color={palette.muted} /> : null}
    </>
  );
  // A trailing control keeps its own screen-reader focus when the row has no action.
  if (!onPress) return <View style={row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={description}
      accessibilityValue={detail ? { text: detail } : undefined}
      onPress={onPress} style={({ pressed }) => [row, { backgroundColor: pressed ? palette.surfaceAlt : undefined }]}>
      {content}
    </Pressable>
  );
}

/** The solid web settings card with a small uppercase section label. */
export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  const { palette, space } = useThemeTokens();
  const { locale } = useLocale();
  return (
    <PanelCard style={{ padding: space.lg, borderColor: palette.playLine }}>
      <AppText accessibilityRole="header" variant="caption" tone="secondary" style={{
        paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.sm, letterSpacing: 0.6,
      }}>
        {title.toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US")}
      </AppText>
      <View style={{ gap: 2 }}>{children}</View>
    </PanelCard>
  );
}
