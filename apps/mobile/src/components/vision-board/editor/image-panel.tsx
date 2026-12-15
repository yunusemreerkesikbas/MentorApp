import { DragSource, type DragSourceHandlers } from "./drag-source.js";
import type { ComponentType } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CameraAddIcon } from "@solar-icons/react-native/linear/camera-add";
import { GalleryAddIcon } from "@solar-icons/react-native/linear/gallery-add";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

type IconType = ComponentType<{ size?: number; color?: string }>;

function SourceButton({ label, Icon, disabled, onPress, drag }: { drag?: DragSourceHandlers; label: string; Icon: IconType; disabled: boolean; onPress: () => void }) {
  const { palette, radii, space } = useThemeTokens();
  const button = <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({
      flex: 1, minHeight: 112, alignItems: "center", justifyContent: "center", gap: space.sm,
      borderRadius: radii.card, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.bg,
      opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
    })}>
    <Icon size={30} color={palette.playSelectedInk} />
    <AppText variant="cardTitle">{label}</AppText>
  </Pressable>;
  return !disabled && drag ? <DragSource drag={drag}>{button}</DragSource> : button;
}

/** Two big ways in: the gallery or the camera. */
export function ImagePanel({ busy, issue, onPick, drag }: { drag?: (source: "gallery" | "camera") => DragSourceHandlers; busy: boolean; issue: string; onPick: (source: "gallery" | "camera") => void }) {
  const t = useTranslations("visionBoard");
  const { palette, space } = useThemeTokens();
  return <>
    <View style={{ flexDirection: "row", gap: space.md }}>
      <SourceButton drag={drag?.("gallery")} label={t("gallery")} Icon={GalleryAddIcon} disabled={busy} onPress={() => onPick("gallery")} />
      <SourceButton drag={drag?.("camera")} label={t("camera")} Icon={CameraAddIcon} disabled={busy} onPress={() => onPick("camera")} />
    </View>
    {busy && <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={palette.ctaPlayBg} />
      <AppText tone="secondary">{t("loading")}</AppText>
    </View>}
    {issue ? <AppText tone="danger" accessibilityLiveRegion="polite">{issue}</AppText> : null}
  </>;
}
