import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { StarsMinimalisticIcon } from "@solar-icons/react-native/linear/stars-minimalistic";
import { TrashBinMinimalisticIcon } from "@solar-icons/react-native/linear/trash-bin-minimalistic";
import type { NotebookSummaryDto } from "@mentor/types";
import { ActionSheet } from "../../components/panel/primitives.js";
import { NotebookCoverForm } from "../../components/notebooks/notebook-cover-form.js";
import { NotebookCapacity } from "../../components/notebooks/notebook-capacity.js";
import { notebookLimit } from "../../lib/paywall.js";
import { DeskBook } from "../../components/notebooks/desk-book.js";
import { BOOK_RATIO } from "../../components/notebooks/notebook-book.js";
import { deskArrival } from "../../lib/notebooks-view.js";
import { DESK_LIFT, DeskBackdrop, DeskChip, DeskLight, DeskNotice, DeskPackageArt, DeskPuhu, WALL_H, useDeskRoom } from "../../components/notebooks/desk-scene.js";
import { SceneButton } from "../../components/notebooks/scene-button.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, ConfirmDialog } from "../../components/ui/index.js";
import { deleteBook, listBooks } from "../../lib/notebook-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";

/** Web `NotebooksShell`: the student's notebooks lying on a desk, a new one waiting in its wrapping. */
export default function NotebooksDesk() {
  const router = useRouter();
  const client = useQueryClient();
  const t = useTranslations("notebooks");
  const { mode, space } = useThemeTokens();
  const room = useDeskRoom();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height: screenHeight } = useWindowDimensions();
  const [capacity, setCapacity] = useState(false);
  const [editing, setEditing] = useState<NotebookSummaryDto | "new" | null>(null);
  const [menu, setMenu] = useState<NotebookSummaryDto | null>(null);
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));
  const [removing, setRemoving] = useState<NotebookSummaryDto | null>(null);
  const [failedDelete, setFailedDelete] = useState<NotebookSummaryDto | null>(null);
  const [droppingId, setDroppingId] = useState<string | null>(null);
  const [sceneHeight, setSceneHeight] = useState(screenHeight);
  const [headBottom, setHeadBottom] = useState(0);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const books = useInfiniteQuery({ queryKey: ["notebook", "desk"], initialPageParam: 1, queryFn: ({ pageParam }) => listBooks(pageParam),
    getNextPageParam: p => p.page * p.pageSize < p.total ? p.page + 1 : undefined });
  const items = books.data?.pages.flatMap(p => p.items) ?? [];
  const limits = items.find(book => book.limits)?.limits;
  const maxCustom = limits?.maxCustomNotebooks ?? null;
  const showQuota = Boolean(limits && !limits.isPremium && maxCustom !== null && maxCustom > 0);
  const full = maxCustom !== null && (limits?.customNotebookCount ?? 0) >= maxCustom;
  const remove = useMutation({ mutationFn: (book: NotebookSummaryDto) => deleteBook(book.id),
    onMutate: () => setFailedDelete(null),
    onError: (_error, book) => setFailedDelete(book),
    onSettled: () => client.invalidateQueries({ queryKey: ["notebook"] }) });

  // The notebook the form just made stays off the desk (held from its first render) while the form is
  // up, then the first one opens straight away (web) and any later one falls in.
  const ids = items.map(item => item.id).join(",");
  useEffect(() => {
    const next = deskArrival(createdId, items, editing !== null);
    if (next.kind === "idle") return;
    if (next.kind === "hold") return;
    setCreatedId(null);
    if (next.kind === "open") router.push({ pathname: "/(app)/notebook" as never, params: { notebookId: next.id } });
    else if (next.kind === "drop" && !still) setDroppingId(next.id);
  }, [ids, editing, createdId]);

  // Its own effect: a later list or form change must not cancel the drop and leave Puhu waving.
  useEffect(() => {
    if (!droppingId) return;
    const timer = setTimeout(() => setDroppingId(null), 1400);
    return () => clearTimeout(timer);
  }, [droppingId]);

  const create = () => {
    if (limits && !limits.isPremium && full) return setCapacity(true);
    setEditing("new");
  };
  // The web phone's grid: two cells side by side, the book filling 88 % of one.
  const margin = 14;
  const cellWidth = (width - margin * 2) / 2;
  const bookWidth = Math.min(cellWidth * 0.88, 200);
  const quota = showQuota && maxCustom !== null ? t("deskQuota", { used: Math.min(limits!.customNotebookCount, maxCustom), max: maxCustom }) : null;
  const dark = mode === "dark";
  // The scene fills the screen, so the status bar stands on the wall and the wall grows by it. Puhu
  // stands on the desk edge with his tufts 49 dp above it; large text can push the heading down into
  // him, and then the wall grows until it clears him, so the heading never runs onto the wood.
  const wall = Math.max(WALL_H + insets.top, headBottom + space.sm + 49);
  const back = () => router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)/dashboard");
  const quotaChip = { minHeight: 34, maxWidth: width - margin * 2 - 124, flexDirection: "row" as const, alignItems: "center" as const, gap: 6,
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: room.chip, boxShadow: DESK_LIFT };
  const quotaText = <AppText variant="caption" style={{ flexShrink: 1, color: room.chipInk, fontWeight: "800" }}>{quota}</AppText>;
  return (
    <View style={{ flex: 1, backgroundColor: room.wood }}>
      <ScrollView contentContainerStyle={{ minHeight: screenHeight }}>
        <View onLayout={event => setSceneHeight(Math.max(screenHeight, event.nativeEvent.layout.height))}
          style={{ minHeight: screenHeight, paddingBottom: insets.bottom + space.xl }}>
          <DeskBackdrop width={width} height={sceneHeight} room={room} dark={dark} wall={wall} />
          <View style={{ height: wall + 24, paddingTop: insets.top + 60, paddingLeft: 20 }}>
            {/* Beside the window, whose frame starts at 67 % of the width. */}
            <View onLayout={event => setHeadBottom(event.nativeEvent.layout.y + event.nativeEvent.layout.height)}
              style={{ width: width * 0.67 - 32, gap: space.sm }}>
              <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
                style={{ fontFamily: "Fraunces_Notebook", fontSize: 34, letterSpacing: -0.5, color: room.ink }}>{t("title")}</Text>
              <AppText style={{ fontSize: 14, lineHeight: 20, color: room.inkSoft, fontWeight: "600" }}>{t("deskSubtitle")}</AppText>
            </View>
          </View>
          <View style={{ minHeight: 58, paddingHorizontal: margin, paddingBottom: space.sm, alignItems: "flex-end", zIndex: 7 }}>
            {quota ? full ? (
              <Pressable accessibilityRole="button" accessibilityLabel={quota} hitSlop={6} onPress={() => setCapacity(true)} style={quotaChip}>
                <StarsMinimalisticIcon size={14} color={room.chipInk} />
                {quotaText}
              </Pressable>
            ) : <View style={quotaChip}>{quotaText}</View> : null}
          </View>
          <View style={{ position: "absolute", left: 8, top: wall - 63, zIndex: 6 }}>
            <DeskPuhu waving={droppingId !== null} still={still} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: margin, zIndex: 5 }}>
            {books.isPending ? [0, 1, 2].map(key => (
              <View key={key} style={{ width: cellWidth, height: bookWidth * BOOK_RATIO * 0.9, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: bookWidth, height: bookWidth * BOOK_RATIO * 0.83, borderRadius: 6,
                  backgroundColor: dark ? "rgba(246,236,221,0.12)" : "rgba(29,26,22,0.12)" }} />
              </View>
            )) : null}
            {!books.isPending && !books.isError ? items.map(item => (
              <View key={item.id} style={{ width: cellWidth, alignItems: "center" }}>
                <DeskBook item={item} width={bookWidth} room={room} dropping={droppingId === item.id} held={createdId === item.id} still={still}
                  onOpen={() => router.push({ pathname: "/(app)/notebook" as never, params: { notebookId: item.id } })}
                  onMenu={() => setMenu(item)} />
              </View>
            )) : null}
            {!books.isPending ? (
              <View style={{ width: cellWidth, alignItems: "center" }}>
                <Pressable accessibilityRole="button" accessibilityLabel={t("deskCreate")} onPress={create}
                  style={{ transform: [{ perspective: 1300 }, { rotateX: "34deg" }, { rotateZ: "6deg" }], marginBottom: -bookWidth * BOOK_RATIO * 0.1 }}>
                  <DeskPackageArt width={bookWidth} label={t("deskCreate")} room={room} />
                </Pressable>
              </View>
            ) : null}
          </View>
          {books.isSuccess && !books.hasNextPage && !items.some(item => item.kind === "CUSTOM") ? (
            <AppText style={{ marginTop: space.lg, paddingHorizontal: space.xl, textAlign: "center", fontWeight: "700", color: dark ? room.ink : "#2a1608" }}>
              {t("deskFirst")}</AppText>
          ) : null}
          <View style={{ marginTop: space.xl, gap: space.md, paddingHorizontal: space.md, zIndex: 5 }}>
            {books.isError ? <DeskNotice room={room} message={t("deskError")} action={t("retry")} onAction={() => void books.refetch()} /> : null}
            {failedDelete ? <DeskNotice room={room} message={t("deskDeleteError", { title: failedDelete.title ?? "" })} action={t("retry")}
              disabled={remove.isPending} onAction={() => remove.mutate(failedDelete)} /> : null}
            {books.hasNextPage && !books.isError ? <DeskChip room={room} label={t("more")} loading={books.isFetchingNextPage}
              onPress={() => void books.fetchNextPage()} /> : null}
          </View>
        </View>
      </ScrollView>
      <DeskLight room={room} dark={dark} />
      <SceneButton label={t("back")} onPress={back} style={{ position: "absolute", left: space.md, top: insets.top + space.sm }}>
        <AltArrowLeftIcon size={22} color={room.chipInk} />
      </SceneButton>
      <ActionSheet title={menu ? menu.title ?? t("name") : null} onClose={() => setMenu(null)} onDismiss={dismiss.flush} actions={menu ? [
        { label: t("edit"), Icon: Pen2Icon, onPress: () => dismiss.queue(() => setEditing(menu)) },
        { label: t("delete"), tone: "danger", Icon: TrashBinMinimalisticIcon, onPress: () => dismiss.queue(() => setRemoving(menu)) },
      ] : []} />
      {capacity && <NotebookCapacity count={limits?.customNotebookCount ?? 0} limit={notebookLimit(limits, "custom")} close={() => setCapacity(false)} />}
      {editing && <NotebookCoverForm book={editing === "new" ? undefined : editing} close={() => setEditing(null)} onCreated={setCreatedId} />}
      <ConfirmDialog visible={removing !== null} destructive title={t("deleteTitle", { title: removing?.title ?? "" })} message={t("deleteBody")}
        confirmLabel={t("delete")} cancelLabel={t("cancel")} onCancel={() => setRemoving(null)}
        onConfirm={() => { const book = removing; setRemoving(null); if (book) remove.mutate(book); }} />
    </View>
  );
}
