import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { SlideInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { AppText } from "../../ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

const ENTER_MS = 220;

/**
 * The tool panel: rises from the bottom up to just under the board, never over it, and is not
 * modal, so the board above stays touchable. The dock or layer bar rides along as `footer`.
 */
export function EditorPanel({ title, top, onClose, footer, scroll = true, children }: {
  title: string; top: number; onClose: () => void; footer: ReactNode; children: ReactNode;
  /** False for a panel that brings its own list. */
  scroll?: boolean;
}) {
  const t = useTranslations("visionBoard");
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return <Animated.View entering={reduceMotion ? undefined : SlideInDown.duration(ENTER_MS)} style={{
    position: "absolute", left: 0, right: 0, top, bottom: 0,
    borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, backgroundColor: palette.surface,
    paddingBottom: insets.bottom + space.sm,
    shadowColor: lightThemeTokens.main, shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 8,
  }}>
    <View style={{ alignSelf: "center", width: 40, height: 5, marginTop: space.sm, borderRadius: 3, backgroundColor: palette.border }} />
    <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: space.xl, paddingRight: space.xs, minHeight: 48 }}>
      <AppText variant="sectionHeading" accessibilityRole="header" style={{ flex: 1 }}>{title}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={t("closePanel")} onPress={onClose}
        style={{ width: touchTargets.min, height: touchTargets.min, alignItems: "center", justifyContent: "center" }}>
        <CloseCircleIcon size={22} color={palette.secondary} />
      </Pressable>
    </View>
    {scroll ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md }}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView> : children}
    {footer}
  </Animated.View>;
}
