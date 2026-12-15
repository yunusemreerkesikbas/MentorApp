import { Pressable, View } from "react-native";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, SnugText } from "../ui/index.js";

/** One part of a sheet that did not load: a calm sentence and a way to ask again. */
export function SheetError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTranslations("earned");
  const { palette, touchTargets } = useThemeTokens();
  return (
    <View style={{ paddingVertical: 12 }}>
      <AppText accessibilityRole="alert" variant="caption" tone="secondary" style={{ textAlign: "center" }}>{message}</AppText>
      <Pressable accessibilityRole="button" onPress={onRetry}
        style={{ alignSelf: "center", minHeight: touchTargets.comfortable, justifyContent: "center", paddingHorizontal: 16 }}>
        <SnugText style={{ fontWeight: "800", color: palette.playSelectedInk }}>{t("retry")}</SnugText>
      </Pressable>
    </View>
  );
}
