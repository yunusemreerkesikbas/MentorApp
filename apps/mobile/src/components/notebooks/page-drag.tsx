import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraAddIcon } from "@solar-icons/react-native/linear/camera-add";
import { GalleryAddIcon } from "@solar-icons/react-native/linear/gallery-add";
import { TextSquareIcon } from "@solar-icons/react-native/linear/text-square";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import type { VisionSticker } from "@mentor/types";
import { contains, positionOnPaper, type Bounds } from "../../lib/notebook-drag.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import { StickerArt, TILE } from "../vision-board/editor/sticker-panel.js";
import type { DragSourceHandlers } from "../vision-board/editor/drag-source.js";

type Asset = VisionSticker | "note" | "gallery" | "camera";
export type DropPosition = (item: Pick<Bounds, "width" | "height">) => { x: number; y: number } | null;
type Drop = (asset: Asset, position: DropPosition) => void;

export function usePageDrag(drop: Drop, remove: (id: string) => void) {
  const latest = useRef({ drop, remove });
  useLayoutEffect(() => { latest.current = { drop, remove }; });
  const paper = useRef<ComponentRef<typeof View>>(null);
  const target = useRef<ComponentRef<typeof View>>(null);
  const overlay = useRef<ComponentRef<typeof View>>(null);
  const bounds = useRef<Bounds | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const finger = useSharedValue({ x: 0, y: 0 });
  const origin = useSharedValue({ x: 0, y: 0 });
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: finger.get().x - origin.get().x - TILE / 2 }, { translateY: finger.get().y - origin.get().y - TILE / 2 }],
  }));
  const [source] = useState(() => (item: Asset): DragSourceHandlers => ({
    start(x, y) {
      overlay.current?.measureInWindow((x, y) => origin.set({ x, y }));
      finger.set({ x, y });
      setAsset(item);
      haptics.selection();
    },
    move(x, y) { finger.set({ x, y }); },
    end(x, y, canceled) {
      setAsset(null);
      if (canceled) return;
      const page = paper.current;
      page?.measureInWindow((left, top, width, height) => {
        if (page !== paper.current) return;
        latest.current.drop(item, size => positionOnPaper({ x: left, y: top, width, height }, size, x, y));
      });
    },
  }));
  const [noteDrag] = useState(() => source("note"));
  const dragTarget = {
    start() {
      bounds.current = null;
      setDragging(true);
      target.current?.measureInWindow((x, y, width, height) => { bounds.current = { x, y, width, height }; });
    },
    move(x: number, y: number) { setOver(contains(bounds.current, x, y)); },
    end(id: string, x: number, y: number, canceled: boolean) {
      setDragging(false);
      setOver(false);
      if (canceled || !contains(bounds.current, x, y)) return false;
      haptics.selection();
      latest.current.remove(id);
      return true;
    },
  };
  const t = useTranslations("notebooks");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const ink = over ? palette.surface : palette.danger;
  const Preview = asset === "camera" ? CameraAddIcon : asset === "gallery" ? GalleryAddIcon : TextSquareIcon;
  const layer = <View pointerEvents="none" collapsable={false} ref={overlay} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: "absolute", inset: 0, zIndex: 10, elevation: 10, alignItems: "center", justifyContent: "flex-end" }}>
    <View ref={target} collapsable={false} style={{ opacity: dragging ? 1 : 0, flexDirection: "row", alignItems: "center", justifyContent: "center",
      marginBottom: insets.bottom + space.sm, minHeight: touchTargets.comfortable + space.sm, gap: space.sm, paddingHorizontal: space.xl,
      borderRadius: radii.button, borderWidth: 2, borderColor: palette.danger, backgroundColor: over ? palette.danger : palette.surface }}>
      <TrashBinTrashIcon size={22} color={ink} />
      <AppText style={{ color: ink }}>{t("toolRemove")}</AppText>
    </View>
    {asset ? <Animated.View style={[{ position: "absolute", top: 0, left: 0, width: TILE, height: TILE }, motion]}>
      {asset === "note" || asset === "gallery" || asset === "camera" ? <Preview size={TILE} color={palette.ctaPlayBg} /> : <StickerArt asset={asset} />}
    </Animated.View> : null}
  </View>;
  return { source, noteDrag, paper, dragTarget, layer };
}
