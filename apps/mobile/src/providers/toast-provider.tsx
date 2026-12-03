import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EASE_OUT } from "../components/ui/motion.js";
import { AppText } from "../components/ui/text.js";
import { cardShadow, tabBarClearance } from "../lib/layout.js";
import { TOAST_ENTER_MS, TOAST_EXIT_MS } from "../lib/sheet-motion.js";
import { useThemeTokens } from "./theme-provider.js";

const TOAST_MS = 2600;
const TOAST_ENTER = FadeInDown.duration(TOAST_ENTER_MS).easing(EASE_OUT);
const TOAST_EXIT = FadeOutDown.duration(TOAST_EXIT_MS).easing(EASE_OUT);
const TOAST_REDUCED_ENTER = FadeIn.duration(140);
const TOAST_REDUCED_EXIT = FadeOut.duration(120);

interface ToastContextValue {
  show: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * The app's one-line notice: a short strip above the tab bar that leaves on its own. Everyday
 * rewards (XP, the daily Coin) land here; the ones worth stopping for get a full scene instead.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(() => setMessage(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback((next: string) => setMessage(next), []);
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      <ToastMessageContext.Provider value={message}>
        {children}
        <ToastStrip message={message} />
      </ToastMessageContext.Provider>
    </ToastContext.Provider>
  );
}

const ToastMessageContext = createContext<string | null>(null);

function ToastStrip({ message }: { message: string | null }) {
  const insets = useSafeAreaInsets();
  const { palette } = useThemeTokens();
  const reduced = useReducedMotion();
  if (!message) return null;
  return (
    <Animated.View
      key={message}
      entering={reduced ? TOAST_REDUCED_ENTER : TOAST_ENTER}
      exiting={reduced ? TOAST_REDUCED_EXIT : TOAST_EXIT}
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={[
        styles.toast,
        cardShadow,
        {
          bottom: tabBarClearance(insets.bottom) - 4,
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      <AppText style={styles.text}>{message}</AppText>
    </Animated.View>
  );
}

/**
 * The same strip, drawn inside a Modal: a modal covers the root strip, so a sheet renders this to
 * keep toasts visible on top of it. Draws nothing without a provider.
 */
export function ToastOutlet() {
  return <ToastStrip message={useContext(ToastMessageContext)} />;
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within <ToastProvider>");
  return context;
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: 20,
    right: 20,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
});
