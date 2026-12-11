import { View } from "react-native";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import type { VisionBoardDoc } from "@mentor/types";
import { wallpaperGeometry } from "../../../lib/board-editor.js";
import { BoardStage, type BoardStageStatus } from "../board-stage.js";
import { boardFrames } from "../board-surface.js";

// The web export's paint (board-export.ts): the wall, the cord and the nail are objects, not theme.
const WALL = "#f0edec";
const CORD = "#8a6a45";
const NAIL = "#9a7440";
const RATIO = 1170 / 2532;
/** Drawn at a phone's width, then scaled down: Android keeps tiny text at a minimum size, which would swell it on a small board. */
const DRAW_WIDTH = 360;
const BEZEL = 4;

/** The wallpaper in a phone outline, `height` dp tall. */
export function WallpaperPreview({ doc, height }: { doc: VisionBoardDoc; height: number }) {
  const { palette } = useThemeTokens();
  const screen = height - 2 * BEZEL;
  return <View style={{ borderRadius: 22, borderWidth: BEZEL, borderColor: palette.main, overflow: "hidden" }}>
    <View style={{ width: screen * RATIO, height: screen, overflow: "hidden" }}>
      <View style={{ transformOrigin: "top left", transform: [{ scale: screen * RATIO / DRAW_WIDTH }] }}>
        <Wallpaper doc={doc} width={DRAW_WIDTH} />
      </View>
    </View>
  </View>;
}

/** The board hung on the wall from a nail, laid out at any width with the 1170×2532 wallpaper's proportions. */
export function Wallpaper({ doc, width, onStatusChange }: {
  doc: VisionBoardDoc;
  width: number;
  onStatusChange?: (status: BoardStageStatus) => void;
}) {
  const frame = boardFrames[doc.frame];
  const hang = wallpaperGeometry(width, frame.border + frame.mat);
  const { board } = hang;
  return <View collapsable={false} style={{ width, height: hang.height, backgroundColor: WALL, overflow: "hidden" }}>
    <Svg width={width} height={hang.height} style={{ position: "absolute" }}>
      <Defs>
        {/* Light from above, falling off before the board: an ellipse wider than the wall is tall. */}
        <RadialGradient id="light" cx={width / 2} cy={0} rx={width * 1.1} ry={hang.height * 0.45} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#ffffff" stopOpacity={0.75} />
          <Stop offset={0.7} stopColor="#ffffff" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={hang.height} fill="url(#light)" />
      <Path d={`M${hang.cordLeft.x} ${hang.cordLeft.y} L${hang.nail.x} ${hang.nail.y} L${hang.cordRight.x} ${hang.cordRight.y}`}
        fill="none" stroke={CORD} strokeWidth={width * 0.004} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={hang.nail.x} cy={hang.nail.y} r={width * 0.0115} fill={NAIL} />
    </Svg>
    <View style={{
      position: "absolute", left: board.x, top: board.y, width: board.width,
      boxShadow: `0px ${board.width * 0.048}px ${board.width * 0.084}px rgba(37, 73, 150, 0.24)`,
    }}>
      <BoardStage doc={doc} onStatusChange={onStatusChange} />
    </View>
  </View>;
}
