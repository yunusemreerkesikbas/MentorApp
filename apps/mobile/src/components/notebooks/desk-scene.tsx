import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Pattern, Rect, Stop } from "react-native-svg";
import readLeft from "../../../../web/public/mascot/puhu/desk/read-left.png";
import readRight from "../../../../web/public/mascot/puhu/desk/read-right.png";
import blink from "../../../../web/public/mascot/puhu/desk/blink.png";
import wave from "../../../../web/public/mascot/puhu/desk/wave.png";
import footLeft from "../../../../web/public/mascot/puhu/desk/foot-left.png";
import footRight from "../../../../web/public/mascot/puhu/desk/foot-right.png";
import { hashSeed } from "../../lib/notebooks-view.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button } from "../ui/index.js";

/** Web `notebook-desk.css` room colours, day and night. The desk is a scene, not app chrome. */
const ROOM = {
  light: { wallTop: "#e9e3f1", wallMid: "#f2ece4", wallBottom: "#efe5d8", dots: "rgba(150,110,60,0.09)", wallShade: "rgba(90,60,30,0.22)",
    wood: "#b88757", woodEdge: "#d4a77a", shadeTop: 0.32, shadeBottom: 0.16, ink: "#1d1a16", inkSoft: "#5d5348", frame: "#8a6a4f",
    skyTop: "#8fcaf7", skyBottom: "#eaf6ff", hillFar: "#8dbf8a", hillNear: "#a9d1a0", chip: "rgba(255,255,255,0.72)", chipInk: "#2a2118", shadow: 0.28 },
  dark: { wallTop: "#121731", wallMid: "#1b2040", wallBottom: "#211d34", dots: "rgba(255,214,150,0.11)", wallShade: "rgba(0,0,0,0.42)",
    wood: "#4a2e1c", woodEdge: "#6b4630", shadeTop: 0.5, shadeBottom: 0.32, ink: "#f6ecdd", inkSoft: "#cdbba3", frame: "#2a1d15",
    skyTop: "#0a1030", skyBottom: "#2e3b6c", hillFar: "#0b1028", hillNear: "#121a3a", chip: "rgba(251,245,233,0.92)", chipInk: "#2a2118", shadow: 0.5 },
} as const;
export type DeskRoom = (typeof ROOM)["light"] | (typeof ROOM)["dark"];
export function useDeskRoom(): DeskRoom {
  return ROOM[useThemeTokens().mode === "dark" ? "dark" : "light"];
}

/** Web phone layout: the wall band where the title hangs; the notebooks start lower. */
export const WALL_H = 214;
export const GRID_TOP = 286;

/** The room: dotted wall, window with sky and hills (stars and moon at night), sill, wooden desk. */
export function DeskBackdrop({ width, height, room, dark }: { width: number; height: number; room: DeskRoom; dark: boolean }) {
  const windowW = Math.max(110, Math.min(200, width * 0.29));
  const windowX = width * 0.67;
  const windowH = WALL_H - 34;
  const grain = Array.from({ length: 26 }, (_, index) => {
    const seed = hashSeed(`grain-${index}`);
    return { y: WALL_H + 10 + (seed % Math.max(1, height - WALL_H)), w: 0.6 + (seed % 3) * 0.4, o: 0.05 + (seed % 5) * 0.02 };
  });
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={room.wallTop} /><Stop offset="0.7" stopColor={room.wallMid} /><Stop offset="1" stopColor={room.wallBottom} />
          </LinearGradient>
          <Pattern id="dots" width={28} height={28} patternUnits="userSpaceOnUse"><Circle cx={14} cy={14} r={1.4} fill={room.dots} /></Pattern>
          <LinearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={room.wallShade} stopOpacity={0} /><Stop offset="1" stopColor={room.wallShade} />
          </LinearGradient>
          <LinearGradient id="woodShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={room.shadeTop} /><Stop offset="0.25" stopColor="#000" stopOpacity={0.05} />
            <Stop offset="0.5" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={room.shadeBottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={WALL_H + 24} fill="url(#wall)" />
        <Rect x={0} y={0} width={width} height={WALL_H + 24} fill="url(#dots)" />
        <Rect x={0} y={WALL_H - 64} width={width} height={64} fill="url(#wallShade)" />
        <Rect x={0} y={WALL_H} width={width} height={height - WALL_H} fill={room.wood} />
        {grain.map((line, index) => <Rect key={index} x={0} y={line.y} width={width} height={line.w} fill="#2a160a" opacity={line.o} />)}
        <Rect x={0} y={WALL_H} width={width} height={height - WALL_H} fill="url(#woodShade)" />
        <Rect x={0} y={WALL_H} width={width} height={7} fill={room.woodEdge} />
      </Svg>
      <View style={{ position: "absolute", left: windowX, top: -14, width: windowW, height: windowH, borderWidth: 12, borderTopWidth: 14,
        borderColor: room.frame, borderRadius: 4, overflow: "hidden", elevation: 6, backgroundColor: room.skyTop }}>
        <Svg width="100%" height="100%">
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
        </Svg>
        <View style={{ position: "absolute", top: 0, bottom: 0, left: "50%", marginLeft: -4, width: 8, backgroundColor: room.frame }} />
        <View style={{ position: "absolute", left: 0, right: 0, top: "44%", height: 8, backgroundColor: room.frame }} />
      </View>
      <View style={{ position: "absolute", top: WALL_H - 52, left: windowX - 12, width: windowW + 24, height: 15, borderRadius: 3,
        backgroundColor: room.frame, elevation: 4 }} />
    </View>
  );
}

const SPRITES = { readLeft, readRight, blink, wave, footLeft, footRight };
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
export function DeskPackageArt({ width, label }: { width: number; label: string }) {
  const u = width / 100;
  const height = width * (1527 / 1080);
  const th = 3.4 * u;
  return (
    <View style={{ width: width + th, height: height + th }} importantForAccessibility="no-hide-descendants">
      <View style={{ position: "absolute", left: th, top: th, width, height, borderRadius: 1.9 * u, backgroundColor: "#6e5232" }} />
      <View style={{ position: "absolute", left: 5 * u, top: height, width: 93.5 * u, height: th, backgroundColor: "#9f7547" }} />
      <View style={{ position: "absolute", left: width, top: 2.3 * u, width: th, height: 136.8 * u, backgroundColor: "#9f7547" }} />
      <View style={{ position: "absolute", left: 0, top: 0, width, height, borderRadius: 1.9 * u, overflow: "hidden", backgroundColor: "#b88a58",
        borderWidth: Math.max(1, 0.4 * u), borderColor: "rgba(0,0,0,0.16)" }}>
        <View style={{ position: "absolute", left: 57.7 * u, top: 0, width: 4.2 * u, height: "100%", backgroundColor: "#e8d8b2" }} />
        <View style={{ position: "absolute", left: 0, top: 80.8 * u, width: "100%", height: 4.2 * u, backgroundColor: "#e8d8b2" }} />
        <Svg width={22.7 * u} height={17.3 * u} style={{ position: "absolute", left: 48.5 * u, top: 74.2 * u }}>
          <Ellipse cx={5.8 * u} cy={8.65 * u} rx={5.8 * u * 0.62} ry={3.7 * u * 0.62} fill="#efe0bd" />
          <Ellipse cx={16.9 * u} cy={8.65 * u} rx={5.8 * u * 0.62} ry={3.7 * u * 0.62} fill="#efe0bd" />
        </Svg>
        <View style={{ position: "absolute", left: 11.5 * u, top: 28.8 * u, width: 58 * u, height: 22.7 * u, paddingLeft: 9.6 * u,
          paddingRight: 3.5 * u, justifyContent: "center", backgroundColor: "#fbf6ea", borderTopLeftRadius: 11 * u, borderBottomLeftRadius: 11 * u,
          transform: [{ rotate: "-8deg" }] }}>
          {/* Wider than the web tag, which clips its label: Android under-measures Caveat and a cut "Yeni de…" reads as a bug. */}
          <Text allowFontScaling={false} style={{ fontFamily: "Caveat_700Bold", fontSize: 8.8 * u, color: "#2a2118" }}>{label}</Text>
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
      backgroundColor: room.chip, transform: [{ rotate: "-0.6deg" }], elevation: 6 }}>
      <AppText style={{ color: room.chipInk }}>{message}</AppText>
      <Button label={action} variant="secondary" disabled={disabled} onPress={onAction} />
    </View>
  );
}

/** Web `desk-more`: the chip that brings the next page of notebooks onto the desk. */
export function DeskChip({ room, label, onPress, loading }: { room: DeskRoom; label: string; onPress: () => void; loading?: boolean }) {
  const { space, touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: loading }} disabled={loading} onPress={onPress}
      style={{ alignSelf: "center", minHeight: touchTargets.min, justifyContent: "center", paddingHorizontal: space.lg, borderRadius: 999,
        backgroundColor: room.chip, opacity: loading ? 0.6 : 1, elevation: 6 }}>
      <AppText variant="cardTitle" style={{ color: room.chipInk }}>{label}</AppText>
    </Pressable>
  );
}
