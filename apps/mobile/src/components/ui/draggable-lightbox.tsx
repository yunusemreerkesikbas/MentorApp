import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Modal, StyleSheet, useWindowDimensions, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "../../lib/haptics.js";
import {
  lightboxScale,
  sheetBackdropOpacity,
  shouldDismissLightbox,
} from "../../lib/sheet-motion.js";
import {
  EASE_OUT,
  SHEET_DISMISS_SPRING,
  SHEET_SNAP_BACK_SPRING,
} from "./motion.js";

function triggerLightHaptic() {
  haptics.lightImpact();
}

/**
 * Fullscreen media lightbox supporting downward vertical drag-to-dismiss while letting
 * horizontal paging ScrollViews handle sideways swipes cleanly.
 */
export function DraggableLightbox({
  visible = true,
  onClose,
  backgroundColor = "rgba(0,0,0,0.94)",
  children,
}: {
  visible?: boolean;
  onClose: () => void;
  backgroundColor?: string;
  children: ReactNode;
}) {
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const translateY = useSharedValue(0);
  const backdrop = useSharedValue(0);
  const contextY = useSharedValue(0);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!visible) return;
    closingRef.current = false;
    translateY.set(0);
    backdrop.set(0);
    backdrop.set(withTiming(1, { duration: reduced ? 120 : 180, easing: EASE_OUT }));
  }, [backdrop, reduced, translateY, visible]);

  const finishClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    backdrop.set(
      withTiming(0, { duration: 150, easing: EASE_OUT }, (finished) => {
        if (finished) scheduleOnRN(finishClose);
      }),
    );
  }, [backdrop, finishClose]);

  const markClosing = useCallback(() => {
    closingRef.current = true;
  }, []);

  const pan = usePanGesture({
    activeOffsetY: [-12, 12],
    failOffsetX: [-16, 16],
    onActivate: () => {
      "worklet";
      cancelAnimation(translateY);
      contextY.set(translateY.get());
    },
    onUpdate: (event) => {
      "worklet";
      const next = contextY.get() + event.translationY;
      translateY.set(next >= 0 ? next : next * 0.25);
    },
    onDeactivate: (event) => {
      "worklet";
      if (!event.canceled && shouldDismissLightbox(translateY.get(), event.velocityY, height)) {
        scheduleOnRN(markClosing);
        backdrop.set(withTiming(0, { duration: 160, easing: EASE_OUT }));
        if (reduced) {
          scheduleOnRN(finishClose);
          return;
        }
        translateY.set(
          withSpring(
            height,
            { ...SHEET_DISMISS_SPRING, velocity: event.velocityY },
            (finished) => {
              if (finished) scheduleOnRN(finishClose);
            },
          ),
        );
      } else {
        translateY.set(withSpring(0, { ...SHEET_SNAP_BACK_SPRING, velocity: event.velocityY }));
        scheduleOnRN(triggerLightHaptic);
      }
    },
  });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.get() * sheetBackdropOpacity(translateY.get(), height),
  }));

  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.get() },
      { scale: reduced ? 1 : lightboxScale(translateY.get(), height) },
    ],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.root}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor }, backdropStyle]}
          />
          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.root, contentStyle]}>{children}</Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
