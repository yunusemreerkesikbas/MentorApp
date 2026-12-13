import { Image, type ImageSource } from "expo-image";
import { PixelRatio, Platform, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { STICKER_ART } from "@mentor/core/board-stickers";
import { lightThemeTokens } from "@mentor/ui/tokens";
import type { VisionBoardImageItem, VisionBoardItem, VisionBoardTextItem } from "@mentor/types";
import { fontFamilyFor } from "../../lib/fonts.js";
import { boardAssets } from "./board-assets.js";

const stickerColors: Record<string, string> = {
  "var(--color-star)": lightThemeTokens.star,
  "var(--color-streak)": lightThemeTokens.streak,
  "var(--color-chip)": lightThemeTokens.chip,
  "var(--color-accent)": lightThemeTokens.accent,
  "var(--color-danger)": lightThemeTokens.danger,
  "var(--color-success)": lightThemeTokens.success,
  "var(--color-main)": lightThemeTokens.main,
};

export type BoardAssetStatus = "ready" | "unavailable";

export function boardAssetSource(item: VisionBoardItem) {
  if (item.kind !== "sticker") return undefined;
  const art = STICKER_ART[item.asset];
  return art.kind === "image" ? boardAssets[art.src] : undefined;
}

export function boardFont(item: Pick<VisionBoardTextItem, "font" | "bold" | "italic">): TextStyle {
  const weight = item.bold ? "700" : "400";
  switch (item.font) {
    case "script":
    case "elegant":
      return { fontFamily: "Caveat_700Bold" };
    case "serif":
    case "classic":
    case "slab":
      return { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontWeight: weight };
    case "mono":
      return { fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace", fontWeight: weight };
    case "condensed":
    case "impact":
      return {
        fontFamily: Platform.OS === "ios" ? "AvenirNextCondensed" : "sans-serif-condensed",
        fontWeight: item.font === "impact" ? "900" : weight,
      };
    case "rounded":
      return { fontFamily: fontFamilyFor(item.bold ? "800" : "600") };
    case "heading":
      return { fontFamily: fontFamilyFor(item.bold ? "900" : "600") };
    default:
      return { fontFamily: fontFamilyFor(weight) };
  }
}

type TextHeight = (height: number) => void;
/** Far enough past both ends that no note is ever cut to its box while it is measured. */
const FREE = 5_000;

function TextArt({ item, scale, onHeight }: { item: VisionBoardTextItem; scale: number; onHeight?: TextHeight }) {
  const bg = item.background;
  // Whole pixels: Android measures words in the exact width but breaks them in the rounded one, and the last line is then cut off.
  const padding = PixelRatio.roundToNearestPixel((bg?.padding ?? 0) * scale);
  const width = PixelRatio.roundToNearestPixel(item.width * scale);
  // It also measures a line a touch shorter than it breaks it. Words without a plate take the whole width; on a plate that
  // hugs them every line ends in a space, which is that touch (an unbreakable one before a new line: others are not counted).
  const words = bg ? `${item.text.replace(/\n/g, "\u00a0\n")} ` : item.text;
  return (
    // A row, so the plate gives way by `flexShrink`: held back by `maxWidth` its words are measured as one long line.
    <View style={{
      width, ...(onHeight ? { position: "absolute", left: 0, top: -FREE, bottom: -FREE } : { flex: 1 }), flexDirection: "row", alignItems: "center",
      justifyContent: item.align === "left" ? "flex-start" : item.align === "right" ? "flex-end" : "center",
    }}>
      <View onLayout={onHeight && (event => onHeight(event.nativeEvent.layout.height / scale))}
        style={{ flexShrink: 1, flexGrow: bg ? 0 : 1, maxHeight: "100%", paddingHorizontal: padding, paddingVertical: padding * 0.6 }}>
        {bg && <View style={[StyleSheet.absoluteFill, {
          backgroundColor: bg.color, opacity: bg.opacity, borderRadius: bg.radius * scale,
        }]} />}
        <Text allowFontScaling={false} adjustsFontSizeToFit={!onHeight} style={{
          ...boardFont(item), fontStyle: item.italic ? "italic" : "normal",
          fontSize: item.size * scale, color: item.color, textAlign: item.align,
          lineHeight: item.size * item.lineHeight * scale, letterSpacing: item.letterSpacing * scale,
          includeFontPadding: false, maxHeight: onHeight ? undefined : Math.max(1, item.height * scale - padding * 1.2),
        }}>{words}</Text>
      </View>
    </View>
  );
}

function photoFrame(frame: VisionBoardImageItem["frame"], scale: number): ViewStyle {
  switch (frame) {
    case "polaroid":
      return { backgroundColor: "#fff", padding: 14 * scale, paddingBottom: 52 * scale };
    case "white":
      return { backgroundColor: "#fff", padding: 12 * scale };
    case "rounded":
      return { borderRadius: 28 * scale, overflow: "hidden" };
    default:
      return {};
  }
}

export function BoardItemArt({ item, scale, source, onAssetStatus, onTextHeight }: {
  item: VisionBoardItem;
  scale: number;
  source?: ImageSource | number;
  onAssetStatus?: (status: BoardAssetStatus) => void;
  /**
   * For a notebook's note: its letters keep their size and the plate hugs them, running past the box
   * when they must, as on the web. Called with the height they take, in canvas units.
   */
  onTextHeight?: TextHeight;
}) {
  if (item.kind === "text") return <TextArt item={item} scale={scale} onHeight={onTextHeight} />;
  const art = item.kind === "sticker" ? STICKER_ART[item.asset] : null;
  if (art?.kind === "path") {
    return <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Path d={art.path} fill={stickerColors[art.fill] ?? art.fill} fillRule={art.fillRule} />
    </Svg>;
  }
  const image = source ? <Image source={source} style={{ flex: 1 }}
    contentFit={item.kind === "image" ? "cover" : "contain"}
    cachePolicy={item.kind === "image" ? "none" : undefined}
    onDisplay={() => onAssetStatus?.("ready")}
    onError={() => onAssetStatus?.("unavailable")} /> : null;
  if (item.kind !== "image") return image;
  return (
    <View style={[{ flex: 1 }, photoFrame(item.frame, scale)]}>
      {image ?? <View style={{ flex: 1, backgroundColor: "#dad9d5" }} />}
      {item.frame === "tape" && <View style={{
        position: "absolute", top: -16 * scale, left: "50%",
        width: 120 * scale, height: 38 * scale, marginLeft: -60 * scale,
        transform: [{ rotate: "-4deg" }], backgroundColor: "rgba(255, 236, 179, 0.72)",
      }} />}
    </View>
  );
}
