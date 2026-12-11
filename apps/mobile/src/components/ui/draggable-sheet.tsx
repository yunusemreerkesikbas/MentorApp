import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  InterceptingGestureDetector,
  useNativeGesture,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "../../lib/haptics.js";
import { ToastOutlet } from "../../providers/toast-provider.js";
import {
  rubberbandOffset,
  sheetBackdropOpacity,
  shouldDismissSheet,
} from "../../lib/sheet-motion.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import {
  EASE_OUT,
  SHEET_DISMISS_SPRING,
  SHEET_OPEN_SPRING,
  SHEET_SNAP_BACK_SPRING,
} from "./motion.js";

const INITIAL_FALLBACK_HEIGHT = 340;
const EXIT_MS = 180;
const ENTER_MS = 220;

function triggerLightHaptic() {
  haptics.lightImpact();
}

export interface DraggableSheetProps {
  visible: boolean;
  onClose: () => void;
  closeLabel: string;
  closeDisabled?: boolean;
  onDismiss?: () => void;
  avoidKeyboard?: boolean;
  showHandle?: boolean;
  scrollable?: boolean;
  dragHandleOnly?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  sheetStyle?: StyleProp<ViewStyle>;
  bodyContentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Shared spring-animated, drag-to-dismiss bottom sheet hosted inside its own Modal window.
 * Wraps the modal tree in its own `GestureHandlerRootView` so RNGH v3 gestures work on Android & iOS.
 */
export function DraggableSheet({
  visible,
  onClose,
  closeLabel,
  closeDisabled = false,
  onDismiss,
  avoidKeyboard = false,
  showHandle = true,
  scrollable = false,
  dragHandleOnly = false,
  header,
  footer,
  sheetStyle,
  bodyContentStyle,
  children,
}: DraggableSheetProps) {
  const insets = useSafeAreaInsets();
  const { palette, radii } = useThemeTokens();
  const reduced = useReducedMotion();
  const [rendered, setRendered] = useState(visible);

  const heightSV = useSharedValue(INITIAL_FALLBACK_HEIGHT);
  const translateY = useSharedValue(reduced ? 0 : INITIAL_FALLBACK_HEIGHT);
  const backdrop = useSharedValue(0);
  const contextY = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const draggingBody = useSharedValue(false);
  const dragStartY = useSharedValue(0);
  const genSV = useSharedValue(0);

  const renderedRef = useRef(visible);
  renderedRef.current = rendered;
  const closingRef = useRef(false);
  const genRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const markClosing = useCallback(() => {
    closingRef.current = true;
  }, []);

  const finishUnmount = useCallback((notifyClose: boolean, gen: number) => {
    if (gen !== genRef.current) return;
    closingRef.current = false;
    renderedRef.current = false;
    setRendered(false);
    if (notifyClose) onCloseRef.current();
  }, []);

  const animateOut = useCallback(
    (notifyClose: boolean) => {
      if (closingRef.current) return;
      closingRef.current = true;
      const gen = genRef.current;
      const exitY = (heightSV.get() || INITIAL_FALLBACK_HEIGHT) + 40;
      if (reduced) {
        translateY.set(0);
        backdrop.set(
          withTiming(0, { duration: EXIT_MS, easing: EASE_OUT }, (finished) => {
            if (finished) scheduleOnRN(finishUnmount, notifyClose, gen);
          }),
        );
        return;
      }
      backdrop.set(withTiming(0, { duration: EXIT_MS, easing: EASE_OUT }));
      translateY.set(
        withTiming(exitY, { duration: EXIT_MS, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(finishUnmount, notifyClose, gen);
        }),
      );
    },
    [backdrop, finishUnmount, heightSV, reduced, translateY],
  );

  useEffect(() => {
    if (visible) {
      const nextGen = genRef.current + 1;
      genRef.current = nextGen;
      genSV.set(nextGen);
      closingRef.current = false;
      renderedRef.current = true;
      setRendered(true);
      scrollY.set(0);
      backdrop.set(0);
      if (reduced) {
        translateY.set(0);
        backdrop.set(withTiming(1, { duration: 150, easing: EASE_OUT }));
      } else {
        translateY.set(heightSV.get() || INITIAL_FALLBACK_HEIGHT);
        backdrop.set(withTiming(1, { duration: ENTER_MS, easing: EASE_OUT }));
        translateY.set(withSpring(0, SHEET_OPEN_SPRING));
      }
    } else if (renderedRef.current && !closingRef.current) {
      animateOut(false);
    }
  }, [animateOut, backdrop, genSV, heightSV, reduced, scrollY, translateY, visible]);

  const requestClose = useCallback(() => {
    if (closeDisabled || closingRef.current) return;
    animateOut(true);
  }, [animateOut, closeDisabled]);

  const finishGestureDismiss = useCallback(
    (gen: number) => {
      finishUnmount(true, gen);
    },
    [finishUnmount],
  );

  const dismissFromGesture = (velocityY: number) => {
    "worklet";
    const gen = genSV.get();
    const exitY = (heightSV.get() || INITIAL_FALLBACK_HEIGHT) + 40;
    scheduleOnRN(markClosing);
    backdrop.set(withTiming(0, { duration: EXIT_MS, easing: EASE_OUT }));
    if (reduced) {
      scheduleOnRN(finishGestureDismiss, gen);
      return;
    }
    translateY.set(
      withSpring(
        exitY,
        { ...SHEET_DISMISS_SPRING, velocity: velocityY },
        (finished) => {
          if (finished) scheduleOnRN(finishGestureDismiss, gen);
        },
      ),
    );
  };

  const snapBack = (velocityY: number) => {
    "worklet";
    translateY.set(withSpring(0, { ...SHEET_SNAP_BACK_SPRING, velocity: velocityY }));
    scheduleOnRN(triggerLightHaptic);
  };

  const handlePan = usePanGesture({
    enabled: !closeDisabled,
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onActivate: () => {
      "worklet";
      cancelAnimation(translateY);
      contextY.set(translateY.get());
    },
    onUpdate: (event) => {
      "worklet";
      const next = contextY.get() + event.translationY;
      const height = heightSV.get() || INITIAL_FALLBACK_HEIGHT;
      translateY.set(next >= 0 ? next : rubberbandOffset(next, height));
    },
    onDeactivate: (event) => {
      "worklet";
      const height = heightSV.get() || INITIAL_FALLBACK_HEIGHT;
      if (!event.canceled && shouldDismissSheet(translateY.get(), event.velocityY, height)) {
        dismissFromGesture(event.velocityY);
      } else {
        snapBack(event.velocityY);
      }
    },
  });

  const bodyPan = usePanGesture({
    enabled: scrollable && !closeDisabled,
    activeOffsetY: 8,
    failOffsetY: -6,
    failOffsetX: [-24, 24],
    onActivate: (event) => {
      "worklet";
      if (scrollY.get() <= 1 && event.translationY > 0) {
        draggingBody.set(true);
        cancelAnimation(translateY);
        dragStartY.set(translateY.get() - event.translationY);
      } else {
        draggingBody.set(false);
      }
    },
    onUpdate: (event) => {
      "worklet";
      if (!draggingBody.get()) {
        if (scrollY.get() <= 1 && event.translationY > 0) {
          draggingBody.set(true);
          cancelAnimation(translateY);
          dragStartY.set(translateY.get() - event.translationY);
        } else {
          return;
        }
      }
      const next = dragStartY.get() + event.translationY;
      translateY.set(next >= 0 ? next : 0);
    },
    onDeactivate: (event) => {
      "worklet";
      if (!draggingBody.get()) return;
      draggingBody.set(false);
      const height = heightSV.get() || INITIAL_FALLBACK_HEIGHT;
      if (!event.canceled && shouldDismissSheet(translateY.get(), event.velocityY, height)) {
        dismissFromGesture(event.velocityY);
      } else {
        snapBack(event.velocityY);
      }
    },
  });
  const bodyScroll = useNativeGesture({
    simultaneousWith: bodyPan,
    disallowInterruption: false,
    shouldCancelWhenOutside: false,
    yieldsToContinuousGestures: true,
    disableReanimated: true,
  });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.get() * sheetBackdropOpacity(translateY.get(), heightSV.get()),
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  if (!rendered) return null;

  const topChrome = (
    <View collapsable={false}>
      {showHandle ? (
        <View style={styles.handleZone}>
          <View style={[styles.grabHandle, { backgroundColor: palette.border }]} />
        </View>
      ) : null}
      {header}
    </View>
  );

  const sheetInner = (
    <Animated.View
      accessibilityViewIsModal
      onAccessibilityEscape={requestClose}
      onLayout={(event) => {
        const measured = event.nativeEvent.layout.height;
        if (measured > 0) heightSV.set(measured);
      }}
      style={[
        styles.sheet,
        {
          backgroundColor: palette.surface,
          borderTopLeftRadius: radii.sheet,
          borderTopRightRadius: radii.sheet,
          paddingBottom: footer ? 0 : insets.bottom + 12,
        },
        sheetStyle,
        sheetAnimatedStyle,
      ]}
    >
      {scrollable || dragHandleOnly ? (
        <GestureDetector gesture={handlePan}>{topChrome}</GestureDetector>
      ) : (
        topChrome
      )}

      {scrollable ? (
        <GestureDetector gesture={bodyPan}>
          {/* RNGH's scroll wrapper hides the sheet body behind a zero-height native responder on Android. */}
          <InterceptingGestureDetector gesture={bodyScroll}>
            <ScrollView
              style={styles.scrollBody}
              contentContainerStyle={bodyContentStyle}
              bounces={false}
              overScrollMode="never"
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              onScroll={(event) => {
                scrollY.set(event.nativeEvent.contentOffset.y);
              }}
            >
              {children}
            </ScrollView>
          </InterceptingGestureDetector>
        </GestureDetector>
      ) : (
        children
      )}

      {footer}
    </Animated.View>
  );

  const content = (
    <View style={styles.root}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, backdropStyle]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          disabled={closeDisabled}
          onPress={requestClose}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      {scrollable || dragHandleOnly ? (
        sheetInner
      ) : (
        <GestureDetector gesture={handlePan}>{sheetInner}</GestureDetector>
      )}
    </View>
  );

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
      onDismiss={onDismiss}
    >
      <GestureHandlerRootView style={styles.gestureRoot}>
        {avoidKeyboard ? (
          <KeyboardAvoidingView behavior="padding" style={styles.gestureRoot}>
            {content}
          </KeyboardAvoidingView>
        ) : (
          content
        )}
        <ToastOutlet />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "90%",
    overflow: "hidden",
  },
  handleZone: {
    paddingTop: 12,
    paddingBottom: 8,
    alignItems: "center",
  },
  grabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
