import { useState, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import type { NotebookSummaryDto } from "@mentor/types";
import { bookFace } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { DeskBackdrop, type DeskRoom } from "./desk-scene.js";
import { BOOK_RATIO, NotebookBook } from "./notebook-book.js";

/**
 * Web `NotebookClosedCover`: the closed notebook held up over the desk it came from — the same
 * object the desk shows, upright and turned a touch towards the reader. The whole book opens it.
 */
export function NotebookClosedCover({ book, room, top, onOpen }: {
  book: NotebookSummaryDto; room: DeskRoom; top?: ReactNode; onOpen: () => void;
}) {
  const t = useTranslations("notebooks");
  const { mode, space } = useThemeTokens();
  const { width, height } = useWindowDimensions();
  const face = bookFace(book, t);
  // Sized from the space the book really gets (short phones, large text), not from the window.
  const [slot, setSlot] = useState<number | null>(null);
  const bookWidth = Math.min(width * 0.74, 340, slot === null ? (height * 0.56) / BOOK_RATIO : (slot * 0.9) / BOOK_RATIO);
  return (
    <View style={{ flex: 1, overflow: "hidden" }}>
      <DeskBackdrop width={width} height={height} room={room} dark={mode === "dark"} />
      {/* The room stays behind the book, out of focus: a veil stands in for the web's blur. */}
      <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0,
        backgroundColor: mode === "dark" ? "rgba(6,8,20,0.5)" : "rgba(40,24,10,0.3)" }} />
      <View style={{ padding: space.md, minHeight: space.md * 2 }}>{top}</View>
      <View onLayout={event => setSlot(Math.max(0, event.nativeEvent.layout.height - space.xl))}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: space.xl }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${face.title}, ${face.meta}. ${t("coverOpen")}`} onPress={onOpen}
          style={({ pressed }) => ({ transform: [{ perspective: 1800 }, { rotateX: "5deg" }, { rotateY: "-9deg" }, { rotateZ: "-1.2deg" },
            { translateY: pressed ? -6 : 0 }] })}>
          <NotebookBook face={face} cover={book.cover} kind={book.kind} pageCount={book.pageCount} width={bookWidth} />
        </Pressable>
      </View>
    </View>
  );
}
