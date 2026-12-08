import type { ReactNode } from "react";
import { Image } from "expo-image";
import { View } from "react-native";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DraggableSheet } from "../ui/draggable-sheet.js";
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
  const { palette, radii, space } = useThemeTokens();

  return (
    <DraggableSheet
      visible
      onClose={onClose}
      closeLabel={closeLabel}
      closeDisabled={closeDisabled}
      avoidKeyboard
      scrollable
      bodyContentStyle={{ gap: space.lg, paddingHorizontal: space.lg, paddingBottom: space.md }}
    >
      <Image
        accessible={false}
        source={joined ? joinedArt : idleArt}
        style={{ height: 168, borderRadius: radii.button }}
        contentFit="cover"
        contentPosition={{ top: joined ? "40%" : "30%" }}
      />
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
    </DraggableSheet>
  );
}
