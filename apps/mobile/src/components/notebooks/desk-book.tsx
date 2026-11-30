import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { TrashBinMinimalisticIcon } from "@solar-icons/react-native/linear/trash-bin-minimalistic";
import type { NotebookSummaryDto } from "@mentor/types";
import { bookFace, bookThickness, deskBookPose } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BOOK_RATIO, NotebookBook } from "./notebook-book.js";
import type { DeskRoom } from "./desk-scene.js";

/**
 * One notebook lying on the desk (web `DeskNotebook`): tilted away at the desk's angle with its own
 * small spin, lifted while pressed, and — when it has just been made — dropped onto the wood from
 * above. Subject notebooks carry their edit and delete buttons; the mistake notebook has none.
 */
export function DeskBook({ item, width, room, dropping, held = false, still, onOpen, onEdit, onDelete }: {
  item: NotebookSummaryDto; width: number; room: DeskRoom; dropping: boolean; held?: boolean; still: boolean;
  onOpen: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const t = useTranslations("notebooks");
  const { palette, touchTargets } = useThemeTokens();
  const face = bookFace(item, t);
  const rest = deskBookPose(item.id, false);
  const up = deskBookPose(item.id, true);
  const lift = useSharedValue(0);
  const fall = useSharedValue(0);
  const height = width * BOOK_RATIO;
  // Shown only once the book has been lifted above the desk, so it never flashes at rest first.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!dropping || still) return setArmed(false);
    fall.value = -height * 1.6;
    // Lands a touch past the desk, then springs back up to rest (web drop bounce).
    fall.value = withSequence(withTiming(6, { duration: 560, easing: Easing.in(Easing.quad) }), withSpring(0, { damping: 9, stiffness: 220 }));
    setArmed(true);
  }, [dropping, still, fall, height]);
  const hidden = held || (dropping && !still && !armed);
  const pose = useAnimatedStyle(() => ({
    transform: [
      { translateY: fall.value - lift.value * 6 },
      { perspective: 1300 },
      { rotateX: `${rest.rotateX + (up.rotateX - rest.rotateX) * lift.value}deg` },
      { rotateZ: `${rest.rotateZ + (up.rotateZ - rest.rotateZ) * lift.value}deg` },
      { scale: 1 + lift.value * 0.03 },
    ],
  }));
  const press = (to: number) => { lift.value = still ? to : withTiming(to, { duration: 120 }); };
  const details = [face.title, face.meta, face.dueLabel].filter(Boolean).join(", ");
  const tool = { width: touchTargets.min, height: touchTargets.min, alignItems: "center" as const, justifyContent: "center" as const };
  // The tilt shortens the book on screen; the cell gives that height back so rows sit close, as on the web.
  const thickness = (bookThickness(item.pageCount) * width) / 100;
  return (
    // Held: just made, waiting for its form to close before it falls in.
    <View style={{ alignItems: "center", marginBottom: -height * 0.06, opacity: hidden ? 0 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("deskOpen", { details })}
        onPressIn={() => press(1)} onPressOut={() => press(0)} onPress={onOpen}>
        <Animated.View style={pose}>
          <View style={{ position: "absolute", left: thickness, top: height * 0.06, width, height: height * 0.98, borderRadius: 6,
            backgroundColor: "#1a0e05", opacity: room.shadow }} />
          <NotebookBook face={face} cover={item.cover} kind={item.kind} pageCount={item.pageCount} width={width} />
        </Animated.View>
      </Pressable>
      {item.kind === "CUSTOM" ? (
        // Bottom-right of the cover: always shown on a phone, so it must not sit on the subject tape.
        <View style={{ position: "absolute", right: -6, bottom: height * 0.12, flexDirection: "row", borderRadius: 999, backgroundColor: room.chip, elevation: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("deskEdit", { title: face.title })} onPress={onEdit} style={tool}>
            <Pen2Icon size={18} color={room.chipInk} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t("deskDelete", { title: face.title })} onPress={onDelete} style={tool}>
            <TrashBinMinimalisticIcon size={18} color={palette.danger} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
