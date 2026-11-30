import type { ReactNode } from "react";
import { Image } from "expo-image";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/text.js";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles these literal asset paths. */
const idleArt = require("../../../../web/public/visuals/waitlist/w1.webp");
const joinedArt = require("../../../../web/public/visuals/waitlist/w2.webp");

export function WaitlistSheet({ title, badge, description, joined, closeLabel, closeDisabled, onClose, children }: {
  title: string;
  badge: string;
  description: string;
  joined: boolean;
  closeLabel: string;
  closeDisabled: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { palette, radii, space, touchTargets } = useThemeTokens();

  return (
    <View style={{ flex: 1, justifyContent: "flex-end", paddingTop: insets.top + space.sm }}>
      <Pressable accessible={false} importantForAccessibility="no" disabled={closeDisabled} onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]} />
      <ScrollView
        accessibilityViewIsModal
        keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0, backgroundColor: palette.surface, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet }}
        contentContainerStyle={{ gap: space.lg, paddingHorizontal: space.lg, paddingBottom: insets.bottom + space["2xl"] }}
      >
        <View aria-hidden style={{ height: space.lg, justifyContent: "center", marginBottom: -space.sm }}>
          <View style={{ alignSelf: "center", width: 36, height: space.xs, borderRadius: radii.pill, backgroundColor: palette.secondary, opacity: 0.4 }} />
        </View>
        <View>
          <Image accessible={false} source={joined ? joinedArt : idleArt}
            style={{ height: 168, borderRadius: radii.button }} contentFit="cover"
            contentPosition={{ top: joined ? "40%" : "30%" }} />
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel}
            accessibilityState={{ disabled: closeDisabled }} disabled={closeDisabled} onPress={onClose}
            style={{
              position: "absolute", right: space.sm, top: space.sm,
              width: touchTargets.min, height: touchTargets.min, borderRadius: radii.pill,
              backgroundColor: palette.surface, alignItems: "center", justifyContent: "center",
              opacity: closeDisabled ? 0.55 : 1,
            }}>
            <CloseIcon color={palette.main} size={22} />
          </Pressable>
        </View>
        <View style={{ gap: space.sm }}>
          <AppText variant="caption" tone={joined ? "success" : "warning"}
            style={{
              alignSelf: "flex-start", paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radii.pill,
              backgroundColor: joined ? palette.successBg : palette.warningBg, overflow: "hidden",
            }}>
            {badge}
          </AppText>
          <AppText variant="title" accessibilityRole="header">{title}</AppText>
          <AppText tone="secondary" accessibilityLiveRegion="polite">{description}</AppText>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}
