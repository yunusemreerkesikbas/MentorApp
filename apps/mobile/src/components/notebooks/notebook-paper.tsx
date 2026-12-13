import { memo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig } from "react-native-reanimated";
import Svg, { Defs, Ellipse, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import type { NotebookPaper as PaperKind } from "@mentor/types";

/** Web `--notebook-*`: a sheet is paper in both themes, and so is what is written on it. */
export const SHEET = { paper: "#fdfbf6", ink: "#26304a", heading: "#1f2433", soft: "#4a5068",
  rule: "rgba(37,73,150,0.14)", margin: "rgba(243,112,90,0.55)" } as const;
/** The coil's column, in percent of the sheet's width (web `SPIRAL_WIDTH`). */
const COIL = 7;
/** Web `RING_STEP` and `RING_TILE`: the wire keeps one gauge whatever the sheet's size. */
const STEP = 5.6;
const TILE = STEP * 3.2;

/** Web `LINE_STEP`, in percent of the sheet's width. */
const LINE = 3.4;

/**
 * Web `NotebookPageSurface` as a phone shows it: one sheet, rounded on its free side, wearing its own
 * coil, its lines under whatever lies on it. A new paper fades in over the old one.
 */
export function NotebookPaper({ width, height, paper = "plain", children }: { width: number; height: number; paper?: PaperKind; children: ReactNode }) {
  return (
    <View style={[{ width, height, backgroundColor: SHEET.paper, boxShadow: "0px 10px 18px rgba(40,22,8,0.35)" }, SHAPE]}>
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }, SHAPE]}>
        <LayoutAnimationConfig skipEntering>
          <Animated.View key={paper} entering={FadeIn.duration(240)} exiting={FadeOut.duration(240)} style={StyleSheet.absoluteFill}>
            <PaperLines width={width} height={height} paper={paper} />
          </Animated.View>
        </LayoutAnimationConfig>
        <Coil width={(width * COIL) / 100} height={height} />
        {children}
      </View>
    </View>
  );
}
const SHAPE = { borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 10, borderBottomRightRadius: 10 } as const;

/** Web `PAPERS`: ruled with its red margin, squared, dotted or plain. Also the picture of a choice in the paper panel. */
export const PaperLines = memo(function PaperLines({ width, height, paper, coil = true }: {
  width: number; height: number; paper: PaperKind; coil?: boolean;
}) {
  if (paper === "plain") return null;
  const step = (width * LINE) / 100;
  const left = coil ? (width * COIL) / 100 : 0;
  const count = (length: number) => Array.from({ length: Math.floor(length / step) }, (_, i) => (i + 1) * step);
  const rows = count(height);
  const columns = paper === "ruled" ? [] : count(width - left);
  const dots = paper === "dotted";
  const d = dots ? rows.flatMap(y => columns.map(x => `M${(left + x - step / 2).toFixed(1)} ${(y - step / 2).toFixed(1)}h0.01`)).join("")
    : rows.map(y => `M${left} ${y.toFixed(2)}H${width}`).join("") + columns.map(x => `M${(left + x).toFixed(2)} 0V${height}`).join("");
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Path d={d} fill="none" stroke={dots ? "rgba(37,73,150,0.3)" : SHEET.rule} strokeWidth={dots ? 1.8 : 1} strokeLinecap={dots ? "round" : "butt"} />
      {paper === "ruled" && coil ? <Path d={`M${left + width * 0.04} 0V${height}`} fill="none" stroke={SHEET.margin} strokeWidth={1} /> : null}
    </Svg>
  );
});

/** The front half of each turn rising out of its punched hole (web `SpiralBinding`, whose dash cuts the same arc). */
function Coil({ width, height }: { width: number; height: number }) {
  const rx = width * 0.46;
  const ry = TILE * 0.42;
  const arc = (cx: number, cy: number) => `M${cx - rx * 0.95} ${cy - ry * 0.32} A${rx} ${ry} 0 0 1 ${cx + rx * 0.95} ${cy - ry * 0.32}`;
  return (
    <Svg width={width} height={height} pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="wire" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1e222b" /><Stop offset="0.5" stopColor="#8b93a4" /><Stop offset="1" stopColor="#1e222b" />
        </LinearGradient>
        <RadialGradient id="hole" cx="35%" cy="35%" r="75%">
          <Stop offset="0" stopColor="#12161e" stopOpacity={0.32} /><Stop offset="1" stopColor="#12161e" stopOpacity={0.11} />
        </RadialGradient>
        <Pattern id="ring" width={width} height={TILE} patternUnits="userSpaceOnUse">
          <Path d={arc(width * 0.34, TILE / 2)} fill="none" stroke="url(#wire)" strokeWidth={STEP * 0.38} strokeLinecap="round" />
          <Path d={arc(width * 0.33, TILE / 2 - STEP * 0.22)} fill="none" stroke="#8b93a4" strokeOpacity={0.6} strokeWidth={STEP * 0.114} strokeLinecap="round" />
          <Ellipse cx={width * 0.7} cy={TILE / 2} rx={STEP * 0.62} ry={STEP * 0.62} fill="url(#hole)" />
        </Pattern>
      </Defs>
      <Rect width={width} height={height} fill="url(#ring)" />
    </Svg>
  );
}
