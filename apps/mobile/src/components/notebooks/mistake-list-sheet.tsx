import { useCallback, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { MagnifierIcon } from "@solar-icons/react-native/linear/magnifier";
import { NOTEBOOK_ENTRY_STATUSES, NOTEBOOK_ERROR_TYPES, type NotebookEntryDto } from "@mentor/types";
import { fetchNotebookEntries, type MistakeScope } from "../../lib/analysis-api.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { haptics } from "../../lib/haptics.js";
import { activeFilters, entryDue, matchesEntry } from "../../lib/notebooks-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useKeyboardOpen } from "../navigation/role-tab-bar.js";
import { AppText, Button, Skeleton } from "../ui/index.js";
import { EditorPanel } from "../vision-board/editor/editor-panel.js";
import { EntryRow } from "./entry-row.js";
import type { OpenPageApi } from "./open-page.js";
import { PageDock } from "./page-tools.js";
import { photoAspect } from "./photo-aspect.js";
import { RadioRow, TopicPicker } from "./topic-picker.js";
import { useBackLayer } from "./use-back-layer.js";
import { useNotebookTaxonomy } from "./use-notebook-taxonomy.js";

type Filter = "subject" | "status" | "reason";
const NONE: ReadonlySet<string> = new Set();

/** Web `NotebookIndexPanel`: every mistake in the notebook, whether it lies on a page or not. */
export function MistakeListSheet({ scope, page, onOpen, onStudy, onAdd, onClose }: {
  /** The filters a link came with. */
  scope: MistakeScope;
  /** The page open under the list, where its cards can be put. */
  page: OpenPageApi | null;
  onOpen: (entry: NotebookEntryDto) => void; onStudy: (entries: NotebookEntryDto[]) => void;
  /** Left out while a page is still on its way: its dock brings "Ekle". */
  onAdd?: () => void; onClose: () => void;
}) {
  const t = useTranslations("notebooks");
  const { mediaImageSource } = useAuth();
  const toast = useToast();
  const taxonomy = useNotebookTaxonomy(scope.examId);
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const { height } = useWindowDimensions();
  const [now] = useState(Date.now);
  const [filters, setFilters] = useState(scope);
  const [query, setQuery] = useState("");
  const [choosing, setChoosing] = useState<Filter | null>(null);
  const [picked, setPicked] = useState(NONE);
  const [placing, setPlacing] = useState(false);
  const typing = useKeyboardOpen();
  const close = () => { if (!placing) onClose(); };
  useBackLayer(() => choosing ? setChoosing(null) : close());

  const list = useInfiniteQuery({
    queryKey: ["notebook", "entries", filters],
    queryFn: ({ pageParam }) => fetchNotebookEntries(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ page: at, pageSize, total }) => at * pageSize < total ? at + 1 : undefined,
    // The rows of the last filter stay until the new ones are here.
    placeholderData: keepPreviousData,
  });
  const entries = list.data?.pages.flatMap(each => each.items) ?? [];
  const rows = entries.filter(entry => matchesEntry(entry, query, t(`reason_${entry.errorType}`)));
  const chosen = entries.filter(entry => picked.has(entry.id));
  const loose = page ? chosen.filter(entry => !page.cards.has(entry.id)) : [];
  const filtered = Boolean(query.trim()) || Object.values(filters).some(Boolean);

  /** A tick means a card in view: with another filter it would stand for one that is not. */
  const filter = (next: Partial<MistakeScope>) => { setFilters(old => ({ ...old, ...next })); setPicked(NONE); };
  const pick = useCallback((id: string) => {
    haptics.selection();
    setPicked(old => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  }, []);

  async function place() {
    if (!page || placing) return;
    setPlacing(true);
    const cards = await Promise.all(loose.map(async entry => ({ entry, aspect: await photoAspect(mediaImageSource(entry.url)) })));
    const full = page.place(cards);
    if (full) toast.show(full);
    onClose();
  }

  const subject = taxonomy.subjects.find(item => item.slug === filters.subjectRef);
  const topic = taxonomy.topics.find(item => item.slug === filters.topicRef && item.subjectSlug === filters.subjectRef);
  const chips: readonly { id: Filter; label: string; on: boolean }[] = [
    ...(taxonomy.subjects.length ? [{ id: "subject" as const, label: topic?.name ?? subject?.name ?? t("filterSubject"), on: Boolean(filters.subjectRef) }] : []),
    { id: "status", label: filters.status ? t(`status_${filters.status}`) : t("filterStatus"), on: Boolean(filters.status) },
    { id: "reason", label: filters.errorType ? t(`reason_${filters.errorType}`) : t("filterReason"), on: Boolean(filters.errorType) },
  ];
  const chipStyle = (on: boolean) => ({ minHeight: touchTargets.min, flexDirection: "row" as const, alignItems: "center" as const, gap: 6, paddingHorizontal: space.lg,
    borderRadius: 999, borderWidth: 1.5, borderColor: on ? palette.ctaPlayBg : palette.border, backgroundColor: on ? palette.playSelected : palette.surface });
  const chipText = (on: boolean) => ({ fontSize: 14, lineHeight: 20, fontWeight: "700" as const, color: on ? palette.playSelectedInk : palette.main });

  const empty = list.isPending ? <View style={{ gap: space.md, paddingVertical: space.md }}>{[0, 1, 2, 3].map(n => <Skeleton key={n} height={52} borderRadius={12} />)}</View>
    : list.isError ? null
      : <View style={{ gap: space.md, paddingVertical: space.lg }}>
        <AppText tone="secondary">{t(filtered ? "listFiltered" : "listEmpty")}</AppText>
        {filtered ? <Button variant="secondary" label={t("filterClear")} onPress={() => { setFilters({}); setQuery(""); setPicked(NONE); }} /> : null}
      </View>;

  return (
    <>
      {/* What is left of the page above the sheet: a tap there puts the list away. */}
      <Pressable accessible={false} importantForAccessibility="no" onPress={close} style={StyleSheet.absoluteFill} />
      <EditorPanel title={t("index")} top={Math.round(height * 0.25)} onClose={close} scroll={false}
        // While a word is typed the room above the keyboard belongs to what it finds.
        footer={typing ? null : <>
          {chosen.length && !choosing ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
            <Button style={{ flexGrow: 1 }} label={chosen.length === 1 ? t("listStudyOne") : t("listStudy", { count: chosen.length })} onPress={() => { setPicked(NONE); onStudy(chosen); }} />
            {loose.length ? <Button style={{ flexGrow: 1 }} variant="secondary" label={t("listPlace")} loading={placing} onPress={() => void place()} /> : null}
          </View> : null}
          {page ? <PageDock kind="MISTAKE" photo active="index" onPress={tool => { close(); if (tool !== "index" && !placing) page.pick(tool); }} />
            : chosen.length || !onAdd ? null : <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}><Button label={t("addTitle")} onPress={onAdd} /></View>}
        </>}>
        <View style={{ gap: space.sm, paddingBottom: space.sm }}>
          <View style={{ minHeight: 46, marginHorizontal: space.xl, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: 999, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface }}>
            <MagnifierIcon size={18} color={palette.secondary} />
            <TextInput accessibilityLabel={t("listSearch")} placeholder={t("listSearchHint")} placeholderTextColor={palette.secondary} value={query} onChangeText={setQuery}
              returnKeyType="search" autoCorrect={false} style={{ flex: 1, minHeight: 43, paddingVertical: 0, fontFamily: fontFamilyFor("600"), fontSize: 15, color: palette.main }} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}>
            {activeFilters(filters).map(({ key, without }) => (
              <Pressable key={key} accessibilityRole="button" accessibilityLabel={t("filterRemove", { filter: t(`filter_${key}`) })} onPress={() => filter(without)} style={chipStyle(true)}>
                <AppText numberOfLines={1} style={chipText(true)}>{t(`filter_${key}`)}</AppText>
                <CloseIcon size={16} color={palette.playSelectedInk} />
              </Pressable>
            ))}
            {chips.map(({ id, label, on }) => (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: choosing === id, selected: on }}
                onPress={() => setChoosing(choosing === id ? null : id)} style={chipStyle(on || choosing === id)}>
                <AppText numberOfLines={1} style={chipText(on || choosing === id)}>{label}</AppText>
                <AltArrowDownIcon size={16} color={on || choosing === id ? palette.playSelectedInk : palette.main} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
        {choosing ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.sm, paddingBottom: space.lg }} keyboardShouldPersistTaps="handled">
            {choosing === "subject" ? <TopicPicker taxonomy={taxonomy} subject={filters.subjectRef ?? null} topic={filters.topicRef ?? null} noSubject={t("all")} noTopic={t("filterTopics")}
              onPick={(subjectRef, topicRef) => filter({ subjectRef: subjectRef ?? undefined, topicRef: topicRef ?? undefined })} onDone={() => setChoosing(null)} /> : (
              <View accessibilityRole="radiogroup" accessibilityLabel={t(choosing === "status" ? "filterStatus" : "filterReason")}>
                <RadioRow label={t("filterAll")} selected={!(choosing === "status" ? filters.status : filters.errorType)}
                  onPress={() => { filter(choosing === "status" ? { status: undefined } : { errorType: undefined }); setChoosing(null); }} />
                {choosing === "status"
                  ? NOTEBOOK_ENTRY_STATUSES.map(status => <RadioRow key={status} label={t(`status_${status}`)} selected={filters.status === status} onPress={() => { filter({ status }); setChoosing(null); }} />)
                  : NOTEBOOK_ERROR_TYPES.map(errorType => <RadioRow key={errorType} label={t(`reason_${errorType}`)} selected={filters.errorType === errorType} onPress={() => { filter({ errorType }); setChoosing(null); }} />)}
              </View>)}
          </ScrollView>
        ) : (
          <FlatList data={rows} extraData={picked} keyExtractor={entry => entry.id} style={{ flex: 1, borderRadius: radii.inner, opacity: list.isPlaceholderData ? 0.5 : 1 }}
            contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.md }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
            renderItem={({ item }) => <EntryRow entry={item} picked={picked.has(item.id)} onPick={pick} onOpen={onOpen}
              badge={entryDue(item, now) ? t("listToday") : item.status === "ACTIVE" ? null : t(`status_${item.status}`)} strong={item.status === "ACTIVE"} />}
            ListEmptyComponent={empty ?? undefined}
            ListFooterComponent={list.isError ? <View accessibilityRole="alert" style={{ gap: space.sm, paddingVertical: space.lg }}>
              <AppText tone="secondary">{t("listError")}</AppText>
              <Button variant="secondary" label={t("retry")} onPress={() => void (list.isFetchNextPageError ? list.fetchNextPage() : list.refetch())} />
            </View> : list.hasNextPage ? <Button style={{ marginTop: space.md }} variant="secondary" label={t("more")} loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : undefined} />
        )}
      </EditorPanel>
    </>
  );
}
