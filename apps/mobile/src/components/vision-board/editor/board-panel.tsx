import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { BOARD_COLORS, COLOR_NAMES } from "@mentor/core/board-palettes";
import { VISION_BOARD_FRAMES, VISION_BOARD_TEXTURES, type VisionBoardDoc, type VisionBoardItem } from "@mentor/types";
import { AppText } from "../../ui/index.js";
import type { TranslationCatalog } from "../../../i18n/tr.ts";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { BoardItemArt, boardAssetSource } from "../board-item.js";
import { boardFrames, BoardSurface } from "../board-surface.js";
import { useAuth } from "../../../providers/auth-provider.js";
import { stickerLabelKey } from "./sticker-panel.js";

type Key = keyof TranslationCatalog["visionBoard"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { space } = useThemeTokens();
  return <View style={{ gap: space.sm }}>
    <AppText variant="caption" tone="secondary" accessibilityRole="header">{title}</AppText>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>
  </View>;
}

/** A picture tile with the 2 dp play-blue ring when it is the board's current choice. */
function Tile({ label, selected, onPress, width = 64, children }: {
  label: string; selected: boolean; onPress: () => void; width?: number; children: ReactNode;
}) {
  const { palette, radii, space } = useThemeTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => ({ width, gap: space.xs, alignItems: "center", opacity: pressed ? 0.75 : 1 })}>
    <View style={{ width, height: 44, padding: 3, borderRadius: radii.inner, borderWidth: 2,
      borderColor: selected ? palette.ctaPlayBg : palette.border }}>
      <View style={{ flex: 1, borderRadius: radii.inner - 5, overflow: "hidden" }}>{children}</View>
    </View>
    <AppText variant="micro" tone="secondary" numberOfLines={1}>{label}</AppText>
  </Pressable>;
}

function layerLabel(item: VisionBoardItem, t: (key: Key) => string) {
  if (item.kind === "text") return item.text;
  return item.kind === "image" ? t("photos") : t(stickerLabelKey(item.asset));
}

function LayerThumb({ item }: { item: VisionBoardItem }) {
  const { palette } = useThemeTokens();
  const { mediaImageSource } = useAuth();
  const source = item.kind === "image" ? mediaImageSource(item.url) : boardAssetSource(item);
  return <View style={{ width: 40, height: 40, borderRadius: 8, overflow: "hidden", backgroundColor: palette.bg,
    alignItems: "center", justifyContent: "center" }}>
    {item.kind === "text"
      ? <AppText variant="cardTitle" tone="secondary">T</AppText>
      : <View style={{ width: 36, height: 36 }}><BoardItemArt item={item} scale={0.1} source={source} /></View>}
  </View>;
}

/** Frame, texture, plain colour and the layer list (top first, so a covered item stays reachable). */
export function BoardPanel({ doc, selectedId, onFrame, onBackground, onSelect }: {
  doc: VisionBoardDoc;
  selectedId: string | null;
  onFrame: (frame: VisionBoardDoc["frame"]) => void;
  onBackground: (background: VisionBoardDoc["background"]) => void;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const layers = [...doc.items].sort((a, b) => b.z - a.z);
  return <>
    <Section title={t("frame")}>
      {VISION_BOARD_FRAMES.map(frame => <Tile key={frame} label={t(`frame_${frame}`)} selected={doc.frame === frame} onPress={() => onFrame(frame)}>
        <View style={{ flex: 1, backgroundColor: boardFrames[frame].rim, padding: frame === "none" ? 0 : 4 }}>
          <View style={{ flex: 1, backgroundColor: frame === "none" ? palette.surfaceAlt : boardFrames[frame].matColor, padding: frame === "none" ? 0 : 3 }}>
            <View style={{ flex: 1 }}><BoardSurface background={doc.background} /></View>
          </View>
        </View>
      </Tile>)}
    </Section>
    <Section title={t("texture")}>
      {VISION_BOARD_TEXTURES.map(value => <Tile key={value} label={t(`texture_${value}`)}
        selected={doc.background.kind === "texture" && doc.background.value === value}
        onPress={() => onBackground({ kind: "texture", value })}>
        <BoardSurface background={{ kind: "texture", value }} />
      </Tile>)}
    </Section>
    <Section title={t("colors")}>
      {BOARD_COLORS.map(color => {
        const selected = doc.background.kind === "color" && doc.background.value === color;
        return <Pressable key={color} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={t(`color_name_${COLOR_NAMES[color]}` as Key)} onPress={() => onBackground({ kind: "color", value: color })}
          style={{ width: touchTargets.min, height: touchTargets.min, padding: 3, borderRadius: radii.pill, borderWidth: 2,
            borderColor: selected ? palette.ctaPlayBg : "transparent" }}>
          <View style={{ flex: 1, borderRadius: radii.pill, backgroundColor: color, borderWidth: 1, borderColor: palette.border }} />
        </Pressable>;
      })}
    </Section>
    <View style={{ gap: space.xs }}>
      <AppText variant="caption" tone="secondary" accessibilityRole="header">{t("layers")}</AppText>
      {layers.map(item => {
        const selected = item.id === selectedId;
        return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={layerLabel(item, t)}
          onPress={() => onSelect(item.id)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: touchTargets.comfortable,
            paddingHorizontal: space.sm, borderRadius: radii.inner, borderWidth: 2,
            borderColor: selected ? palette.ctaPlayBg : "transparent",
            backgroundColor: selected ? palette.playSelected : pressed ? palette.surfaceAlt : "transparent" })}>
          <LayerThumb item={item} />
          <AppText numberOfLines={1} style={{ flex: 1 }}>{layerLabel(item, t)}</AppText>
        </Pressable>;
      })}
    </View>
  </>;
}
