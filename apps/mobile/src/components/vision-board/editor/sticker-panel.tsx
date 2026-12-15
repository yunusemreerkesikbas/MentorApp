import { DragSource, type DragSourceHandlers } from "./drag-source.js";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { STICKER_GROUPS, type StickerGroupId } from "@mentor/core/board-stickers";
import type { VisionBoardStickerItem, VisionSticker } from "@mentor/types";
import { Chip } from "../../ui/index.js";
import type { TranslationCatalog } from "../../../i18n/tr.ts";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { BoardItemArt, boardAssetSource } from "../board-item.js";

type Key = keyof TranslationCatalog["visionBoard"];
export const TILE = 56;

export function stickerLabelKey(asset: VisionSticker): Key {
  return (asset.startsWith("MASCOT_") ? "career_" + asset.slice(7) : "sticker_" + asset.toLowerCase()) as Key;
}

/** The sticker as it looks on the board, drawn into a 0..100 box. */
export function StickerArt({ asset }: { asset: VisionSticker }) {
  const item: VisionBoardStickerItem = { id: asset, kind: "sticker", asset, x: 0, y: 0, width: 100, height: 100, rotation: 0, opacity: 1, z: 0 };
  return <BoardItemArt item={item} scale={TILE / 100} source={boardAssetSource(item)} />;
}

/**
 * One group at a time behind a chip row: the whole set is ~80 tiles, too long for a half-screen
 * panel. A tap places the sticker on a free spot and selects it.
 */
export function StickerPanel({ onPick, drag }: { drag?: (asset: VisionSticker) => DragSourceHandlers; onPick: (asset: VisionSticker) => void }) {
  const t = useTranslations("visionBoard");
  const { palette, radii, space } = useThemeTokens();
  const [group, setGroup] = useState<StickerGroupId>("puhu");
  const stickers = STICKER_GROUPS.find(g => g.id === group)?.stickers ?? [];
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}
      style={{ marginHorizontal: -space.xl }}>
      <View style={{ width: space.xl - space.sm }} />
      {STICKER_GROUPS.map(g => <Chip key={g.id} label={t(`group_${g.id}`)} selected={g.id === group} onPress={() => setGroup(g.id)} />)}
      <View style={{ width: space.xl - space.sm }} />
    </ScrollView>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.md }}>
      {stickers.map(asset => {
        const tile = <Pressable key={asset} accessibilityRole="button" accessibilityLabel={t(stickerLabelKey(asset))}
        onPress={() => onPick(asset)}
        style={({ pressed }) => ({
          width: TILE + space.sm, height: TILE + space.sm, padding: space.xs, borderRadius: radii.inner,
          backgroundColor: pressed ? palette.playSelected : palette.bg,
        })}>
        <StickerArt asset={asset} />
      </Pressable>;
        return drag ? <DragSource key={asset} drag={drag(asset)}>{tile}</DragSource> : tile;
      })}
      {/* Keeps the last row's tiles left-aligned under space-between. */}
      {Array.from({ length: (5 - (stickers.length % 5)) % 5 }, (_, i) => <View key={i} style={{ width: TILE + space.sm }} />)}
    </View>
  </>;
}
