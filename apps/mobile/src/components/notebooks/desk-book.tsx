import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { MenuDotsIcon } from "@solar-icons/react-native/bold/menu-dots";
import type { NotebookSummaryDto } from "@mentor/types";
import { bookFace, deskBookPose } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BOOK_RATIO, NotebookBook } from "./notebook-book.js";
import type { DeskRoom } from "./desk-scene.js";

/**
 * One notebook lying on the desk (web `DeskNotebook`): tilted away at the desk's angle with its own
 * small spin, lifted while pressed, and — when it has just been made — dropped onto the wood from
 * above. Subject notebooks carry one ⋯ button for their menu; the mistake notebook has none.
 */
export function DeskBook({ item, width, room, dropping, held = false, still, onOpen, onMenu }: {
  item: NotebookSummaryDto; width: number; room: DeskRoom; dropping: boolean; held?: boolean; still: boolean;
  onOpen: () => void; onMenu: () => void;
}) {
  const t = useTranslations("notebooks");
  const { touchTargets } = useThemeTokens();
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
  // The tilt shortens the book on screen; the cell gives that height back so rows sit close, as on the web.
  return (
    // Held: just made, waiting for its form to close before it falls in.
    <View style={{ alignItems: "center", marginBottom: -height * 0.1, opacity: hidden ? 0 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("deskOpen", { details })}
        onPressIn={() => press(1)} onPressOut={() => press(0)} onPress={onOpen}>
        <Animated.View style={pose}>
          <NotebookBook face={face} cover={item.cover} kind={item.kind} pageCount={item.pageCount} width={width} room={room} />
        </Animated.View>
      </Pressable>
      {item.kind === "CUSTOM" ? (
        // Bottom-right of the cover: always shown on a phone, so it must not sit on the subject tape.
        <Pressable accessibilityRole="button" accessibilityLabel={t("deskMenu", { title: face.title })} onPress={onMenu}
          style={{ position: "absolute", right: 0, bottom: height * 0.11, width: touchTargets.min, height: touchTargets.min,
            alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 32, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.94)", boxShadow: "0px 3px 8px rgba(0,0,0,0.28)" }}>
            <MenuDotsIcon size={18} color={room.chipInk} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
