import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle } from "react-native-reanimated";
import { GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { INK_TOOLS, strokeToPath } from "@mentor/core/notebook-pen";
import { NOTEBOOK_PAGE_CANVAS, type NotebookEntryDto, type NotebookInkStroke, type NotebookPageDoc, type NotebookPageItem } from "@mentor/types";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { A11Y_STEP, type GestureDelta } from "../../lib/board-editor.js";
import type { usePageDrag } from "./page-drag.js";
import { entryDue } from "../../lib/notebooks-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BoardItemArt, boardAssetSource } from "../vision-board/board-item.js";
import { useBoardGestures, useLiveMotion, type LiveTransform } from "../vision-board/editor/board-gestures.js";
import { DraggableLightbox } from "../ui/index.js";
import { Image } from "expo-image";
import { EntryCard, useCardTitle } from "./entry-card.js";
import { NotebookPaper } from "./notebook-paper.js";
import { useInkDraw } from "./use-ink-draw.js";
import type { Pen } from "./use-pens.js";

/** A photo of the notebook, large. */
export function NotebookLightbox({ uri, close }: { uri: string; close: () => void }) {
  const { mediaImageSource } = useAuth();
  const t = useTranslations("notebooks");
  const { space, touchTargets } = useThemeTokens();
  const insets = useSafeAreaInsets();
  return (
    <DraggableLightbox onClose={close}>
      <Image cachePolicy="none" source={mediaImageSource(uri)} contentFit="contain" accessible accessibilityLabel={t("itemPhoto")} style={{ flex: 1, margin: space.md }} />
      <Pressable accessibilityRole="button" accessibilityLabel={t("close")} onPress={close}
        style={{ position: "absolute", top: insets.top + space.sm, right: space.md, width: touchTargets.min, height: touchTargets.min, borderRadius: 999,
          alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)" }}>
        <CloseIcon size={20} color="#fff" />
      </Pressable>
    </DraggableLightbox>
  );
}

/** What a screen reader can do to a thing on the page without dragging it. */
const MOVE = 54;
const STILL: GestureDelta = { dx: 0, dy: 0, scale: 1, rotation: 0 };
const STEPS = {
  left: { ...STILL, dx: -MOVE }, right: { ...STILL, dx: MOVE }, up: { ...STILL, dy: -MOVE }, down: { ...STILL, dy: MOVE },
  larger: { ...STILL, scale: A11Y_STEP.scale }, smaller: { ...STILL, scale: 1 / A11Y_STEP.scale }, rotate: { ...STILL, rotation: A11Y_STEP.rotation },
} as const;
type Step = keyof typeof STEPS;

export type PageHandlers = {
  drag: Pick<ReturnType<typeof usePageDrag>, "paper" | "dragTarget">;
  onEmptyPan: (dx: number, dy: number) => void;
  onTap: (id: string | null) => void;
  onDoubleTap: (id: string | null) => void;
  onTransformStart: () => void;
  onTransform: (id: string, delta: GestureDelta) => void;
  onRemove: (id: string) => void;
  /** How tall a note's words came out, in page units. */
  onTextHeight: (id: string, height: number) => void;
  onStroke: (stroke: NotebookInkStroke) => boolean;
  onErase: (ids: string[]) => void;
};

/**
 * Web `NotebookPageStage`: the sheet with what lies on it, the ink over everything, and one detector
 * for the fingers. With a pen in hand (`drawing`) nothing on the page can be picked up: the pen has a
 * sheet of its own on top. It runs on the UI thread and the other gestures do not, so one detector
 * cannot change from the one to the other (it stays deaf).
 */
export function NotebookPage({ doc, entries, now, width, height, selectedId, pen, drawing, on }: {
  doc: NotebookPageDoc; entries: readonly NotebookEntryDto[]; now: number; width: number; height: number;
  selectedId: string | null; pen: Pen; drawing: boolean; on: PageHandlers;
}) {
  const scale = width / NOTEBOOK_PAGE_CANVAS.width;
  const latest = useRef(on);
  useLayoutEffect(() => { latest.current = on; });
  // Handlers that never change, so a thing is drawn again only when it changed itself.
  const [act] = useState(() => ({
    select: (id: string) => latest.current.onTap(id),
    step: (id: string, step: Step) => latest.current.onTransform(id, STEPS[step]),
    remove: (id: string) => latest.current.onRemove(id),
    textHeight: (id: string, height: number) => latest.current.onTextHeight(id, height),
  }));
  const { gesture, live } = useBoardGestures({ items: doc.items, selectedId, scale, enabled: !drawing, corners: true,
    dragTarget: on.drag.dragTarget, onEmptyPan: on.onEmptyPan,
    onTap: on.onTap, onDoubleTap: on.onDoubleTap, onTransformStart: on.onTransformStart, onCommit: on.onTransform });
  const ink = useInkDraw({ scale, pen, strokes: doc.ink, enabled: drawing, onStroke: on.onStroke, onErase: on.onErase });
  const ordered = useMemo(() => [...doc.items].sort((a, b) => a.z - b.z), [doc.items]);
  const selected = doc.items.find(item => item.id === selectedId);
  return (
    <GestureDetector gesture={gesture}>
      <View ref={on.drag.paper} collapsable={false} style={{ width, height }}>
        <NotebookPaper width={width} height={height} paper={doc.paper}>
          {ordered.map(item => {
            const entry = item.kind === "entry" ? entries.find(e => e.id === item.entryId) : undefined;
            return <PageItem key={item.id} item={item} entry={entry} due={Boolean(entry && entryDue(entry, now))} scale={scale}
              selected={item.id === selectedId} live={live} act={act} />;
          })}
          <Ink strokes={doc.ink} erasing={ink.erasing} width={width} height={height} />
          <RunningStroke pen={pen} path={ink.live} width={width} height={height} />
        </NotebookPaper>
        {selected && !drawing ? <SelectionFrame item={selected} scale={scale} live={live} /> : null}
        {drawing ? <GestureDetector gesture={ink.gesture}><View collapsable={false} style={StyleSheet.absoluteFill} /></GestureDetector> : null}
      </View>
    </GestureDetector>
  );
}

const PageItem = memo(function PageItem({ item, entry, due, scale, selected, live, act }: {
  item: NotebookPageItem; entry: NotebookEntryDto | undefined; due: boolean; scale: number; selected: boolean; live: LiveTransform;
  act: { select: (id: string) => void; step: (id: string, step: Step) => void; remove: (id: string) => void;
    textHeight: (id: string, height: number) => void };
}) {
  const t = useTranslations("notebooks");
  const b = useTranslations("visionBoard");
  const { mediaImageSource } = useAuth();
  const cardTitle = useCardTitle();
  const motion = useLiveMotion(item.id, item.rotation, live);
  const label = item.kind === "text" ? t("itemNote", { text: item.text })
    : item.kind === "entry" ? [t("itemCard", { topic: cardTitle(entry) }), due ? t("itemCardDue") : null].filter(Boolean).join(", ")
      : t(item.kind === "image" ? "itemPhoto" : "toolSticker");
  // Touches go to the page's one detector; the thing itself only draws and talks to screen readers.
  return (
    <Animated.View pointerEvents="none" accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
      accessibilityActions={[{ name: "activate" }, ...(["left", "right", "up", "down"] as const).map(name => ({ name, label: t(name) })),
        ...(["larger", "smaller", "rotate"] as const).map(name => ({ name, label: b(name) })), { name: "remove", label: t("toolRemove") }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
        if (actionName === "activate") act.select(item.id);
        else if (actionName === "remove") act.remove(item.id);
        else if (actionName in STEPS) act.step(item.id, actionName as Step);
      }}
      style={[{ position: "absolute", left: item.x * scale, top: item.y * scale, width: item.width * scale, height: item.height * scale, opacity: item.opacity }, motion]}>
      {item.kind === "entry"
        ? <EntryCard entry={entry} due={due} selected={selected} width={item.width} height={item.height} scale={scale} />
        : <BoardItemArt item={item} scale={scale} onTextHeight={height => act.textHeight(item.id, height)} source={item.kind === "image" ? mediaImageSource(item.url) : item.kind === "sticker" ? boardAssetSource(item) : undefined} />}
    </Animated.View>
  );
});

const DOT = 14;
/** The ring round the thing in hand, with a dot to pull on each corner. Over the ink and past the paper's edge. */
function SelectionFrame({ item, scale, live }: { item: NotebookPageItem; scale: number; live: LiveTransform }) {
  const { palette } = useThemeTokens();
  const motion = useLiveMotion(item.id, item.rotation, live);
  const id = item.id;
  // The ring grows with the item, its dots keep their size.
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: live.id.get() === id ? 1 / Math.max(0.05, live.scale.get()) : 1 }] }));
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={[{ position: "absolute", left: item.x * scale, top: item.y * scale, width: item.width * scale, height: item.height * scale }, motion]}>
      <View style={{ position: "absolute", left: -4, top: -4, right: -4, bottom: -4, borderWidth: 2, borderRadius: 3, borderColor: palette.ctaPlayBg }}>
        {([["left", "top"], ["right", "top"], ["left", "bottom"], ["right", "bottom"]] as const).map(([side, edge]) =>
          <Animated.View key={side + edge} style={[{ position: "absolute", [side]: -DOT / 2 - 1, [edge]: -DOT / 2 - 1, width: DOT, height: DOT, borderRadius: DOT / 2,
            borderWidth: 2, borderColor: palette.ctaPlayBg, backgroundColor: lightThemeTokens.surface }, dot]} />)}
      </View>
    </Animated.View>
  );
}

const VIEW_BOX = `0 0 ${NOTEBOOK_PAGE_CANVAS.width} ${NOTEBOOK_PAGE_CANVAS.height}`;

/**
 * Everything drawn so far, with the outlines the web draws.
 * ponytail: two pictures, the pens under the highlighter, not one per change of pen: each is a bitmap the
 * size of the page on Android. Only a light pen drawn over a highlighter looks different from the web.
 */
const Ink = memo(function Ink({ strokes, erasing, width, height }: {
  strokes: readonly NotebookInkStroke[]; erasing: ReadonlySet<string>; width: number; height: number;
}) {
  return ([false, true] as const).map(multiply => {
    const layer = strokes.filter(stroke => (INK_TOOLS[stroke.tool].blend === "multiply") === multiply);
    return layer.length === 0 ? null : (
      <View key={String(multiply)} pointerEvents="none" style={[StyleSheet.absoluteFill, multiply ? { mixBlendMode: "multiply" } : null]}>
        <Svg width={width} height={height} viewBox={VIEW_BOX}>
          {layer.map(stroke => <InkPath key={stroke.id} stroke={stroke} fading={erasing.has(stroke.id)} />)}
        </Svg>
      </View>
    );
  });
});

/** Never `evenodd`: a stroke's outline overlaps itself at its round ends and loops, and that rule leaves holes there. */
const InkPath = memo(function InkPath({ stroke, fading }: { stroke: NotebookInkStroke; fading: boolean }) {
  const d = useMemo(() => strokeToPath(stroke), [stroke]);
  return d ? <Path d={d} fill={stroke.color} fillOpacity={fading ? stroke.opacity * 0.25 : stroke.opacity} /> : null;
});

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** The line under the finger: a plain one, at the pen's width. The real outline takes its place when the finger lifts. */
function RunningStroke({ pen, path, width, height }: { pen: Pen; path: ReturnType<typeof useInkDraw>["live"]; width: number; height: number }) {
  const line = useAnimatedProps(() => ({ d: path.get() || "M-9 -9" }));
  if (pen.tool === "eraser") return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, INK_TOOLS[pen.tool].blend === "multiply" ? { mixBlendMode: "multiply" } : null]}>
      <Svg width={width} height={height} viewBox={VIEW_BOX}>
        <AnimatedPath animatedProps={line} fill="none" stroke={pen.color} strokeOpacity={pen.opacity} strokeWidth={pen.size} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
