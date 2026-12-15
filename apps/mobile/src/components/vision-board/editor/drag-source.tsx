import type { ReactElement } from "react";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";

export type DragSourceHandlers = {
  start: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  end: (x: number, y: number, canceled: boolean) => void;
};

/** Leave ordinary taps and scrolling alone until the tile has been held. */
export function DragSource({ drag, children }: { drag: DragSourceHandlers; children: ReactElement }) {
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: 250,
    maxPointers: 1,
    onActivate: e => drag.start(e.absoluteX, e.absoluteY),
    onUpdate: e => drag.move(e.absoluteX, e.absoluteY),
    onDeactivate: e => drag.end(e.absoluteX, e.absoluteY, e.canceled),
  });
  return <GestureDetector gesture={pan}>{children}</GestureDetector>;
}
