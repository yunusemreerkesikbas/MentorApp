import { useState, type ComponentType, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { reviewFeedback } from "@mentor/core/notebook-review-deck";
import type { NotebookEntryDto } from "@mentor/types";
import { art } from "../../lib/art.js";
import { notebookArt } from "../../lib/notebook-art.js";
import { deckSummary } from "../../lib/review-session.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button } from "../ui/index.js";
import { EntryRow } from "./entry-row.js";
import { DECK_PAPER, DECK_RADIUS } from "./review-card.js";
import { useBackLayer } from "./use-back-layer.js";

type IconType = ComponentType<{ size: number; color: string }>;

/** The notebook's desk, out of focus and dimmed: only the card is in the light. */
export function DeckScene({ title, action, disabled, onClose, children }: { title: string; action?: ReactNode; disabled?: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("notebooks");
  const { mode, space, touchTargets } = useThemeTokens();
  const insets = useSafeAreaInsets();
  // Held at the screen's height: the keyboard of a sheet over it would otherwise push the card up.
  const { height } = useWindowDimensions();
  useBackLayer(onClose);
  return (
    <View accessibilityViewIsModal style={{ position: "absolute", top: 0, left: 0, right: 0, height, backgroundColor: "#2b1f16" }}>
      <StatusBar style="light" />
      <Image source={notebookArt.blur[mode === "dark" ? "night" : "day"]} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(20,14,9,0.72)" }]} />
      <View style={{ flex: 1, paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xl }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg }}>
          <GlassButton label={t("close")} Icon={CloseIcon} disabled={disabled} onPress={onClose} />
          <AppText accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: "center", fontSize: 15, lineHeight: 21, fontWeight: "800", color: "#fff" }}>{title}</AppText>
          <View style={{ width: touchTargets.min }}>{action}</View>
        </View>
        {children}
      </View>
    </View>
  );
}

/** Where the card lies, with the rest of the deck (`under` cards of it) peeking out from below. `tall`: not a card, but a panel that may need more room than one. */
export function DeckSlot({ under, tall, children }: { under: number; tall?: boolean; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width - 48, 440);
  const peek = (tilt: string, inset: number, color: string) => (
    <View style={{ position: "absolute", top: 8, bottom: -8, left: inset, right: inset, borderRadius: DECK_RADIUS, backgroundColor: color, transform: [{ rotate: tilt }] }} />
  );
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 20 }}>
      <View style={{ flex: 1, width: inner, maxHeight: tall ? undefined : Math.round(inner * 1.48) }}>
        {under > 1 ? peek("3deg", 8, DECK_PAPER.under[0]) : null}
        {under > 0 ? peek("-2deg", 4, DECK_PAPER.under[1]) : null}
        {children}
      </View>
    </View>
  );
}

/** A word in place of a card: nothing to study, or it could not be fetched. */
export function DeckNote({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  const { palette, space } = useThemeTokens();
  return (
    <View style={{ flex: 1, justifyContent: "center" }}>
      <View style={{ gap: space.md, padding: space.xl, borderRadius: DECK_RADIUS, backgroundColor: palette.surface }}>
        <AppText accessibilityRole="header" style={{ textAlign: "center", fontSize: 20, lineHeight: 27, fontWeight: "900" }}>{title}</AppText>
        {body ? <AppText tone="secondary" style={{ textAlign: "center" }}>{body}</AppText> : null}
        {children}
      </View>
    </View>
  );
}

/** "Yarın tekrar", "5 gün sonra tekrar": when a card is back, or null when no day is set for it. `missedReturns` is the short form, for a badge. */
export function useReturns(key: "deckReturns" | "missedReturns" = "deckReturns") {
  const t = useTranslations("notebooks");
  return (entry: NotebookEntryDto) => {
    const feedback = reviewFeedback(entry);
    return feedback?.kind !== "due" ? null : feedback.days === 1 ? t(`${key}One`) : t(key, { days: feedback.days });
  };
}

/** Web `DonePanel`: how it went, when the next one is back, and the cards that won again. */
export function DeckDone({ total, outcomes, closeLabel, onOpen, onMore, onClose }: {
  total: number; outcomes: readonly { entry: NotebookEntryDto; solved: boolean }[]; closeLabel: string;
  onOpen: (id: string) => void; onMore?: () => void; onClose: () => void;
}) {
  const t = useTranslations("notebooks");
  const returns = useReturns("missedReturns");
  const { palette, radii, space } = useThemeTokens();
  const [now] = useState(() => new Date());
  const { title, line, next, healed } = deckSummary(total, outcomes, now);
  const more = outcomes.length === total ? onMore : undefined;
  const missed = outcomes.filter(outcome => !outcome.solved);
  return (
    <View style={{ flex: 1, justifyContent: "center" }}>
      <View style={{ flexShrink: 1, borderRadius: DECK_RADIUS, overflow: "hidden", backgroundColor: palette.surface }}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.md, padding: space.xl }}>
          <View style={{ alignItems: "center", gap: space.sm }}>
            <Image source={line.key === "doneSummary" ? art.puhuHappy : art.puhuEncouraging} accessible={false} contentFit="contain" style={{ width: 104, height: 104 }} />
            <AppText accessibilityRole="header" style={{ textAlign: "center", fontSize: 22, lineHeight: 30, fontWeight: "900" }}>{t(title)}</AppText>
            <AppText tone="secondary" style={{ textAlign: "center" }}>{t(line.key, line.values)}</AppText>
            {next ? <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: radii.card, backgroundColor: palette.playSelected }}>
              <AppText style={{ textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: "800", color: palette.playSelectedInk }}>{t(next.key, next.values)}</AppText>
            </View> : null}
            {healed ? <AppText style={{ textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: "800", color: palette.success }}>{t(healed.key, healed.values)}</AppText> : null}
          </View>
          {missed.length ? <View>
            <AppText variant="caption" tone="secondary">{t("doneMissed")}</AppText>
            {missed.map(({ entry }) => <EntryRow key={entry.id} entry={entry} badge={returns(entry)} onOpen={({ id }) => onOpen(id)} />)}
          </View> : null}
        </ScrollView>
        <View style={{ gap: space.sm, paddingHorizontal: space.xl, paddingBottom: space.xl }}>
          {more ? <Button label={t("moreCards")} onPress={more} /> : null}
          <Button variant={more ? "secondary" : "primary"} label={closeLabel} onPress={onClose} />
        </View>
      </View>
    </View>
  );
}

export function GlassButton({ label, Icon, disabled, onPress }: { label: string; Icon: IconType; disabled?: boolean; onPress: () => void }) {
  const { touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: touchTargets.min, height: touchTargets.min, borderRadius: 999, alignItems: "center", justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.18)", opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
      <Icon size={22} color="#fff" />
    </Pressable>
  );
}

export function AnswerButton({ label, Icon, disabled, sending, style, onPress }: {
  label: string; Icon: IconType; disabled: boolean; /** This answer is on its way. */ sending: boolean; style: ViewStyle; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy: sending }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ flex: 1, minHeight: 64, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12, borderRadius: 20,
        opacity: disabled && !sending ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {sending ? <ActivityIndicator color="#fff" /> : <Icon size={22} color="#fff" />}
      <AppText maxFontSizeMultiplier={1.25} style={{ flexShrink: 1, textAlign: "center", fontSize: 17, lineHeight: 23, fontWeight: "800", color: "#fff" }}>{label}</AppText>
    </Pressable>
  );
}
