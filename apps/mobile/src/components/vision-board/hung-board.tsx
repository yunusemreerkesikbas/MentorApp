import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import type { VisionBoardDoc } from "@mentor/types";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BoardStage } from "./board-stage.js";

// The wallpaper's cord and nail (board-export.ts); objects, like the wood frame, so not theme colours.
const CORD = "#8a6a45";
const NAIL = "#9a7440";

/**
 * The board hung from a nail on a patch of wall, as the web panel card shows it (web hung-board.tsx):
 * the cord meets the board 19% in from each side. ponytail: no sway; the web's swing is a later polish.
 */
export function HungBoard({ doc }: { doc: VisionBoardDoc }) {
  const { palette, radii } = useThemeTokens();
  return <View style={{ backgroundColor: palette.surfaceAlt, borderRadius: radii.card, paddingHorizontal: "7%", paddingTop: "4%", paddingBottom: "9%" }}>
    <Svg width="100%" style={{ aspectRatio: 100 / 20 }} viewBox="0 0 100 20" aria-hidden>
      <Path d="M19 20 L50 2 L81 20" fill="none" stroke={CORD} strokeWidth={0.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={50} cy={2} r={1.35} fill={NAIL} />
    </Svg>
    <View style={{ boxShadow: "0px 6px 14px rgba(37, 73, 150, 0.22)" }}>
      <BoardStage doc={doc} />
    </View>
  </View>;
}
