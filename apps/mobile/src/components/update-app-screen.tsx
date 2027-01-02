import { Image, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { art } from "../lib/art.js";
import { useTranslations } from "../providers/i18n-provider.js";
import { useThemeTokens } from "../providers/theme-provider.js";
import { AppText, Button } from "./ui/index.js";

// The https pages open the store app itself on both platforms.
const STORE_URL = Platform.select({
  ios: "https://apps.apple.com/app/id6840171057",
  default: "https://play.google.com/store/apps/details?id=com.puhukoc.app",
});

/** An old build's way to the store (`lib/app-update.ts`). Without `onDismiss` there is no way around it. */
export function UpdateAppScreen({ onDismiss }: { onDismiss?: () => void }) {
  const insets = useSafeAreaInsets();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("update");

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.bg,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + space.lg,
        paddingHorizontal: space.lg,
      }}
    >
      <ScrollView contentContainerStyle={[styles.message, { gap: space.sm, paddingVertical: space.lg }]}>
        <Image source={art.puhuEncouraging} accessible={false} resizeMode="contain" style={styles.puhu} />
        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {t("title")}
        </AppText>
        <AppText variant="body" tone="secondary" style={styles.center}>
          {t(onDismiss ? "signed_in_body" : "signed_out_body")}
        </AppText>
      </ScrollView>
      <View style={{ gap: space.sm }}>
        <Button label={t("cta")} onPress={() => void Linking.openURL(STORE_URL)} />
        {onDismiss ? <Button label={t("later")} variant="secondary" onPress={onDismiss} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { flexGrow: 1, justifyContent: "center", alignItems: "center" },
  puhu: { width: 160, height: 160 },
  center: { textAlign: "center" },
});
