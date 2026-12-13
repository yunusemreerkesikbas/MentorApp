import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { AppText, Button } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { boardAssets } from "../board-assets.js";

/** Shown while the board holds only the goal lines: Puhu cheers, one button opens the photos. */
export function WelcomeCard({ onAddPhoto }: { onAddPhoto: () => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space } = useThemeTokens();
  return <View style={{ gap: space.md, padding: space.lg, borderRadius: radii.card, backgroundColor: palette.surface,
    shadowColor: lightThemeTokens.main, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <Image source={boardAssets["/mascot/puhu/puhu-happy.png"]} style={{ width: 64, height: 64 }} contentFit="contain"
        accessibilityIgnoresInvertColors accessible={false} />
      <View style={{ flex: 1, gap: space.xs }}>
        <AppText variant="sectionHeading" accessibilityRole="header">{t("welcomeTitle")}</AppText>
        <AppText tone="secondary">{t("welcomeBody")}</AppText>
      </View>
    </View>
    <Button label={t("welcomeCta")} onPress={onAddPhoto} />
  </View>;
}

/** Under a draft board: it is not on the home screen yet, one tap puts it there. */
export function DraftLedge({ onPublish, disabled }: { onPublish: () => void; disabled: boolean }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "center", gap: space.sm,
    paddingLeft: space.lg, paddingRight: space.xs, minHeight: touchTargets.min + 8, borderRadius: radii.pill,
    backgroundColor: palette.surface }}>
    <AppText variant="caption" tone="secondary">{t("draftLedge")}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={t("publishBoard")} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPublish}
      style={({ pressed }) => ({ minHeight: touchTargets.min, justifyContent: "center", paddingHorizontal: space.lg,
        borderRadius: radii.pill, backgroundColor: palette.playSelected, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}>
      <AppText variant="caption" style={{ color: palette.playSelectedInk }}>{t("publishBoard")}</AppText>
    </Pressable>
  </View>;
}
