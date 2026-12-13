import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { Image } from "expo-image";
import Svg, { Defs, Ellipse, LinearGradient, Path, Pattern, Polygon, Rect, Stop } from "react-native-svg";
import type { NotebookCoverStyle } from "@mentor/types";
import { notebookArt } from "../../lib/notebook-art.js";
import { bookThickness, shadeHex, tapeColor, type bookFace } from "../../lib/notebooks-view.js";

/** Web `COVER_COLORS`: the cover is the student's own colour, the same in both themes. */
export const COVER_HEX: Record<NotebookCoverStyle["color"], string> = {
  navy: "#33415c", plum: "#5a3550", forest: "#2f4a3c", sand: "#c9b28f", slate: "#5b6472", ink: "#22262e",
};
/** Where the due tabs stick out of the page block, in percent of the book's width (web `TAB_TOPS`). */
const TAB_TOPS = [22.3, 43.1, 63.8, 84.6, 105.4] as const;
/** One page of the notebook's own canvas (1080 × 1527). */
export const BOOK_RATIO = 1527 / 1080;
/**
 * How much of the page block's thickness shows beside and below the cover. The web turns real 3D
 * faces; at the desk's tilt they leave a sliver on the right and this much at the foot.
 */
export const BOOK_EDGE = { side: 0.2, foot: 0.67 } as const;
/** Web `.nb-book-shadow`: a tight line where the book touches the desk and a broad soft one. `u` is a hundredth of its width. */
export function bookShadow(u: number, { shadow, shadowStrength }: { shadow: string; shadowStrength: number }) {
  return `${1.6 * u}px ${2.2 * u}px ${4.4 * u}px rgba(${shadow},${shadowStrength * 1.1}), ${6.5 * u}px ${9 * u}px ${18 * u}px ${1.5 * u}px rgba(${shadow},${shadowStrength * 0.8})`;
}
const PAPER = "#fbf6ea";
const HAND = "Caveat_700Bold";

/**
 * A closed notebook as an object, the mobile drawing of web `NotebookBook`: boards, a page block
 * with thickness, the wire coil, the cover with its label, subject tape, sticky due note, due tabs
 * and the mistake notebook's ribbon. Everything is sized from `width`, the way the web sizes it in
 * container units. The printing is part of the drawing, so it does not follow the system font
 * scale; the control that holds the book carries the readable label.
 */
export function NotebookBook({ face, cover, kind, pageCount, width, room, upright }: {
  face: ReturnType<typeof bookFace>;
  cover: NotebookCoverStyle;
  kind: string;
  pageCount: number;
  width: number;
  /** The scene it lies in: its shadow. Without one the book casts none. */
  room?: { shadow: string; shadowStrength: number };
  /** Held up to the reader instead of lying at the desk's tilt: its foot turns out of sight. */
  upright?: boolean;
}) {
  const u = width / 100;
  const height = width * BOOK_RATIO;
  const hex = COVER_HEX[cover.color];
  const board = shadeHex(hex, -0.35);
  const th = bookThickness(pageCount) * u;
  const side = th * BOOK_EDGE.side;
  const foot = th * (upright ? 0.1 : BOOK_EDGE.foot);
  const printed = kind === "MISTAKE";
  const art = (size: number, style: TextStyle): TextStyle => ({ fontSize: size * u, ...style });
  return (
    <View style={{ width: width + side, height: height + foot }} importantForAccessibility="no-hide-descendants">
      <View style={{ position: "absolute", left: side, top: foot, width, height, backgroundColor: board, boxShadow: room && bookShadow(u, room),
        borderTopLeftRadius: 1.15 * u, borderBottomLeftRadius: 1.15 * u, borderTopRightRadius: 3.85 * u, borderBottomRightRadius: 3.85 * u }} />
      <PageEdge left={5 * u} top={height} width={93.5 * u} height={foot} horizontal board={board} />
      <PageEdge left={width} top={2.3 * u} width={side} height={136.8 * u} board={board} />
      {TAB_TOPS.slice(0, face.tabs).map((top, index) => (
        <View key={top} style={{ position: "absolute", left: 95.4 * u + side, top: top * u, width: 9.2 * u, height: 11.9 * u,
          borderTopRightRadius: 2.3 * u, borderBottomRightRadius: 2.3 * u, backgroundColor: TAPE[index] }} />
      ))}
      {printed ? (
        <Svg width={4.6 * u} height={28.8 * u} viewBox="0 0 10 50" preserveAspectRatio="none"
          style={{ position: "absolute", left: 71.5 * u, top: 134.6 * u, transform: [{ rotate: "7deg" }] }}>
          <Defs><LinearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8a2620" /><Stop offset="0.5" stopColor="#c64a3c" /><Stop offset="1" stopColor="#8a2620" />
          </LinearGradient></Defs>
          <Polygon points="0,0 10,0 10,50 5,43 0,50" fill="url(#ribbon)" />
        </Svg>
      ) : null}
      <View style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden", backgroundColor: hex,
        borderTopLeftRadius: 1.15 * u, borderBottomLeftRadius: 1.15 * u, borderTopRightRadius: 4.2 * u, borderBottomRightRadius: 4.2 * u,
        borderWidth: Math.max(1, 0.4 * u), borderColor: "rgba(0,0,0,0.2)" }}>
        <Image source={notebookArt.cover[cover.material]} contentFit="fill" style={StyleSheet.absoluteFill} />
        {face.tape ? (
          <View style={{ position: "absolute", left: 63.5 * u, top: 7.7 * u, width: 46.2 * u, height: 10.8 * u, overflow: "hidden",
            alignItems: "center", justifyContent: "center", backgroundColor: tapeColor(face.tape.key), transform: [{ rotate: "32deg" }] }}>
            {/* Wider than the tape, like the web's: a long name runs off both ends instead of losing a word. */}
            <Text allowFontScaling={false} numberOfLines={1} style={art(6.2, { width: 90 * u, textAlign: "center", fontFamily: HAND, color: "#1d2433" })}>{face.tape.name}</Text>
          </View>
        ) : null}
        <View style={{ position: "absolute", left: 17.7 * u, top: 24.2 * u, width: 72.3 * u, paddingTop: 5.4 * u, paddingHorizontal: 5.8 * u,
          paddingBottom: 4.6 * u, borderRadius: 2.7 * u, backgroundColor: PAPER,
          boxShadow: `0px ${0.4 * u}px 0px rgba(0,0,0,0.12), 0px ${2.3 * u}px ${5 * u}px rgba(0,0,0,0.22)` }}>
          <Text allowFontScaling={false} numberOfLines={4} style={printed
            ? art(10, { fontFamily: "Fraunces_Notebook", lineHeight: 10.6 * u, letterSpacing: -0.1 * u, color: "#1f2433" })
            : art(12.3, { fontFamily: HAND, lineHeight: 12 * u, paddingBottom: 2.4 * u, marginBottom: -2.4 * u, color: "#22283a" })}>{face.title}</Text>
          {width >= 190 ? <Text allowFontScaling={false} numberOfLines={1}
            style={art(5.2, { fontFamily: "Nunito_800ExtraBold", marginTop: 2.7 * u, color: "#6a5f4f" })}>{face.meta}</Text> : null}
        </View>
        {face.dueLabel ? (
          <View style={{ position: "absolute", left: 48.1 * u, top: 83.1 * u, width: 39.6 * u, minHeight: 33.8 * u, padding: 4.4 * u,
            borderBottomRightRadius: 4.2 * u, experimental_backgroundImage: "linear-gradient(172deg, #ffeb94, #ffd659)", transform: [{ rotate: "-5deg" }],
            boxShadow: `0px ${3.5 * u}px ${4.2 * u}px ${-2.3 * u}px rgba(0,0,0,0.5)` }}>
            <Text allowFontScaling={false} style={art(8.8, { fontFamily: HAND, lineHeight: 9 * u, color: "#3b2f12" })}>{face.dueLabel}</Text>
          </View>
        ) : null}
      </View>
      <Svg viewBox="0 0 56 704" preserveAspectRatio="none" width={10.8 * u} height={135.4 * u}
        style={{ position: "absolute", left: -4.2 * u, top: 3.1 * u }}>
        <Defs>
          <LinearGradient id="wire" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1e222b" /><Stop offset="0.55" stopColor="#a7afc0" /><Stop offset="1" stopColor="#2a2f3a" />
          </LinearGradient>
          <Pattern id="ring" width={56} height={30} patternUnits="userSpaceOnUse">
            <Ellipse cx={38} cy={16} rx={5.5} ry={4} fill="#0b0d13" opacity={0.62} />
            <Path d="M38 18 C 24 19, 7 17, 6 12 C 5 7, 24 6, 38 14" fill="none" stroke="url(#wire)" strokeWidth={3.6} strokeLinecap="round" />
          </Pattern>
        </Defs>
        <Rect width={56} height={704} fill="url(#ring)" />
      </Svg>
    </View>
  );
}

const TAPE = ["#8fbef0", "#9fd6ad", "#f0aab3", "#f0cd8c", "#c3b5f2"] as const;

/** The page block seen side-on: paper between two boards, with the sheets drawn as fine lines. */
function PageEdge({ left, top, width, height, horizontal, board }: {
  left: number; top: number; width: number; height: number; horizontal?: boolean; board: string;
}) {
  if (height <= 0 || width <= 0) return null;
  const across = horizontal ? height : width;
  const lines = Math.max(2, Math.floor(across / 2));
  return (
    <View style={{ position: "absolute", left, top, width, height, backgroundColor: "#ece3cf",
      ...(horizontal ? { borderBottomWidth: 1, borderBottomColor: board } : { borderRightWidth: 1, borderRightColor: board }) }}>
      <Svg width="100%" height="100%">
        {Array.from({ length: lines }, (_, index) => {
          const at = ((index + 1) / (lines + 1)) * 100 + "%";
          return horizontal
            ? <Rect key={index} x={0} y={at} width="100%" height={0.6} fill="#6e5a3c" opacity={0.22} />
            : <Rect key={index} x={at} y={0} width={0.6} height="100%" fill="#6e5a3c" opacity={0.22} />;
        })}
      </Svg>
    </View>
  );
}
