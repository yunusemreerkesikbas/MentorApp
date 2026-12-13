import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptics } from "../../lib/haptics.js";
import { cardShadow } from "../../lib/layout.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { PRESS_DURATION_MS, PROGRESS_DURATION_MS } from "../../lib/sheet-motion.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DraggableSheet } from "../ui/draggable-sheet.js";
import { EASE_OUT } from "../ui/motion.js";
import { AppText } from "../ui/text.js";

/** The web's `--play-radius`: ledges, bubbles and the mood row. */
export const PLAY_RADIUS = 16;

/** A panel card (`PANEL_CARD`): solid surface, hairline border, 20dp radius, soft blue lift. */
export function PanelCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette, radii } = useThemeTokens();
  return (
    <View
      style={[
        styles.card,
        cardShadow,
        { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radii.card },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A card's heading (`PANEL_CARD_TITLE`): 16 / 800. */
export function PanelCardTitle({ children }: { children: ReactNode }) {
  return (
    <AppText accessibilityRole="header" style={styles.cardTitle}>
      {children}
    </AppText>
  );
}

/** The panel's 12dp progress bar: sky blue on the play track, green once complete. */
export function ProgressLine({
  value,
  max,
  complete = false,
  label,
}: {
  value: number;
  max: number;
  complete?: boolean;
  label: string;
}) {
  const { palette } = useThemeTokens();
  const reduced = useReducedMotion();
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const [trackWidth, setTrackWidth] = useState(0);
  const fillWidth = useSharedValue(0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = trackWidth * ratio;
    fillWidth.set(
      reduced ? target : withTiming(target, { duration: PROGRESS_DURATION_MS, easing: EASE_OUT }),
    );
  }, [fillWidth, ratio, reduced, trackWidth]);

  const fillStyle = useAnimatedStyle(() => ({
    width: fillWidth.get(),
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
      onLayout={(event) => {
        const measured = event.nativeEvent.layout.width;
        if (measured > 0 && measured !== trackWidth) {
          setTrackWidth(measured);
          fillWidth.set(measured * ratio);
        }
      }}
      style={[styles.track, { backgroundColor: palette.playTrack }]}
    >
      {ratio > 0 ? (
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: complete ? palette.success : palette.ctaPlayBg },
            fillStyle,
          ]}
        >
          <View style={styles.shine} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * The play ledge (`LEDGE`): the one big action on a card. Filled sky blue with a 4dp edge, or
 * outlined when the day is already done. The label is passed as children so it can carry an icon,
 * a title that truncates and a suffix that does not.
 */
export function LedgeButton({
  children,
  onPress,
  variant = "filled",
  accessibilityLabel,
}: {
  children: (ink: string) => ReactNode;
  onPress: () => void;
  variant?: "filled" | "outline";
  accessibilityLabel: string;
}) {
  const { palette } = useThemeTokens();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const depressY = useSharedValue(0);
  const filled = variant === "filled";
  const ink = filled ? palette.ctaPlayInk : palette.playSelectedInk;
  const edge = filled ? palette.ctaPlayEdge : palette.playLine;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: depressY.get() }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      pressRetentionOffset={16}
      onPressIn={() => {
        setPressed(true);
        haptics.lightImpact();
        depressY.set(
          reduced ? 2 : withTiming(2, { duration: PRESS_DURATION_MS, easing: EASE_OUT }),
        );
      }}
      onPressOut={() => {
        setPressed(false);
        depressY.set(
          reduced ? 0 : withTiming(0, { duration: PRESS_DURATION_MS, easing: EASE_OUT }),
        );
      }}
      onPress={onPress}
    >
      <Animated.View
        style={[
          styles.ledge,
          {
            backgroundColor: filled ? palette.ctaPlayBg : palette.surface,
            borderColor: edge,
            borderWidth: filled ? 0 : 2,
            borderBottomWidth: pressed ? 2 : filled ? 4 : 6,
          },
          animatedStyle,
        ]}
      >
        {children(ink)}
      </Animated.View>
    </Pressable>
  );
}

export interface SheetAction {
  label: string;
  onPress: () => void;
  /** "danger" draws the label in the danger colour (e.g. "Sil"). */
  tone?: "danger";
  Icon?: ComponentType<{ size: number; color: string }>;
}

/**
 * The app's bottom sheet: a solid surface with 28dp top corners over a scrim (DESIGN.md §5 solid
 * overlays). Supports spring open, drag-to-dismiss, scrim tap, and system back dismissal.
 */
export function BottomSheet({
  visible,
  onClose,
  closeLabel,
  onDismiss,
  scrollable = false,
  dragHandleOnly = false,
  header,
  sheetStyle,
  bodyContentStyle,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** What the scrim says to a screen reader. */
  closeLabel: string;
  onDismiss?: () => void;
  scrollable?: boolean;
  dragHandleOnly?: boolean;
  header?: ReactNode;
  sheetStyle?: StyleProp<ViewStyle>;
  bodyContentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <DraggableSheet
      visible={visible}
      onClose={onClose}
      closeLabel={closeLabel}
      onDismiss={onDismiss}
      scrollable={scrollable}
      dragHandleOnly={dragHandleOnly}
      header={header}
      sheetStyle={[styles.sheet, sheetStyle]}
      bodyContentStyle={bodyContentStyle}
    >
      {children}
    </DraggableSheet>
  );
}

/**
 * A small sheet of actions, used where the web opens a popover menu on a path node. Actions often
 * open another sheet or dialog, so on iOS they run once this one has closed.
 */
export function ActionSheet({
  title,
  actions,
  onClose,
  onDismiss,
}: {
  title: string | null;
  actions: SheetAction[];
  onClose: () => void;
  /** iOS only: the sheet has finished closing, so the next modal may open (`createDismissQueue`). */
  onDismiss?: () => void;
}) {
  const { palette } = useThemeTokens();
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));

  return (
    <BottomSheet visible={title !== null} onClose={onClose} closeLabel={title ?? ""}
      onDismiss={() => { dismiss.flush(); onDismiss?.(); }}>
      <AppText numberOfLines={2} style={styles.sheetTitle}>
        {title}
      </AppText>
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          onPress={() => {
            haptics.selection();
            onClose();
            dismiss.queue(action.onPress);
          }}
          style={({ pressed }) => [
            styles.sheetAction,
            { backgroundColor: pressed ? palette.surfaceHover : palette.surfaceAlt },
          ]}
        >
          {action.Icon ? <action.Icon size={22} color={action.tone === "danger" ? palette.danger : palette.main} /> : null}
          <AppText
            tone={action.tone === "danger" ? "danger" : "main"}
            style={styles.sheetActionLabel}
          >
            {action.label}
          </AppText>
        </Pressable>
      ))}
    </BottomSheet>
  );
}

/**
 * Titled sheet with a grab handle, centred title, scrolling body and optional pinned footer.
 * Draggable from handle/header and from the body
 * when scrolled to the top (`scrollY <= 1`).
 */
export function FormSheet({
  visible,
  title,
  closeLabel,
  onClose,
  closeDisabled = false,
  onDismiss,
  footer,
  children,
}: {
  visible: boolean;
  title: string;
  /** The scrim's screen-reader label. */
  closeLabel: string;
  onClose: () => void;
  /** Locks dismissal while a write is in flight. */
  closeDisabled?: boolean;
  /** iOS only: the sheet has finished closing, so the next modal may open. */
  onDismiss?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { palette } = useThemeTokens();

  const header = (
    <>
      <View style={styles.formSheetHeader}>
        <AppText accessibilityRole="header" numberOfLines={1} style={styles.formSheetTitle}>
          {title}
        </AppText>
      </View>
      <View style={[styles.hairline, { backgroundColor: palette.playLine }]} />
    </>
  );

  const footerChrome = footer ? (
    <View
      style={[
        styles.formSheetFooter,
        { borderTopColor: palette.playLine, paddingBottom: insets.bottom + 12 },
      ]}
    >
      {footer}
    </View>
  ) : undefined;

  return (
    <DraggableSheet
      visible={visible}
      onClose={onClose}
      closeLabel={closeLabel}
      closeDisabled={closeDisabled}
      onDismiss={onDismiss}
      avoidKeyboard
      scrollable
      header={header}
      footer={footerChrome}
      bodyContentStyle={styles.formSheetBodyContent}
    >
      {children}
    </DraggableSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 20,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 6,
  },
  shine: {
    position: "absolute",
    left: 8,
    right: 8,
    top: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.35)",
  },
  ledge: {
    minHeight: 56,
    borderRadius: PLAY_RADIUS,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  sheet: {
    maxHeight: "88%",
    paddingTop: 4,
    paddingHorizontal: 16,
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  sheetAction: {
    minHeight: 52,
    borderRadius: PLAY_RADIUS,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  formSheetHeader: {
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  formSheetTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
  },
  formSheetBodyContent: {
    padding: 16,
    gap: 16,
  },
  formSheetFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetActionLabel: {
    // Fills the row: a label sized to its own text can come out a pixel short on Android and lose its last word.
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
});
