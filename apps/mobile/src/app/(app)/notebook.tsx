import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HistoryIcon } from "@solar-icons/react-native/linear/history";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExamType, NOTEBOOK_ENTRY_STATUSES, NOTEBOOK_ERROR_TYPES } from "@mentor/types";
import { listNotebookEntriesQuerySchema, NOTEBOOK_MAX_PAGES } from "@mentor/validation";
import { MistakeNotebookView, type NotebookSheetState } from "../../components/analysis/mistake-notebook-view.js";
import { NotebookError } from "../../components/notebooks/notebook-frame.js";
import { NotebookClosedCover } from "../../components/notebooks/notebook-closed-cover.js";
import { NotebookPager, TurningLeaf } from "../../components/notebooks/notebook-pager.js";
import { useDeskRoom } from "../../components/notebooks/desk-scene.js";
import { MentorshipStackBar } from "../../components/mentorship/coach-identity-badges.js";
import { NotebookPageEditor } from "../../components/notebooks/notebook-page-editor.js";
import { AppText, Button, Skeleton } from "../../components/ui/index.js";
import { fetchExamTaxonomy } from "../../lib/analysis-api.js";
import { usePaywall } from "../../components/premium/use-paywall.js";
import { getBook, getContents } from "../../lib/notebook-api.js";
import { notebookLimit } from "../../lib/paywall.js";
import { dueChipCount, nextPageIndex, placeLabel, readPageParam, turnTarget, type Place } from "../../lib/notebooks-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";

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
  const { user } = useAuth();
  const { locale } = useLocale();
  const t = useTranslations("notebooks");
  const { space, palette, touchTargets, radii } = useThemeTokens();
  const room = useDeskRoom();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const reviewDays = listNotebookEntriesQuerySchema.shape.days.safeParse(params.days);
  const scope = { subjectRef: params.subjectRef, topicRef: params.topicRef, mockExamId: params.mockExamId,
    errorType: NOTEBOOK_ERROR_TYPES.find(type => type === params.errorType), status: NOTEBOOK_ENTRY_STATUSES.find(status => status === params.status), revisit: params.revisit === "true" ? "true" as const : undefined,
    days: reviewDays.success && reviewDays.data !== undefined ? String(reviewDays.data) : undefined };
  const [sheet, setSheet] = useState<NotebookSheetState | null>(() => params.entry || params.entryId || params.review || params.panel === "index" ?
    { scope, reviewing: params.review === "due" || params.review === "focus", focusReview: params.review === "focus", entryId: params.entryId ?? params.entry } : null);
  const id = params.notebookId;
  // D3-A: a book opens on its closed cover, as on the web; a page link or a review link goes straight in.
  const [place, setPlace] = useState<Place>(() => readPageParam(params.page) ?? (sheet ? "contents" : "cover"));
  const [dir, setDir] = useState<1 | -1>(1);
  const book = useQuery({ queryKey: ["notebook", "book", id], queryFn: () => getBook(id) });
  const contents = useQuery({ queryKey: ["notebook", "contents", id], queryFn: () => getContents(id) });
  const examType = user?.examType ?? ExamType.YKS;
  const variant = user?.examVariant ?? null;
  const taxonomy = useQuery({ queryKey: ["exam-taxonomy", examType, variant, locale], queryFn: () => fetchExamTaxonomy(examType, variant), enabled: !!sheet });
  const back = () => router.canGoBack() ? router.back() : router.replace("/(app)/notebooks" as never);
  const pages = contents.data?.pages ?? [];
  const next = nextPageIndex(pages);
  const due = dueChipCount(book.data);
  const maxPages = book.data?.limits?.maxPages ?? NOTEBOOK_MAX_PAGES;
  // A free notebook at its page cap: the web opens the page-limit paywall from "add".
  const pageLimit = notebookLimit(book.data?.limits, "page", next);
  const paywall = usePaywall();
  // The mistake sheet parked while Premium is up; it comes back, draft and all, on return.
  const parked = useRef<NotebookSheetState | null>(null);
  useFocusEffect(useCallback(() => {
    if (!parked.current) return;
    setSheet(parked.current);
    parked.current = null;
  }, []));
  const go = (to: Place, way: 1 | -1) => { setDir(way); setPlace(to); };
  // Web pager: past the written pages the next blank one turns up, ready for its first line.
  const turn = (way: 1 | -1) => { const to = turnTarget(place, way, maxPages); return to === null ? null : () => go(to, way); };
  const refresh = async () => { await Promise.all([
    client.invalidateQueries({ queryKey: ["notebook"] }), client.invalidateQueries({ queryKey: ["coaching", "analysis"] }),
    client.invalidateQueries({ queryKey: ["coaching", "today"] }),
  ]); };
  const pager = { label: placeLabel(place, t), prev: turn(-1), next: turn(1) };
  if (book.data && typeof place === "number") return <TurningLeaf turnKey={String(place)} dir={dir} still={still} swipe={false} onTurn={() => undefined}>
    <NotebookPageEditor key={place} book={book.data} page={place} close={() => go("contents", -1)} turn={pager} />
  </TurningLeaf>;
  const dueChip = due !== null ? (
    <Pressable accessibilityRole="button" accessibilityLabel={t("dueStrip", { count: due })} onPress={() => setSheet({ reviewing: true, scope })}
      style={{ alignSelf: "flex-start", minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.xs,
        paddingHorizontal: space.md, borderRadius: 999, backgroundColor: palette.progressTrack, elevation: 2 }}>
      <HistoryIcon size={18} color={palette.progress} />
      <AppText variant="caption" style={{ color: palette.main, fontWeight: "800" }}>{t("dueStrip", { count: due })}</AppText>
    </Pressable>
  ) : null;
  const ready = book.data && !book.isError && !contents.isError && !contents.isPending;
  return <View style={{ flex: 1, backgroundColor: room.wood }}>
    <MentorshipStackBar title={book.data?.title ?? t("mistakes")} onBack={back} />
    {book.isError || contents.isError ? <View style={{ padding: space.lg, gap: space.md }}>
      <NotebookError retry={() => { void book.refetch(); void contents.refetch(); }} /></View> :
      !ready ? <View style={{ padding: space.lg }}><Skeleton height={120} /></View> :
      <TurningLeaf turnKey={String(place)} dir={dir} still={still} swipe onTurn={way => turn(way)?.()}>
        {place === "cover" ? (
          <NotebookClosedCover book={book.data!} room={room} top={dueChip} onOpen={() => go("contents", 1)} />
        ) : (
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
            {dueChip}
            <View style={{ gap: space.md, padding: space.lg, borderRadius: radii.card, backgroundColor: room.paper, elevation: 3 }}>
              <AppText variant="sectionHeading" style={{ color: room.paperInk }}>{t("contents")}</AppText>
              {!pages.length && <AppText style={{ color: room.paperInkSoft }}>{t("contentsEmpty")}</AppText>}
              {pages.map(p => <Pressable key={p.pageIndex} accessibilityRole="button" onPress={() => go(p.pageIndex, 1)}
                style={{ minHeight: touchTargets.comfortable, justifyContent: "center", paddingVertical: space.sm, gap: 2,
                  borderBottomWidth: 1, borderBottomColor: room.paperRule }}>
                <AppText variant="cardTitle" style={{ color: room.paperInk }}>{t("page", { n: p.pageIndex + 1 })}</AppText>
                {(p.noteTitle || p.topicName || p.subjectName) && <AppText style={{ color: room.paperInkSoft }}>{p.noteTitle ?? p.topicName ?? p.subjectName}</AppText>}
              </Pressable>)}
            </View>
            <Button label={t("add")} disabled={next >= maxPages && !(pageLimit && paywall.canSell)}
              onPress={() => pageLimit ? paywall.open(undefined, pageLimit) : go(next, 1)} />
            {book.data!.kind === "MISTAKE" && <>
              <Button variant="secondary" label={t("index")} onPress={() => setSheet({ reviewing: false, scope })} />
              <Button variant="secondary" label={t("review")} onPress={() => setSheet({ reviewing: true, scope })} />
            </>}
          </ScrollView>
        )}
      </TurningLeaf>}
    {ready ? <View style={{ paddingBottom: insets.bottom }}><NotebookPager {...pager} /></View> : null}
    {sheet && book.data?.kind === "MISTAKE" && (taxonomy.data || params.examId || sheet.entryId || sheet.reviewing) ?
      <MistakeNotebookView examId={params.examId} addExamId={params.examId ?? taxonomy.data?.exam.id} subjects={params.examId && params.examId !== taxonomy.data?.exam.id ? [] : taxonomy.data?.subjects ?? []}
        initial={sheet} onClose={() => params.review === "focus" ? back() : setSheet(null)} onRefresh={refresh}
        onPaywall={(limit, resume) => { parked.current = resume; setSheet(null); paywall.open(undefined, limit); }} /> : null}
    {sheet && taxonomy.isError && !params.examId && !sheet.reviewing && !sheet.entryId && <NotebookError retry={() => void taxonomy.refetch()} />}
  </View>;
}
