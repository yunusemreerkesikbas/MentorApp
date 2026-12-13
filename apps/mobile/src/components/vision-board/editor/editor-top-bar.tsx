import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { CheckCircleIcon } from "@solar-icons/react-native/linear/check-circle";
import { ShareIcon } from "@solar-icons/react-native/linear/share";
import { UndoLeftIcon } from "@solar-icons/react-native/linear/undo-left";
import { UndoRightIcon } from "@solar-icons/react-native/linear/undo-right";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export type SaveStatus = "saving" | "saved" | "error";

function RoundButton({ label, onPress, disabled, raised, children }: {
  label: string; onPress: () => void; disabled?: boolean; raised?: boolean; children: ReactNode;
}) {
  const { palette, touchTargets } = useThemeTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} hitSlop={4}
    style={({ pressed }) => ({
      width: touchTargets.min, height: touchTargets.min, borderRadius: touchTargets.min / 2,
      alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
      backgroundColor: raised ? palette.surface : "transparent",
      ...(raised ? { shadowColor: lightThemeTokens.main, shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 } : {}),
    })}>
    {children}
  </Pressable>;
}

/** Back · undo · redo · save state · share. Autosave runs on its own, so there is no save button. */
export function EditorTopBar({ onBack, onUndo, onRedo, canUndo, canRedo, status, onRetry, onShare }: {
  onBack: () => void; onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
  status: SaveStatus; onRetry: () => void; onShare?: () => void;
}) {
  const t = useTranslations("visionBoard");
  const { palette, space, radii } = useThemeTokens();
  const pill = { flexDirection: "row", alignItems: "center", gap: space.xs + 2, minHeight: 32,
    paddingHorizontal: space.md, borderRadius: radii.pill, backgroundColor: palette.surface } as const;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, height: 56, paddingHorizontal: space.md }}>
    <RoundButton label={t("back")} onPress={onBack} raised><AltArrowLeftIcon size={20} color={palette.main} /></RoundButton>
    <RoundButton label={t("undo")} onPress={onUndo} disabled={!canUndo}><UndoLeftIcon size={20} color={palette.main} /></RoundButton>
    <RoundButton label={t("redo")} onPress={onRedo} disabled={!canRedo}><UndoRightIcon size={20} color={palette.main} /></RoundButton>
    <View style={{ flex: 1 }} />
    {status === "error"
      ? <Pressable accessibilityRole="button" accessibilityLabel={t("retry")} onPress={onRetry} hitSlop={6} style={pill}>
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">{t("retry")}</AppText>
      </Pressable>
      : <View style={pill} accessibilityLiveRegion="polite">
        {status === "saving"
          ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: palette.ctaPlayBg }} />
          : <CheckCircleIcon size={16} color={palette.success} />}
        <AppText variant="caption" tone="secondary">{t(status === "saving" ? "saving" : "saved")}</AppText>
      </View>}
    {onShare && <RoundButton label={t("share")} onPress={onShare} raised>
      <ShareIcon size={20} color={palette.playSelectedInk} />
    </RoundButton>}
  </View>;
}
