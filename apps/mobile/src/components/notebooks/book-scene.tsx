import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { notebookArt } from "../../lib/notebook-art.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DESK_LIFT, SnugText, useDeskRoom } from "./desk-scene.js";
import { SceneButton } from "./scene-button.js";

/**
 * Where a notebook taken off the desk is held: the same room out of focus. `room` still shows the window
 * (a closed book), `wood` only the desk (an open one). It stays while the pages inside it change.
 */
export function BookRoom({ backdrop, children }: { backdrop: "room" | "wood"; children: ReactNode }) {
  const { mode } = useThemeTokens();
  const room = useDeskRoom();
  const still = useReducedMotion();
  return (
    <View style={{ flex: 1, backgroundColor: room.wood, overflow: "hidden" }}>
      <Image source={notebookArt[backdrop === "room" ? "room" : "blur"][mode === "dark" ? "night" : "day"]} contentFit="cover"
        transition={still ? 0 : 280} style={StyleSheet.absoluteFill} />
      <StatusBar style={mode === "dark" || backdrop === "wood" ? "light" : "dark"} />
      {children}
    </View>
  );
}

/**
 * What stands around the book: a round back button and the notebook's name on top, its tools below.
 * `actions` are two round buttons at most; the name keeps its place whether they are there or not.
 */
export function BookFrame({ title, note, onNote, actions, wide = false, onBack, children, footer, floor }: {
  title: string; onBack: () => void; children: ReactNode; footer: ReactNode;
  /** The line under the name, which is a button when there is something to do about it. */
  note?: ReactNode; onNote?: () => void;
  actions?: ReactNode; wide?: boolean;
  /** Space under the footer; a footer that brings its own passes 0. */
  floor?: number;
}) {
  const t = useTranslations("notebooks");
  const { space, touchTargets } = useThemeTokens();
  const room = useDeskRoom();
  const insets = useSafeAreaInsets();
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingTop: insets.top + space.sm, paddingHorizontal: space.md }}>
        <SceneButton label={t("back")} onPress={onBack}><AltArrowLeftIcon size={22} color={room.chipInk} /></SceneButton>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Pressable accessible={Boolean(onNote)} accessibilityRole={onNote ? "button" : undefined} disabled={!onNote} onPress={onNote}
            style={{ maxWidth: "100%", minHeight: touchTargets.min, justifyContent: "center", alignItems: "center", paddingHorizontal: space.md,
              paddingVertical: note ? 2 : space.xs, borderRadius: 999, backgroundColor: room.chip, boxShadow: DESK_LIFT }}>
            <SnugText accessibilityRole="header" numberOfLines={1} style={{ fontSize: 15, fontWeight: "800", color: room.chipInk }}>{title}</SnugText>
            {note}
          </Pressable>
        </View>
        {/* Without buttons the same width stays empty, so the name never jumps. */}
        <View style={{ width: wide ? touchTargets.min * 2 + space.sm : touchTargets.min, flexDirection: "row", gap: space.sm }}>{actions}</View>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      <View style={{ paddingTop: space.sm, paddingBottom: floor ?? Math.max(insets.bottom + space.sm, 40) }}>{footer}</View>
    </>
  );
}

/** The room a book or a page really gets between the bars, on this phone and at this text size: measured, not guessed. */
export function BookSlot({ children }: { children: (space: { width: number; height: number }) => ReactNode }) {
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null);
  return (
    <View style={{ flex: 1 }} onLayout={({ nativeEvent: { layout } }) =>
      setSpace(old => old?.width === layout.width && old.height === layout.height ? old : { width: layout.width, height: layout.height })}>
      {space ? children(space) : null}
    </View>
  );
}
