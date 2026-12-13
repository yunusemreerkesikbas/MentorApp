import { Pressable, View } from "react-native";
import type { NotebookSummaryDto } from "@mentor/types";
import { bookFace } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useDeskRoom } from "./desk-scene.js";
import { BOOK_RATIO, NotebookBook } from "./notebook-book.js";

/**
 * Web `NotebookClosedCover`: the same object the desk shows, held upright and turned a touch towards
 * the reader. The whole book opens it. Without a `book` yet, its shape waits in its place.
 */
export function NotebookClosedCover({ book, space, onOpen }: {
  book: NotebookSummaryDto | undefined; space: { width: number; height: number }; onOpen: () => void;
}) {
  const t = useTranslations("notebooks");
  const room = useDeskRoom();
  const width = Math.max(0, Math.min(space.width * 0.74, 340, (space.height * 0.9) / BOOK_RATIO));
  const held = [{ perspective: 1800 }, { rotateX: "5deg" }, { rotateY: "-9deg" }, { rotateZ: "-1.2deg" }];
  const face = book && bookFace(book, t);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      {book && face ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${face.title}, ${face.meta}. ${t("coverOpen")}`} onPress={onOpen}
          style={({ pressed }) => ({ transform: [...held, { translateY: pressed ? -6 : 0 }] })}>
          <NotebookBook face={face} cover={book.cover} kind={book.kind} pageCount={book.pageCount} width={width} room={room} upright />
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={t("loading")} accessibilityState={{ busy: true }}
          style={{ width, height: width * BOOK_RATIO, borderRadius: 10, backgroundColor: "rgba(29,26,22,0.16)", transform: held }} />
      )}
    </View>
  );
}
