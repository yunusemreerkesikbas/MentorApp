import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  DIALOG_ENTER_MS,
  DIALOG_ENTER_SCALE,
  DIALOG_EXIT_MS,
} from "../../lib/sheet-motion.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { Button } from "./button.js";
import { EASE_OUT } from "./motion.js";
import { AppText } from "./text.js";

/**
 * A centred yes/no dialog over the scrim, the mobile twin of the web's `useMentorDialog` confirm.
 * The scrim and the system back button cancel.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { palette, radii } = useThemeTokens();
  const reduced = useReducedMotion();
  const [rendered, setRendered] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);
  const genRef = useRef(0);

  const hideIfCurrent = useCallback((gen: number) => {
    if (gen === genRef.current) setRendered(false);
  }, []);

  useEffect(() => {
    if (visible) {
      genRef.current += 1;
      setRendered(true);
      progress.set(0);
      progress.set(withTiming(1, { duration: DIALOG_ENTER_MS, easing: EASE_OUT }));
    } else if (rendered) {
      const gen = genRef.current;
      progress.set(
        withTiming(0, { duration: DIALOG_EXIT_MS, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(hideIfCurrent, gen);
        }),
      );
    }
  }, [hideIfCurrent, progress, rendered, visible]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      {
        scale: reduced
          ? 1
          : DIALOG_ENTER_SCALE + (1 - DIALOG_ENTER_SCALE) * progress.get(),
      },
    ],
  }));

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, backdropStyle]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            onPress={onCancel}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderRadius: radii.card },
            cardStyle,
          ]}
        >
          <AppText accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          <AppText tone="secondary">{message}</AppText>
          <View style={styles.actions}>
            <Button
              label={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              style={styles.action}
            />
            <Button
              label={confirmLabel}
              variant={destructive ? "danger" : "primary"}
              onPress={onConfirm}
              style={styles.action}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    padding: 20,
    gap: 8,
  },
  title: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "800",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  action: {
    flex: 1,
  },
});
