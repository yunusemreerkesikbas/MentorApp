import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View, type AccessibilityActionEvent } from "react-native";
import { GestureDetector, type ComposedGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { VISION_BOARD_CANVAS, type VisionBoardDoc, type VisionBoardItem } from "@mentor/types";
import { STICKER_ART } from "@mentor/core/board-stickers";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BoardItemArt, boardAssetSource, type BoardAssetStatus } from "./board-item.js";
import { BoardSurface, WoodMoulding, boardFrames } from "./board-surface.js";
import type { LiveTransform } from "./editor/board-gestures.js";

export type BoardStageStatus = BoardAssetStatus | "loading";
/** Screen-reader steps on one item: Büyüt, Küçült, Döndür, Katmanı kaldır. */
export type BoardA11yAction = "larger" | "smaller" | "rotate" | "remove";

type SelectItem = (id: string) => void;

function StageItem({ item, scale, selected, live, onSelect, onA11yAction, reportAssetStatus }: {
  item: VisionBoardItem;
  scale: number;
  selected: boolean;
  live?: LiveTransform;
  onSelect?: SelectItem;
  onA11yAction?: (id: string, action: BoardA11yAction) => void;
  reportAssetStatus: (key: string, status: BoardAssetStatus) => void;
}) {
  const { mediaImageSource } = useAuth();
  const { palette } = useThemeTokens();
  const t = useTranslations("visionBoard");
  const rotation = item.rotation;
  const id = item.id;
  const motion = useAnimatedStyle(() => {
    const on = live !== undefined && live.id.get() === id;
    return { transform: [
      { translateX: on ? live.dx.get() : 0 }, { translateY: on ? live.dy.get() : 0 },
      { rotate: `${rotation + (on ? live.rotation.get() : 0)}deg` }, { scale: on ? live.scale.get() : 1 },
    ] };
  });

  const source = item.kind === "image" ? mediaImageSource(item.url) : boardAssetSource(item);
  const key = assetKey(item);
  useEffect(() => {
    if (key && !source) reportAssetStatus(key, "unavailable");
  }, [key, source, reportAssetStatus]);
  const interactive = Boolean(onSelect);
  const label = item.kind === "text" ? item.text : t(item.kind === "image" ? "photos" : "stickers");
  // "activate" is the screen reader's double tap (Android sends it as a click, iOS as activate).
  const actions = onA11yAction ? [{ name: "activate" },
    ...(["larger", "smaller", "rotate", "remove"] as const).map(name => ({ name, label: t(name) }))] : undefined;

  // Touches go to the board's one gesture detector; the item itself only draws and talks to screen readers.
  return <Animated.View pointerEvents="none"
    accessible={interactive} accessibilityRole={interactive ? "button" : undefined}
    accessibilityLabel={interactive ? label : undefined}
    accessibilityState={interactive ? { selected } : undefined}
    accessibilityActions={actions}
    onAccessibilityAction={onA11yAction ? (event: AccessibilityActionEvent) => {
      const name = event.nativeEvent.actionName;
      if (name === "activate") onSelect?.(item.id);
      else onA11yAction(item.id, name as BoardA11yAction);
    } : undefined}
    style={[{
      position: "absolute", left: item.x * scale, top: item.y * scale,
      width: item.width * scale, height: item.height * scale,
    }, motion]}>
    {/* Opacity on the art only, so the selection ring stays clear on a faded item. */}
    <View style={[StyleSheet.absoluteFill, { opacity: item.opacity }]}>
      <BoardItemArt key={key ?? item.id} item={item} scale={scale} source={source}
        onAssetStatus={key ? status => reportAssetStatus(key, status) : undefined} />
    </View>
    {interactive && selected && <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      borderWidth: 2, borderColor: palette.ctaPlayBg,
    }]} />}
  </Animated.View>;
}

function assetKey(item: VisionBoardItem): string | null {
  if (item.kind === "image") return `${item.id}:${item.url ?? item.storageKey}`;
  if (item.kind === "sticker" && STICKER_ART[item.asset].kind === "image") return `${item.id}:${item.asset}`;
  return null;
}

export function BoardStage({ doc, selectedId, onSelect, onStatusChange, gesture, live, onScale, onA11yAction }: {
  doc: VisionBoardDoc;
  selectedId?: string | null;
  /** Makes items screen-reader buttons; touch selection comes through `gesture`. */
  onSelect?: SelectItem;
  onStatusChange?: (status: BoardStageStatus) => void;
  /** The editor's single detector, laid over the board itself (canvas origin at 0,0). */
  gesture?: ComposedGesture;
  live?: LiveTransform;
  /** Screen points per canvas unit, whenever the board's size changes. */
  onScale?: (scale: number) => void;
  onA11yAction?: (id: string, action: BoardA11yAction) => void;
}) {
  const [width, setWidth] = useState(0);
  const [assets, setAssets] = useState<Record<string, BoardAssetStatus>>({});
  const ordered = useMemo(() => [...doc.items].sort((a, b) => a.z - b.z), [doc.items]);
  const frame = boardFrames[doc.frame];
  const inset = width * (frame.border + frame.mat);
  const boardWidth = width - 2 * inset;
  const boardHeight = boardWidth * VISION_BOARD_CANVAS.height / VISION_BOARD_CANVAS.width;
  const scale = boardWidth / VISION_BOARD_CANVAS.width;
  const assetStates = ordered.map(assetKey).filter(key => key !== null).map(key => assets[key]);
  const status = assetStates.includes("unavailable") ? "unavailable"
    : width > 0 && assetStates.every(state => state === "ready") ? "ready" : "loading";

  useEffect(() => { onStatusChange?.(status); }, [status, onStatusChange]);
  useEffect(() => { if (width > 0) onScale?.(scale); }, [width, scale, onScale]);
  const [reportAssetStatus] = useState(() => (key: string, next: BoardAssetStatus) => {
    setAssets(previous => previous[key] === next ? previous : { ...previous, [key]: next });
  });

  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{
    width: "100%", aspectRatio: 1 / ((1 - 2 * (frame.border + frame.mat)) *
      VISION_BOARD_CANVAS.height / VISION_BOARD_CANVAS.width + 2 * (frame.border + frame.mat)),
    borderRadius: width * frame.radius, backgroundColor: frame.rim,
  }}>
    {width > 0 && <>
      {doc.frame === "wood" && <WoodMoulding radius={width * frame.radius} />}
      <View style={{
        position: "absolute", top: width * frame.border, bottom: width * frame.border,
        left: width * frame.border, right: width * frame.border, backgroundColor: frame.matColor,
      }} />
      {withGesture(gesture, <View collapsable={false} style={{
        position: "absolute", left: inset, top: inset, width: boardWidth, height: boardHeight,
        overflow: "hidden",
      }}>
        <BoardSurface background={doc.background} />
        {ordered.map(item => <StageItem key={item.id} item={item} scale={scale} live={live}
          selected={item.id === selectedId} onSelect={onSelect} onA11yAction={onA11yAction}
          reportAssetStatus={reportAssetStatus} />)}
      </View>)}
    </>}
  </View>;
}

function withGesture(gesture: ComposedGesture | undefined, board: ReactNode) {
  return gesture ? <GestureDetector gesture={gesture}>{board}</GestureDetector> : board;
}
