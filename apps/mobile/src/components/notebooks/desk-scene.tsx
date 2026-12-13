import { useEffect, useState, type ComponentType } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Pattern, Polygon, Rect, Stop } from "react-native-svg";
import { lightThemeTokens } from "@mentor/ui/tokens";
import { deskPuhuArt } from "../../lib/art.js";
import { notebookArt } from "../../lib/notebook-art.js";
import { WOOD_TILE, woodTiles } from "../../lib/notebooks-view.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, type AppTextProps } from "../ui/index.js";
import { BOOK_EDGE, BOOK_RATIO, bookShadow } from "./notebook-book.js";

/** Web `notebook-desk.css` room colours, day and night. The desk is a scene, not app chrome. */
const ROOM = {
  light: { wallTop: "#e9e3f1", wallMid: "#f2ece4", wallBottom: "#efe5d8", dots: "rgba(150,110,60,0.09)", wallShade: "90,60,30", wallShadeMax: 0.22,
    wood: "#b88757", woodEdge: "#d4a77a", woodShade: "linear-gradient(180deg, rgba(0,0,0,0.32) 0px, rgba(0,0,0,0.05) 140px, rgba(0,0,0,0) 45%, rgba(0,0,0,0.16) 100%)",
    vignette: "radial-gradient(120% 95% at 47% 40%, rgba(60,40,20,0) 55%, rgba(60,40,20,0.16) 100%)", ink: "#1d1a16", inkSoft: "#5d5348", frame: "#8a6a4f",
    skyTop: "#8fcaf7", skyBottom: "#eaf6ff", hillFar: "#8dbf8a", hillNear: "#a9d1a0", chip: "rgba(255,250,240,0.94)", chipInk: "#2a2118", shadow: "26,14,5", shadowStrength: 0.5 },
  dark: { wallTop: "#121731", wallMid: "#1b2040", wallBottom: "#211d34", dots: "rgba(255,214,150,0.11)", wallShade: "0,0,0", wallShadeMax: 0.42,
    wood: "#4a2e1c", woodEdge: "#6b4630", woodShade: "linear-gradient(180deg, rgba(0,0,0,0.5) 0px, rgba(0,0,0,0.08) 160px, rgba(0,0,0,0) 50%, rgba(0,0,0,0.32) 100%)",
    vignette: "radial-gradient(120% 95% at 47% 42%, rgba(4,3,10,0.16) 40%, rgba(4,3,10,0.66) 100%)", ink: "#f6ecdd", inkSoft: "#cdbba3", frame: "#2a1d15",
    skyTop: "#0a1030", skyBottom: "#2e3b6c", hillFar: "#0b1028", hillNear: "#121a3a", chip: "rgba(251,245,233,0.92)", chipInk: "#2a2118", shadow: "0,0,0", shadowStrength: 0.62 },
} as const;
export type DeskRoom = (typeof ROOM)["light"] | (typeof ROOM)["dark"];
export function useDeskRoom(): DeskRoom {
  return ROOM[useThemeTokens().mode === "dark" ? "dark" : "light"];
}

/** The soft shadow of a paper chip or button lying on the scene. */
export const DESK_LIFT = "0px 4px 10px rgba(0,0,0,0.18)";

/** Web phone layout: the wall band where the title hangs. The desk begins at its foot. */
export const WALL_H = 214;

/**
 * The room: dotted wall, window with sky and hills (stars and moon at night), sill, wooden desk.
 * `wall` is the wall's height; the desk screen adds the status bar to it.
 */
export function DeskBackdrop({ width, height, room, dark, wall = WALL_H }: {
  width: number; height: number; room: DeskRoom; dark: boolean; wall?: number;
}) {
  const windowW = Math.max(110, Math.min(200, width * 0.29));
  const windowX = width * 0.67;
  const windowH = wall - 34;
  // `sun.webp` is drawn for a 113 dp window whose light starts at (78, 20) of the picture.
  const sun = windowW / 113;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }}>
      {/* Its own: a notebook page still open under the desk keeps the bar light for its dark wood. */}
      <StatusBar style={dark ? "light" : "dark"} />
      <Svg width={width} height={wall} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={room.wallTop} /><Stop offset="0.7" stopColor={room.wallMid} /><Stop offset="1" stopColor={room.wallBottom} />
          </LinearGradient>
          <Pattern id="dots" width={28} height={28} patternUnits="userSpaceOnUse"><Circle cx={14} cy={14} r={1.4} fill={room.dots} /></Pattern>
          <LinearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={`rgb(${room.wallShade})`} stopOpacity={0} />
            <Stop offset="1" stopColor={`rgb(${room.wallShade})`} stopOpacity={room.wallShadeMax} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={wall} fill="url(#wall)" />
        <Rect x={0} y={0} width={width} height={wall} fill="url(#dots)" />
        <Rect x={0} y={wall - 64} width={width} height={64} fill="url(#wallShade)" />
      </Svg>
      <View style={{ position: "absolute", left: 0, top: wall, width, height: height - wall, overflow: "hidden", backgroundColor: room.wood }}>
        {woodTiles(width, height - wall).map(tile =>
          <Image key={`${tile.x}-${tile.y}`} source={dark ? notebookArt.wood.night : notebookArt.wood.day} contentFit="fill"
            style={{ position: "absolute", left: tile.x, top: tile.y, ...WOOD_TILE }} />)}
        <View style={{ height: 7, backgroundColor: room.woodEdge, boxShadow: "0px 2px 6px rgba(0,0,0,0.25)" }} />
        <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: room.woodShade }]} />
      </View>
      {dark ? null : <Image source={notebookArt.sun} contentFit="fill"
        style={{ position: "absolute", left: windowX - windowW * 0.18 - 78 * sun, top: wall + 14 - 20 * sun, width: 260 * sun, height: 190 * sun }} />}
      <View style={{ position: "absolute", left: windowX, top: -14, width: windowW, height: windowH, borderWidth: 12, borderTopWidth: 14,
        borderColor: room.frame, borderRadius: 4, overflow: "hidden", boxShadow: "0px 10px 30px rgba(0,0,0,0.3)", backgroundColor: room.skyTop }}>
        <Svg width={windowW - 24} height={windowH - 26}>
          <Defs><LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={room.skyTop} /><Stop offset="1" stopColor={room.skyBottom} />
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#sky)" />
          {dark ? <>
            {[[12, 10], [30, 22], [55, 8], [70, 30], [20, 40], [84, 14], [44, 34]].map(([x, y]) =>
              <Circle key={`${x}-${y}`} cx={`${x}%`} cy={`${y}%`} r={1.5} fill="#fff4d6" />)}
            <Circle cx="72%" cy="24%" r={20} fill="#fff1cf" />
            <Circle cx="80%" cy="18%" r={19} fill="#101a44" />
          </> : <>
            <Circle cx="74%" cy="22%" r={22} fill="#fff7d8" />
            <Rect x="8%" y="26%" width={60} height={18} rx={9} fill="#fff" opacity={0.95} />
            <Rect x="48%" y="50%" width={44} height={13} rx={6.5} fill="#fff" opacity={0.95} />
          </>}
          <Ellipse cx="22%" cy="97%" rx="38%" ry="35%" fill={room.hillFar} />
          <Ellipse cx="79%" cy="100%" rx="41%" ry="32%" fill={room.hillNear} />
          {dark ? [[16, 72], [20, 75], [31, 69], [60, 78], [69, 75], [80, 80]].map(([x, y]) =>
            <Rect key={`${x}-${y}`} x={`${x}%`} y={`${y}%`} width={4} height={5} rx={1} fill="#ffd27a" />) : null}
        </Svg>
        <View style={{ position: "absolute", top: 0, bottom: 0, left: "50%", marginLeft: -4, width: 8, backgroundColor: room.frame }} />
        <View style={{ position: "absolute", left: 0, right: 0, top: "44%", height: 8, backgroundColor: room.frame }} />
      </View>
      <View style={{ position: "absolute", top: wall - 52, left: windowX - 12, width: windowW + 24, height: 15, borderRadius: 3,
        backgroundColor: room.frame, boxShadow: "0px 6px 12px rgba(0,0,0,0.3)" }} />
    </View>
  );
}

/** Web `DeskLight`: the darker corners of the room and, at night, the lamp's warm pool. Lies over the notebooks and takes no touch. */
export function DeskLight({ room, dark }: { room: DeskRoom; dark: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {dark ? <View style={{ position: "absolute", left: "-15%", top: "30%", width: "123%", height: "50%", mixBlendMode: "screen",
        experimental_backgroundImage: "radial-gradient(closest-side, rgba(255,172,84,0.24), rgba(255,146,64,0.09) 55%, rgba(255,140,60,0) 100%)" }} /> : null}
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: room.vignette }]} />
    </View>
  );
}

const SPRITES = deskPuhuArt;
type Frame = "readLeft" | "readRight" | "blink" | "wave";
/** Sprite canvas 360 × 384; his belly rests at 0.896 of it (web `DESK_PUHU_ART`). */
const PUHU_W = 116;
const PUHU_H = (PUHU_W * 384) / 360;

/**
 * Web `DeskPuhu` at the phone's 0.58 scale: Puhu on a stack of old books, reading — eyes down the
 * left page, then the right, a blink back — and waving when a new notebook lands. Decorative.
 */
export function DeskPuhu({ waving, still }: { waving: boolean; still: boolean }) {
  const [frame, setFrame] = useState<Frame>("readLeft");
  useEffect(() => {
    if (still) return;
    let timer: ReturnType<typeof setTimeout>;
    const page = () => 2200 + Math.random() * 1000;
    const readLeftPage = () => { setFrame("readLeft"); timer = setTimeout(readRightPage, page()); };
    const readRightPage = () => { setFrame("readRight"); timer = setTimeout(blinkOnce, page()); };
    const blinkOnce = () => { setFrame("blink"); timer = setTimeout(readLeftPage, 170); };
    timer = setTimeout(readRightPage, page());
    return () => clearTimeout(timer);
  }, [still]);
  const shown: Frame = waving ? "wave" : frame;
  const layer = { position: "absolute" as const, left: 100 - PUHU_W / 2, top: 137 - 0.896 * PUHU_H, width: PUHU_W, height: PUHU_H };
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={{ width: 190, height: 226, transform: [{ scale: 0.58 }], transformOrigin: "0 0" }}>
      <Svg width={190} height={100} viewBox="0 0 190 100" style={{ position: "absolute", left: 0, top: 126 }}>
        <Ellipse cx={95} cy={96} rx={96} ry={8} fill="#000" opacity={0.3} />
        <Rect x={4} y={62} width={182} height={32} rx={5} fill="#7a3333" />
        <Rect x={4} y={71} width={182} height={5} fill="#ffdca0" opacity={0.35} />
        <Rect x={4} y={82} width={182} height={3} fill="#ffdca0" opacity={0.25} />
        <Rect x={16} y={34} width={162} height={29} rx={5} fill="#2c6461" />
        <Rect x={16} y={54} width={162} height={4} fill="#ffe6b4" opacity={0.32} />
        <Rect x={28} y={8} width={144} height={27} rx={5} fill="#b8873a" />
        <Rect x={28} y={15} width={144} height={4} fill="#5a320a" opacity={0.35} />
        <Rect x={4} y={62} width={182} height={4} rx={2} fill="#fff" opacity={0.12} />
        <Rect x={16} y={34} width={162} height={4} rx={2} fill="#fff" opacity={0.12} />
        <Rect x={28} y={8} width={144} height={4} rx={2} fill="#fff" opacity={0.16} />
        <Ellipse cx={100} cy={11} rx={46} ry={5} fill="#000" opacity={0.22} />
      </Svg>
      {(["readLeft", "readRight", "blink", "wave"] as const).map((key) =>
        <Image key={key} source={SPRITES[key]} contentFit="contain" style={[layer, { opacity: shown === key ? 1 : 0 }]} />)}
      <Image source={SPRITES.footLeft} contentFit="contain" style={layer} />
      <Image source={SPRITES.footRight} contentFit="contain" style={layer} />
    </View>
  );
}

/** Web `DeskPackage`: a new notebook in kraft paper tied with twine, the page's one "Yeni defter" control. */
export function DeskPackageArt({ width, label, room }: { width: number; label: string; room: DeskRoom }) {
  const u = width / 100;
  const height = width * BOOK_RATIO;
  const side = 3.4 * u * BOOK_EDGE.side;
  const foot = 3.4 * u * BOOK_EDGE.foot;
  const face = { position: "absolute" as const, width, height, borderRadius: 1.9 * u };
  return (
    <View style={{ width: width + side, height: height + foot }} importantForAccessibility="no-hide-descendants">
      <View style={[face, { left: side, top: foot, backgroundColor: "#6e5232", boxShadow: bookShadow(u, room) }]} />
      <View style={{ position: "absolute", left: 5 * u, top: height, width: 93.5 * u, height: foot, backgroundColor: "#9f7547" }} />
      <View style={[face, { left: 0, top: 0, overflow: "hidden", backgroundColor: "#b88a58", borderWidth: Math.max(1, 0.4 * u), borderColor: "rgba(0,0,0,0.16)" }]}>
        <Image source={notebookArt.cover.kraft} contentFit="fill" style={StyleSheet.absoluteFill} />
        <Svg width={width} height={height} viewBox={`0 0 100 ${100 * BOOK_RATIO}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <Pattern id="twineDown" width={10} height={1.7} patternUnits="userSpaceOnUse" patternTransform="rotate(-10)">
              <Rect width={10} height={1.7} fill="#f3e6c6" /><Rect y={1.2} width={10} height={0.5} fill="#d6c196" />
            </Pattern>
            <Pattern id="twineAcross" width={10} height={1.7} patternUnits="userSpaceOnUse" patternTransform="rotate(80)">
              <Rect width={10} height={1.7} fill="#f3e6c6" /><Rect y={1.2} width={10} height={0.5} fill="#d6c196" />
            </Pattern>
          </Defs>
          <Rect x={57.7} y={0} width={4.2} height={100 * BOOK_RATIO} fill="url(#twineDown)" />
          <Rect x={0} y={80.8} width={100} height={4.2} fill="url(#twineAcross)" />
          <Ellipse cx={54.3} cy={82.85} rx={3.6} ry={2.3} fill="#efe0bd" />
          <Ellipse cx={65.4} cy={82.85} rx={3.6} ry={2.3} fill="#efe0bd" />
        </Svg>
        <View style={{ position: "absolute", left: 11.5 * u, top: 28.8 * u, width: 47 * u, height: 22.7 * u, justifyContent: "center",
          transform: [{ rotate: "-8deg" }] }}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Polygon points="18,0 100,0 100,100 18,100 0,50" fill="#fbf6ea" />
          </Svg>
          {/* Wider than its tag: Android under-measures Caveat and a cut "Yeni de…" reads as a bug. */}
          <Text allowFontScaling={false} numberOfLines={1} style={{ width: 60 * u, marginLeft: 9.6 * u, fontFamily: "Caveat_700Bold",
            fontSize: (label.length > 11 ? 7.2 : 8.8) * u, color: "#2a2118" }}>{label}</Text>
        </View>
      </View>
    </View>
  );
}

/** Web `DeskNotice`: a note left on the desk, with the one thing to do about it. */
export function DeskNotice({ room, message, action, onAction, disabled }: {
  room: DeskRoom; message: string; action: string; onAction: () => void; disabled?: boolean;
}) {
  const { space } = useThemeTokens();
  return (
    <View accessibilityRole="alert" style={{ alignSelf: "center", maxWidth: 320, gap: space.sm, padding: space.md, borderRadius: 6,
      backgroundColor: room.chip, transform: [{ rotate: "-0.6deg" }], boxShadow: DESK_LIFT }}>
      <AppText style={{ color: room.chipInk }}>{message}</AppText>
      <Button label={action} variant="secondary" disabled={disabled} onPress={onAction} />
    </View>
  );
}

/**
 * The words of a chip that is only as wide as its words. Android can measure such a text a pixel short
 * and drop its last word; the closing space is that pixel, taken back from the chip's side.
 */
export function SnugText({ children, style, ...rest }: AppTextProps & { children: string }) {
  return <AppText {...rest} style={[{ flexShrink: 1, marginRight: -3, fontSize: 14, lineHeight: 20 }, style]}>{children + " "}</AppText>;
}

/**
 * A paper chip lying on the scene: the next page of notebooks on the desk (web `desk-more`), and what
 * an open notebook offers under its contents. `due` is the blue one that calls to today's reviews.
 */
export function DeskChip({ room, label, onPress, loading, disabled, due, Icon }: {
  room: DeskRoom; label: string; onPress: () => void; loading?: boolean; disabled?: boolean; due?: boolean;
  Icon?: ComponentType<{ size: number; color: string }>;
}) {
  const { space, touchTargets } = useThemeTokens();
  const off = loading || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: loading, disabled: off }} disabled={off} onPress={onPress}
      style={{ alignSelf: "center", minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.md, paddingVertical: space.xs,
        borderRadius: 999, backgroundColor: due ? lightThemeTokens.progressTrack : room.chip, opacity: off ? 0.6 : 1, boxShadow: DESK_LIFT }}>
      {Icon ? <Icon size={18} color={due ? "#1d5f93" : room.chipInk} /> : null}
      <SnugText style={{ fontWeight: "800", color: room.chipInk }}>{label}</SnugText>
    </Pressable>
  );
}
