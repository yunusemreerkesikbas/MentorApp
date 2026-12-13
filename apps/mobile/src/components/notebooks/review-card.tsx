import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { FlipHorizontalIcon } from "@solar-icons/react-native/linear/flip-horizontal";
import { FullScreenSquareIcon } from "@solar-icons/react-native/linear/full-screen-square";
import { QuestionCircleIcon } from "@solar-icons/react-native/linear/question-circle";
import { SWIPE_THRESHOLD_PX, swipeVerdict } from "@mentor/core/notebook-review-deck";
import type { NotebookEntryDto } from "@mentor/types";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { haptics } from "../../lib/haptics.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { useCardTitle } from "./entry-card.js";

/** A card is paper: it keeps its colours at night, like the pages. */
export const DECK_PAPER = { front: "#c3d9fd", back: "#fffdf7", ink: lightThemeTokens.main, soft: lightThemeTokens.secondary, icon: "#33415c",
  chip: "#ece3ff", chipInk: "#5d4f86", pen: "#26304a", link: "#1a5fa3", under: ["#e7e1d6", "#f3ede3"], solved: "#2a7249", solvedEdge: "#1d5434" } as const;
export const DECK_RADIUS = 26;
/** Where the verdict starts to show under a drag: a hint, not a verdict yet. */
const CUE_START = 36;
const OUT = Easing.bezier(0.22, 1, 0.36, 1);
type MovingStyle = ComponentProps<typeof Animated.View>["style"];

/**
 * Web `NotebookReviewCard`: the question on the front and nothing else, so it has to be remembered;
 * what is known about it on the back. A tap turns it, a swipe answers it, right for solved.
 */
export function ReviewCard({ entry, answerable, busy, leaving, onAnswer, onGone, onZoom, onNote, onCommunity, onAsk }: {
  entry: NotebookEntryDto; answerable: boolean;
  /** An answer is on its way: the card waits where it was let go. */
  busy: boolean;
  /** Answered: the side it flies off to. */
  leaving: 1 | -1 | null;
  onAnswer: (solved: boolean) => void; onGone: () => void; onZoom: (url: string) => void;
  onNote: (which: "note" | "solution") => void; onCommunity: (threadId: string) => void; onAsk?: () => void;
}) {
  const t = useTranslations("notebooks");
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  const { mediaImageSource } = useAuth();
  const { space, touchTargets } = useThemeTokens();
  const title = useCardTitle()(entry);
  const [flipped, setFlipped] = useState(false);
  // A photo that does not load leaves a blank card: the written front at least names the topic.
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = entry.url && !photoFailed ? entry.url : null;
  const x = useSharedValue(0);
  const turn = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => { rise.set(withTiming(1, { duration: still ? 150 : 260, easing: OUT })); }, [rise, still]);
  // Let go without a verdict, or refused by the server: back to the middle.
  useEffect(() => { if (!busy) x.set(withSpring(0, { damping: 18, stiffness: 180 })); }, [busy, x]);
  const gone = useRef(onGone);
  useLayoutEffect(() => { gone.current = onGone; });
  useEffect(() => {
    if (leaving === null) return;
    const finish = () => gone.current();
    if (still) return finish();
    x.set(withTiming(leaving * width * 1.2, { duration: 240, easing: Easing.out(Easing.quad) }, () => { "worklet"; scheduleOnRN(finish); }));
  }, [leaving, still, width, x]);

  const flip = () => {
    haptics.selection();
    turn.set(withTiming(flipped ? 0 : 1, { duration: still ? 150 : 420, easing: OUT }));
    setFlipped(!flipped);
  };
  const release = (offset: number, velocity: number) => {
    const verdict = swipeVerdict(offset, velocity);
    if (verdict) onAnswer(verdict === "solved");
    else x.set(withSpring(0, { damping: 18, stiffness: 180 }));
  };
  const pan = usePanGesture({
    enabled: answerable && !busy && !still,
    activeOffsetX: [-12, 12],
    failOffsetY: [-14, 14],
    onUpdate: event => { "worklet"; x.set(event.translationX); },
    onDeactivate: event => { "worklet"; scheduleOnRN(release, event.canceled ? 0 : event.translationX, event.canceled ? 0 : event.velocityX); },
  });

  const card = useAnimatedStyle(() => {
    const from = 1 - rise.get();
    return { opacity: rise.get(), transform: still ? [] : [{ translateX: x.get() }, { translateY: from * 14 }, { rotate: `${interpolate(x.get(), [-260, 260], [-9, 9])}deg` }, { scale: 1 - from * 0.04 }] };
  });
  // Reduced motion turns nothing: one side fades into the other.
  const front = useAnimatedStyle(() => still ? { opacity: 1 - turn.get() } : { opacity: turn.get() < 0.5 ? 1 : 0, transform: [{ perspective: 1400 }, { rotateY: `${turn.get() * 180}deg` }] });
  const back = useAnimatedStyle(() => still ? { opacity: turn.get() } : { opacity: turn.get() < 0.5 ? 0 : 1, transform: [{ perspective: 1400 }, { rotateY: `${turn.get() * 180 - 180}deg` }] });
  const missedCue = useAnimatedStyle(() => ({ opacity: interpolate(-x.get(), [CUE_START, SWIPE_THRESHOLD_PX], [0, 1], Extrapolation.CLAMP) }));
  const solvedCue = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [CUE_START, SWIPE_THRESHOLD_PX], [0, 1], Extrapolation.CLAMP) }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[StyleSheet.absoluteFill, card]}>
        <Face style={front} away={flipped} color={photo ? "#fff" : DECK_PAPER.front}>
          {photo ? (
            <Pressable accessible={false} onPress={flip} style={{ flex: 1, padding: space.md, paddingBottom: 56 }}>
              <Image accessible accessibilityLabel={t("itemCard", { topic: title })} source={mediaImageSource(photo)} cachePolicy="none" contentFit="contain" onError={() => setPhotoFailed(true)} style={{ flex: 1 }} />
            </Pressable>
          ) : (
            <CardScroll onPress={flip}>
              <QuestionCircleIcon size={38} color={DECK_PAPER.icon} />
              <AppText style={{ alignSelf: "stretch", textAlign: "center", fontSize: 22, lineHeight: 30, fontWeight: "900", color: DECK_PAPER.ink }}>{title}</AppText>
              <AppText style={{ alignSelf: "stretch", textAlign: "center", fontSize: 16, lineHeight: 23, fontWeight: "600", color: DECK_PAPER.soft }}>{t(photoFailed ? "deckPhotoFailed" : "deckAsk")}</AppText>
            </CardScroll>
          )}
          {photo ? <CornerButton label={t("photo")} Icon={FullScreenSquareIcon} onPress={() => onZoom(photo)} /> : null}
        </Face>
        <Face style={back} away={!flipped} color={DECK_PAPER.back}>
          <CardScroll onPress={flip}>
            <View style={{ maxWidth: "100%", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: DECK_PAPER.chip }}>
              <AppText style={{ textAlign: "center", fontSize: 13, lineHeight: 18, fontWeight: "800", color: DECK_PAPER.chipInk }}>{t(`reason_${entry.errorType}`)}</AppText>
            </View>
            {entry.note ? <Text style={{ alignSelf: "stretch", textAlign: "center", fontFamily: "Caveat_700Bold", fontSize: 27, lineHeight: 34, color: DECK_PAPER.pen }}>{entry.note}</Text> : null}
            <AppText style={{ alignSelf: "stretch", textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: "700", color: DECK_PAPER.soft }}>{[entry.subjectName, entry.topicName].filter(Boolean).join(" · ") || title}</AppText>
            {/* A miss sets the count back to 0, so 0 does not mean "never reviewed": the web says nothing then. */}
            {entry.status !== "ACTIVE" || entry.reviewCount ? <AppText style={{ alignSelf: "stretch", textAlign: "center", fontSize: 13, lineHeight: 18, color: DECK_PAPER.soft }}>{entry.status !== "ACTIVE" ? t(`status_${entry.status}`) : t("cardReviews", { count: entry.reviewCount })}</AppText> : null}
            {entry.solutionNote || entry.solutionUrl ? (
              <View style={{ alignSelf: "stretch", gap: space.sm, padding: space.md, borderRadius: 16, backgroundColor: "#f3ede3" }}>
                <AppText style={{ fontSize: 13, lineHeight: 18, fontWeight: "800", color: DECK_PAPER.ink }}>{t("solution")}</AppText>
                {entry.solutionUrl ? <Pressable accessibilityRole="imagebutton" accessibilityLabel={t("solutionZoom")} onPress={() => onZoom(entry.solutionUrl!)}>
                  <Image source={mediaImageSource(entry.solutionUrl)} cachePolicy="none" contentFit="contain" style={{ height: 130 }} />
                </Pressable> : null}
                {entry.solutionNote ? <AppText style={{ fontSize: 15, lineHeight: 22, color: DECK_PAPER.ink }}>{entry.solutionNote}</AppText> : null}
              </View>
            ) : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.lg }}>
              <CardLink label={t(entry.note ? "noteEdit" : "noteAdd")} onPress={() => onNote("note")} />
              <CardLink label={t(entry.solutionNote ? "solutionEdit" : "solutionAdd")} onPress={() => onNote("solution")} />
              {entry.communityThreadId && entry.communityAnsweredAt ? <CardLink label={t("solutionSee")} onPress={() => onCommunity(entry.communityThreadId!)} /> : null}
              {onAsk && !entry.communityThreadId ? <CardLink label={t("stuckAsk")} onPress={onAsk} /> : null}
            </View>
          </CardScroll>
        </Face>
        <Pressable accessibilityRole="button" accessibilityLabel={t(flipped ? "deckFlipBack" : "deckFlip")} onPress={flip}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, minHeight: touchTargets.comfortable, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: space.md }}>
          <FlipHorizontalIcon size={16} color={DECK_PAPER.soft} />
          <AppText style={{ flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: "700", color: DECK_PAPER.soft }}>{t(flipped ? "deckFlipBack" : "deckFlip")}</AppText>
        </Pressable>
        <Cue style={missedCue} tint="rgba(15,34,51,0.22)" fill={DECK_PAPER.ink} side={{ right: 20 }} Icon={CloseIcon} />
        <Cue style={solvedCue} tint="rgba(42,114,73,0.24)" fill={DECK_PAPER.solved} side={{ left: 20 }} Icon={CheckIcon} />
      </Animated.View>
    </GestureDetector>
  );
}

/** One side of the card. The one facing away is not there for a finger or a screen reader. */
function Face({ style, away, color, children }: { style: MovingStyle; away: boolean; color: string; children: ReactNode }) {
  return (
    <Animated.View pointerEvents={away ? "none" : "auto"} accessibilityElementsHidden={away} importantForAccessibility={away ? "no-hide-descendants" : "auto"}
      style={[StyleSheet.absoluteFill, { borderRadius: DECK_RADIUS, backgroundColor: color, backfaceVisibility: "hidden", boxShadow: "0px 18px 40px rgba(0,0,0,0.35)" }, style]}>
      {children}
    </Animated.View>
  );
}

/** What is written on a side: in the middle while it fits, scrolled when it does not. Anywhere on it turns the card. */
function CardScroll({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <ScrollView style={{ flex: 1, marginBottom: 48 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <Pressable accessible={false} onPress={onPress} style={{ flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 12 }}>{children}</Pressable>
    </ScrollView>
  );
}

function CardLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexShrink: 0, minHeight: touchTargets.min, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      {/* Android measures a short label a hair too narrow and drops its last word: the space gives it room. */}
      <AppText style={{ textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: "800", color: DECK_PAPER.link }}>{label + " "}</AppText>
    </Pressable>
  );
}

function CornerButton({ label, Icon, onPress }: { label: string; Icon: ComponentType<{ size: number; color: string }>; onPress: () => void }) {
  const { touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={{ position: "absolute", top: 8, right: 8, width: touchTargets.min, height: touchTargets.min, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)", boxShadow: "0px 2px 8px rgba(0,0,0,0.2)" }}>
      <Icon size={20} color={DECK_PAPER.ink} />
    </Pressable>
  );
}

/** What letting go now would mean, in the colour and the sign of the button below. It sits on the edge that is still on screen. */
function Cue({ style, tint, fill, side, Icon }: { style: MovingStyle; tint: string; fill: string; side: { left: number } | { right: number }; Icon: ComponentType<{ size: number; color: string }> }) {
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { borderRadius: DECK_RADIUS, backgroundColor: tint }, style]}>
      <View style={{ position: "absolute", top: 20, ...side, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: fill }}>
        <Icon size={30} color="#fff" />
      </View>
    </Animated.View>
  );
}
