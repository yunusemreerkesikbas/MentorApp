import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";

/** The bar of a community sub page: back, title, and ⋯ when the page has a menu. */
export function DetailBar({ title, onMenu }: { title: string; onMenu?: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace("/(app)/(tabs)/community");
  }

  return (
    <View style={[styles.bar, { paddingTop: insets.top, backgroundColor: palette.bg, borderBottomColor: palette.border }]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("back_cta")} onPress={back} style={styles.icon}>
          <AltArrowLeftIcon size={24} color={palette.main} strokeWidth={1.75} />
        </Pressable>
        <AppText accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</AppText>
        {onMenu ? (
          <Pressable accessibilityRole="button" accessibilityLabel={copy("menu_label")} onPress={onMenu} style={styles.icon}>
            <MenuDotsIcon size={22} color={palette.main} />
          </Pressable>
        ) : <View style={styles.end} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 4 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: "800" },
  end: { width: 12 },
});
