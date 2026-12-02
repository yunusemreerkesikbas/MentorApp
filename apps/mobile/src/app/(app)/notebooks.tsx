import { useEffect, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { StarsMinimalisticIcon } from "@solar-icons/react-native/linear/stars-minimalistic";
import type { NotebookSummaryDto } from "@mentor/types";
import { MentorshipStackBar } from "../../components/mentorship/coach-identity-badges.js";
import { NotebookCoverForm } from "../../components/notebooks/notebook-cover-form.js";
import { NotebookCapacity } from "../../components/notebooks/notebook-capacity.js";
import { notebookLimit } from "../../lib/paywall.js";
import { DeskBook } from "../../components/notebooks/desk-book.js";
import { deskArrival } from "../../lib/notebooks-view.js";
import { DeskBackdrop, DeskChip, DeskNotice, DeskPackageArt, DeskPuhu, GRID_TOP, WALL_H, useDeskRoom } from "../../components/notebooks/desk-scene.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, ConfirmDialog } from "../../components/ui/index.js";
import { deleteBook, listBooks } from "../../lib/notebook-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";

/** Web `NotebooksShell`: the student's notebooks lying on a desk, a new one waiting in its wrapping. */
export default function NotebooksDesk() {
  const router = useRouter();
  const client = useQueryClient();
  const t = useTranslations("notebooks");
  const { mode, space, touchTargets } = useThemeTokens();
  const room = useDeskRoom();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height: screenHeight } = useWindowDimensions();
  const [capacity, setCapacity] = useState(false);
  const [editing, setEditing] = useState<NotebookSummaryDto | "new" | null>(null);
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
  const cellWidth = (width - space.md * 2 - 12) / 2;
  const bookWidth = Math.min(cellWidth * 0.88, 200) * 0.94;
  const quota = showQuota && maxCustom !== null ? t("deskQuota", { used: Math.min(limits!.customNotebookCount, maxCustom), max: maxCustom }) : null;
  // Puhu stands on the desk edge with his tufts ~14 dp below his box top. Large text can push the
  // heading down into him: then he, and the books after him, step down by the overlap.
  const puhuTop = WALL_H + 48 - 226 * 0.58;
  const lift = Math.max(0, headBottom + space.sm - (puhuTop + 14));
  const back = () => router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)/dashboard");
  return (
    <View style={{ flex: 1, backgroundColor: room.wood }}>
      <MentorshipStackBar title="" onBack={back} />
      <ScrollView contentContainerStyle={{ minHeight: screenHeight }}>
        <View onLayout={event => setSceneHeight(Math.max(screenHeight, event.nativeEvent.layout.height))}
          style={{ minHeight: screenHeight, paddingBottom: insets.bottom + space.xl }}>
          <DeskBackdrop width={width} height={sceneHeight} room={room} dark={mode === "dark"} />
          <View style={{ minHeight: GRID_TOP - 22 + lift, paddingTop: 22, paddingHorizontal: space.md }}>
            <View onLayout={event => setHeadBottom(event.nativeEvent.layout.y + event.nativeEvent.layout.height)} style={{ gap: space.md }}>
              <View style={{ maxWidth: "64%", gap: space.xs }}>
                <AppText variant="display" accessibilityRole="header" style={{ color: room.ink, fontWeight: "900" }}>{t("title")}</AppText>
                <AppText style={{ color: room.inkSoft, fontWeight: "600" }}>{t("deskSubtitle")}</AppText>
              </View>
              {quota ? full ? (
                <Pressable accessibilityRole="button" accessibilityLabel={quota} onPress={() => setCapacity(true)}
                  style={{ alignSelf: "flex-start", minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: 6,
                    paddingHorizontal: space.md, borderRadius: 999, backgroundColor: "rgba(29,26,22,0.14)" }}>
                  <StarsMinimalisticIcon size={13} color={room.ink} />
                  <AppText variant="caption" style={{ color: room.ink, fontWeight: "700" }}>{quota}</AppText>
                </Pressable>
              ) : (
                <View style={{ alignSelf: "flex-start", paddingHorizontal: space.md, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(29,26,22,0.10)" }}>
                  <AppText variant="caption" style={{ color: room.inkSoft, fontWeight: "700" }}>{quota}</AppText>
                </View>
              ) : null}
            </View>
          </View>
          <View style={{ position: "absolute", left: -6, top: puhuTop + lift, zIndex: 6 }}>
            <DeskPuhu waving={droppingId !== null} still={still} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4, paddingHorizontal: space.md, zIndex: 5 }}>
            {books.isPending ? [0, 1, 2].map(key => (
              <View key={key} style={{ width: cellWidth, alignItems: "center" }}>
                <View style={{ width: bookWidth, height: bookWidth * 1.414 * 0.84, borderRadius: 6, backgroundColor: "rgba(29,26,22,0.12)" }} />
              </View>
            )) : null}
            {!books.isPending && !books.isError ? items.map(item => (
              <View key={item.id} style={{ width: cellWidth, alignItems: "center" }}>
                <DeskBook item={item} width={bookWidth} room={room} dropping={droppingId === item.id} held={createdId === item.id} still={still}
                  onOpen={() => router.push({ pathname: "/(app)/notebook" as never, params: { notebookId: item.id } })}
                  onEdit={() => setEditing(item)} onDelete={() => setRemoving(item)} />
              </View>
            )) : null}
            {!books.isPending ? (
              <View style={{ width: cellWidth, alignItems: "center" }}>
                <Pressable accessibilityRole="button" accessibilityLabel={t("deskCreate")} onPress={create}
                  style={{ transform: [{ perspective: 1300 }, { rotateX: "34deg" }, { rotateZ: "6deg" }], marginBottom: -bookWidth * 0.06 }}>
                  <DeskPackageArt width={bookWidth} label={t("deskCreate")} />
                </Pressable>
              </View>
            ) : null}
          </View>
          <View style={{ marginTop: space.xl, gap: space.md, paddingHorizontal: space.md, zIndex: 5 }}>
            {books.isError ? <DeskNotice room={room} message={t("deskError")} action={t("retry")} onAction={() => void books.refetch()} /> : null}
            {failedDelete ? <DeskNotice room={room} message={t("deskDeleteError", { title: failedDelete.title ?? "" })} action={t("retry")}
              disabled={remove.isPending} onAction={() => remove.mutate(failedDelete)} /> : null}
            {books.hasNextPage && !books.isError ? <DeskChip room={room} label={t("more")} loading={books.isFetchingNextPage}
              onPress={() => void books.fetchNextPage()} /> : null}
          </View>
        </View>
      </ScrollView>
      {capacity && <NotebookCapacity count={limits?.customNotebookCount ?? 0} limit={notebookLimit(limits, "custom")} close={() => setCapacity(false)} />}
      {editing && <NotebookCoverForm book={editing === "new" ? undefined : editing} close={() => setEditing(null)} onCreated={setCreatedId} />}
      <ConfirmDialog visible={removing !== null} destructive title={t("deleteTitle", { title: removing?.title ?? "" })} message={t("deleteBody")}
        confirmLabel={t("delete")} cancelLabel={t("cancel")} onCancel={() => setRemoving(null)}
        onConfirm={() => { const book = removing; setRemoving(null); if (book) remove.mutate(book); }} />
    </View>
  );
}
