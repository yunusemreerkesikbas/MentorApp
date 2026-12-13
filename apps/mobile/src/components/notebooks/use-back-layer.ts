import { useCallback, useLayoutEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";

/** Android's back closes this layer, the one opened last first. Only while its screen is the one on view. */
export function useBackLayer(onBack: () => void) {
  const latest = useRef(onBack);
  useLayoutEffect(() => { latest.current = onBack; });
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { latest.current(); return true; });
    return () => subscription.remove();
  }, []));
}
