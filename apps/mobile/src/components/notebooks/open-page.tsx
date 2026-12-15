import { ActivityIndicator, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { NotebookEntryDto, NotebookSummaryDto } from "@mentor/types";
import { getPage } from "../../lib/notebook-api.js";
import type { DockTool } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { BookFrame } from "./book-scene.js";
import { DeskNotice, useDeskRoom } from "./desk-scene.js";
import { NotebookPager, useLeafTurn } from "./notebook-pager.js";
import { NotebookPaper } from "./notebook-paper.js";
import type { usePageDrag } from "./page-drag.js";
import { Page } from "./page-editor.js";
import { Leaf, SAVE_INK, SaveNote } from "./page-frame.js";
import { pageKey, type PageSaver } from "./use-page-saver.js";
import type { Pens } from "./use-pens.js";

export { SaveNote };

/** What the sheets over an open page can ask of it. */
export type OpenPageApi = {
  hideDock: boolean;
  noteDrag: ReturnType<typeof usePageDrag>["noteDrag"];
  /** The cards lying on the page. */
  cards: ReadonlySet<string>;
  /** Lays cards in the first free spots. Gives the words to say when they did not all fit. */
  place: (cards: readonly { entry: NotebookEntryDto; aspect: number | null }[]) => string | null;
  /** The card is gone from the notebook, so from the page too. */
  drop: (entryId: string) => void;
  /** Another tool of the dock, picked while a sheet covers it. */
  pick: (tool: DockTool) => void;
};

type Pager = { label: string; prev: (() => void) | null; next: (() => void) | null; onLabel: (() => void) | null };
export type PageProps = {
  book: NotebookSummaryDto; bookId: string | undefined; page: number; save: PageSaver; pens: Pens; pager: Pager;
  dir: 1 | -1 | 0; still: boolean; onBack: () => void;
  /** Opens what lies over the page: the form for a new mistake, the list, or one card to look at. */
  onSheet: (open: "add" | "index" | { entryId: string }) => void;
  /** The page in hand, for those sheets; null once it is turned away from. */
  onPage: (page: OpenPageApi | null) => void;
  /** A card was deleted from here: the book, the contents and the analysis hear of it. */
  onRefresh: () => Promise<void>;
};

/** One page of the open notebook with everything that can be done to it. */
export function OpenPage(props: PageProps) {
  const { bookId, page, book, pager, dir, still, save } = props;
  // One turn for the waiting sheet and the page that takes its place.
  const turn = useLeafTurn(still || dir === 0);
  const t = useTranslations("notebooks");
  const room = useDeskRoom();
  const query = useQuery({ queryKey: pageKey(bookId, page), queryFn: () => getPage(page, bookId) });
  if (query.data) return <Page {...props} turn={turn} server={query.data} />;
  return (
    <BookFrame title={book.title ?? t("coverTitle")} wide floor={10} onBack={props.onBack} footer={<NotebookPager {...pager} />}
      note={<SaveNote status={save.status} />} onNote={save.status === "error" ? () => void save.saver.retry() : undefined}>
      {query.isError ? <View style={{ flex: 1, justifyContent: "center" }}>
        <DeskNotice room={room} message={t("error")} action={t("retry")} onAction={() => void query.refetch()} />
      </View> : <Leaf turn={turn} dir={dir}>{size => <NotebookPaper {...size}>
        <View accessibilityLabel={t("loading")} style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator color={SAVE_INK.saving} /></View>
      </NotebookPaper>}</Leaf>}
    </BookFrame>
  );
}
