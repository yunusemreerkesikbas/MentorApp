import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PageDock } from "../../components/notebooks/page-tools.js";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { AddIcon } from "@solar-icons/react-native/linear/add";
import { HistoryIcon } from "@solar-icons/react-native/linear/history";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { NOTEBOOK_ENTRY_STATUSES, NOTEBOOK_ERROR_TYPES, type NotebookEntryDto, type NotebookSummaryDto, type Paginated } from "@mentor/types";
import { reviewFeedback } from "@mentor/core/notebook-review-deck";
import { listNotebookEntriesQuerySchema, NOTEBOOK_MAX_PAGES } from "@mentor/validation";
import { BookFrame, BookRoom, BookSlot } from "../../components/notebooks/book-scene.js";
import { NotebookContents } from "../../components/notebooks/notebook-contents.js";
import { NotebookPaper } from "../../components/notebooks/notebook-paper.js";
import { NotebookClosedCover } from "../../components/notebooks/notebook-closed-cover.js";
import { BookLeaf, NotebookPager } from "../../components/notebooks/notebook-pager.js";
import { DeskChip, DeskNotice, useDeskRoom } from "../../components/notebooks/desk-scene.js";
import { MistakeAddSheet, type AddDraft } from "../../components/notebooks/mistake-add-sheet.js";
import { MistakeListSheet } from "../../components/notebooks/mistake-list-sheet.js";
import { OpenPage, SaveNote, type OpenPageApi } from "../../components/notebooks/open-page.js";
import { ReviewLayer, type DeckSource } from "../../components/notebooks/review-deck.js";
import { usePageSaver } from "../../components/notebooks/use-page-saver.js";
import { usePens } from "../../components/notebooks/use-pens.js";
import { usePaywall } from "../../components/premium/use-paywall.js";
import { getBook, getContents } from "../../lib/notebook-api.js";
import { notebookLimit } from "../../lib/paywall.js";
import { dueChipCount, fitPage, nextPageIndex, placeLabel, readPageParam, turnTarget, type Place } from "../../lib/notebooks-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useToast } from "../../providers/toast-provider.js";

/** What lies over the notebook: the form for a new mistake, a deck, or one card. */
type Over = { kind: "add"; draft: AddDraft | null } | DeckSource;
/** Kept on screen, but not for a screen reader while something lies over it. */
const hidden = (covered: boolean) => ({ accessibilityElementsHidden: covered, importantForAccessibility: covered ? "no-hide-descendants" : "auto" } as const);

type Params = { notebookId?: string; page?: string; entry?: string; entryId?: string; review?: string; panel?: string;
  revisit?: string; days?: string; from?: string;
  examId?: string; mockExamId?: string; subjectRef?: string; topicRef?: string; errorType?: string; status?: string };
export default function NotebookRoute() {
  const params = useLocalSearchParams<Params>();
  return <OpenBook key={JSON.stringify(params)} params={params} />;
}
function OpenBook({ params }: { params: Params }) {
  const router = useRouter();
  const client = useQueryClient();
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const room = useDeskRoom();
  const still = useReducedMotion();
  const toast = useToast();
  // Held while the list is open: its keyboard would otherwise have the page behind it laid out again.
  const { height } = useWindowDimensions();
  const reviewDays = listNotebookEntriesQuerySchema.shape.days.safeParse(params.days);
  const scope = { examId: params.examId, subjectRef: params.subjectRef, topicRef: params.topicRef, mockExamId: params.mockExamId,
    errorType: NOTEBOOK_ERROR_TYPES.find(type => type === params.errorType), status: NOTEBOOK_ENTRY_STATUSES.find(status => status === params.status), revisit: params.revisit === "true" ? "true" as const : undefined,
    days: reviewDays.success && reviewDays.data !== undefined ? String(reviewDays.data) : undefined };
  const linked = params.entryId ?? params.entry;
  // The list keeps its filters and its place while a card or the form lies over it.
  const [list, setList] = useState(params.panel === "index" && !params.review && !linked);
  const [over, setOver] = useState<Over | null>(() => linked ? { kind: "card", id: linked } : params.review === "focus" ? { kind: "focus", scope } : params.review === "due" ? { kind: "due" } : null);
  const [openPage, setOpenPage] = useState<OpenPageApi | null>(null);
  const pageRef = useRef(openPage);
  const connectPage = useCallback((api: OpenPageApi | null) => {
    pageRef.current = api;
    setOpenPage(api);
  }, []);
  const pick = useCallback<OpenPageApi["pick"]>(tool => pageRef.current?.pick(tool), []);
  const [noteDrag] = useState<OpenPageApi["noteDrag"]>(() => ({
    start: (x, y) => pageRef.current?.noteDrag.start(x, y),
    move: (x, y) => pageRef.current?.noteDrag.move(x, y),
    end: (x, y, canceled) => pageRef.current?.noteDrag.end(x, y, canceled),
  }));
  const id = params.notebookId;
  // D3-A: a book opens on its closed cover; a link to a page or to a sheet goes straight in, the sheet over the first page (web).
  const [place, setPlace] = useState<Place>(() => readPageParam(params.page) ?? (list || over ? 0 : "cover"));
  const [dir, setDir] = useState<1 | -1 | 0>(0);
  // Both outlive the page: a turned leaf is still being saved, and the pens stay as they were set.
  const save = usePageSaver(id);
  const pens = usePens();
  const book = useQuery({ queryKey: ["notebook", "book", id], queryFn: () => getBook(id),
    // The desk it was taken from already knows its cover, so the book is in hand before the server answers.
    placeholderData: () => client.getQueryData<InfiniteData<Paginated<NotebookSummaryDto>>>(["notebook", "desk"])?.pages.flatMap(p => p.items).find(b => b.id === id) });
  const contents = useQuery({ queryKey: ["notebook", "contents", id], queryFn: () => getContents(id) });
  const back = () => router.canGoBack() ? router.back() : router.replace("/(app)/notebooks" as never);
  const next = nextPageIndex(contents.data?.pages ?? []);
  const due = dueChipCount(book.data);
  const maxPages = book.data?.limits?.maxPages ?? NOTEBOOK_MAX_PAGES;
  // A free notebook at its page cap: the web opens the page-limit paywall from "add".
  const pageLimit = notebookLimit(book.data?.limits, "page", next);
  const paywall = usePaywall();
  // A half-written mistake: put away, it waits for the next "Ekle"; left for Premium, it is back on return.
  const draft = useRef<AddDraft | null>(null);
  const reopen = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!reopen.current) return;
    reopen.current = false;
    setOver({ kind: "add", draft: draft.current });
  }, []));
  const go = (to: Place, way: 1 | -1) => { setDir(way); setPlace(to); };
  // Web pager: past the written pages the next blank one turns up, ready for its first line.
  const turn = (way: 1 | -1) => { const to = turnTarget(place, way, maxPages); return to === null ? null : () => go(to, way); };
  const refresh = async () => { await Promise.all([
    client.invalidateQueries({ queryKey: ["notebook"] }), client.invalidateQueries({ queryKey: ["coaching", "analysis"] }),
    client.invalidateQueries({ queryKey: ["coaching", "today"] }),
  ]); };
  const closeOver = () => params.review === "focus" ? back() : setOver(null);
  const added = (entry: NotebookEntryDto, aspect: number | null) => {
    draft.current = null;
    setOver(null);
    // When the card is back, or that the open page has no room left for it.
    const full = openPage?.place([{ entry, aspect }]);
    const feedback = reviewFeedback(entry);
    const days = feedback?.kind === "due" ? feedback.days : null;
    toast.show([t("addDone"), full ?? (days === null ? null : days === 1 ? t("addReturnsOne") : t("addReturns", { days }))].filter(Boolean).join(" "));
    void refresh();
  };
  const pager = { label: placeLabel(place, t), prev: turn(-1), next: turn(1),
    // From page 8 the contents would be eight taps away.
    onLabel: place === "contents" ? null : () => go("contents", place === "cover" ? 1 : -1) };
  const mistakes = book.data?.kind === "MISTAKE";
  const review = () => setOver({ kind: "due" });
  const openSheet = (open: "add" | "index" | { entryId: string }) => {
    if (open === "index") return setList(true);
    if (open !== "add") return setOver({ kind: "card", id: open.entryId });
    const full = notebookLimit(book.data?.limits, "entry");
    if (!full) setOver({ kind: "add", draft: draft.current });
    else if (paywall.canSell) paywall.open(undefined, full);
    else toast.show(t("addFull", { max: full.max }));
  };
  const dueChip = due !== null ? <DeskChip due room={room} Icon={HistoryIcon} label={t("dueStrip", { count: due })} onPress={review} /> : null;
  const covered = list || over !== null;
  const sheets = <>
    {list && mistakes ? <View style={StyleSheet.absoluteFill} {...hidden(over !== null)}>
      <MistakeListSheet scope={scope} page={openPage} onOpen={entry => setOver({ kind: "card", id: entry.id })} onStudy={entries => setOver({ kind: "cards", entries })}
        onAdd={typeof place === "number" ? undefined : () => openSheet("add")} onClose={() => setList(false)} />
    </View> : null}
    {!over || !mistakes ? null : over.kind === "add" ? (
      <MistakeAddSheet scope={scope} draft={over.draft} photoLimit={notebookLimit(book.data?.limits, "photo")} onSaved={added}
        onClose={unsaved => { draft.current = unsaved; setOver(null); }}
        onPhotoLimit={paywall.canSell ? (limit, unsaved) => { draft.current = unsaved; reopen.current = true; setOver(null); paywall.open(undefined, limit); } : undefined} />
    ) : (
      <ReviewLayer source={over} examId={params.examId} closeLabel={t(params.review === "focus" ? "backToAnalysis" : "backToBook")} onChanged={() => void refresh()} onClose={closeOver}
        onDeleted={entryId => { openPage?.drop(entryId); closeOver(); void refresh(); }} />
    )}
  </>;
  return <>
    <View style={list ? { height } : { flex: 1 }} {...hidden(covered)}>
    <BookRoom backdrop={place === "cover" ? "room" : "wood"}>
    {typeof place === "number" && book.data ? <OpenPage key={place} book={book.data} bookId={id} page={place} save={save} pens={pens} pager={pager} dir={dir} still={still}
      onBack={back} onRefresh={refresh}
      onSheet={openSheet} onPage={connectPage} /> :
    <BookFrame title={book.data ? book.data.title ?? t("coverTitle") : t("title")} onBack={back} footer={<NotebookPager {...pager} />}
      // A page turned away from before it could be saved is still this notebook's business.
      note={save.status === "error" ? <SaveNote status="error" /> : undefined} onNote={save.status === "error" ? () => void save.saver.retry() : undefined}>
      {book.isLoadingError ? <View style={{ flex: 1, justifyContent: "center" }}>
        <DeskNotice room={room} message={t("error")} action={t("retry")} onAction={() => { void book.refetch(); void contents.refetch(); }} />
      </View> :
      <BookLeaf key={place} dir={dir} still={still} swipe onTurn={way => turn(way)?.()}>
        {place === "cover" ? <>
          {dueChip ? <View style={{ paddingTop: space.md, paddingHorizontal: space.md }}>{dueChip}</View> : null}
          <BookSlot>{size => <NotebookClosedCover book={book.data} space={size} onOpen={() => go("contents", 1)} />}</BookSlot>
        </> : place !== "contents" ? (
          // A page link before its notebook has answered: the empty sheet it will be written on.
          <View style={{ flex: 1, paddingTop: 12, paddingHorizontal: 12 }}>
            <BookSlot>{size => <View style={{ alignItems: "center" }}><NotebookPaper {...fitPage(size)}>{null}</NotebookPaper></View>}</BookSlot>
          </View>
        ) : <>
          <View style={{ flex: 1, paddingTop: 12, paddingHorizontal: 12 }}>
            <BookSlot>{size => <View style={{ alignItems: "center" }}>
              <NotebookContents {...fitPage(size)} pages={contents.data?.pages} failed={contents.isLoadingError}
                onOpen={page => go(page, 1)} onRetry={() => void contents.refetch()} />
            </View>}</BookSlot>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10, paddingTop: space.md, paddingBottom: space.sm, paddingHorizontal: space.md }}>
            {mistakes ? dueChip ?? <DeskChip room={room} label={t("review")} onPress={review} /> : null}
            <DeskChip room={room} Icon={AddIcon} label={t("add")} disabled={!contents.data || (next >= maxPages && !(pageLimit && paywall.canSell))}
              onPress={() => pageLimit ? paywall.open(undefined, pageLimit) : go(next, 1)} />
            {mistakes ? <DeskChip room={room} label={t("index")} onPress={() => setList(true)} /> : null}
          </View>
        </>}
      </BookLeaf>}
    </BookFrame>}
    {/* Keep the dock mounted across keyed leaves, including the wait for an uncached page. */}
    {typeof place === "number" && book.data && !openPage?.hideDock ? (
      <View key="dock" pointerEvents={openPage ? "auto" : "none"} {...hidden(!openPage)} style={{ paddingBottom: insets.bottom + space.sm }}>
        <PageDock kind={book.data.kind} photo={!notebookLimit(book.data.limits, "photo") || paywall.canSell}
          active={null} onPress={pick} noteDrag={noteDrag} />
      </View>
    ) : null}
    </BookRoom>
    </View>
    {sheets}
  </>;
}
