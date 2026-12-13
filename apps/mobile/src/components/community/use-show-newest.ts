import { useCallback, useRef } from "react";
import type { ScrollViewInstance } from "react-native";

/** Lands a detail page on the reply just sent: call `sent()`, then the next layout scrolls to the end. */
export function useShowNewest() {
  const ref = useRef<ScrollViewInstance>(null);
  const pending = useRef(false);
  const sent = useCallback(() => { pending.current = true; }, []);
  const onContentSizeChange = useCallback(() => {
    if (!pending.current) return;
    pending.current = false;
    ref.current?.scrollToEnd({ animated: true });
  }, []);
  return { ref, sent, onContentSizeChange };
}
