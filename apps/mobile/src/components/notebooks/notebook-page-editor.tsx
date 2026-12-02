import { useCallback, useState } from "react";
import { Alert, BackHandler, View } from "react-native";
import { useFocusEffect, usePreventRemove } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NOTEBOOK_PAPERS, type NotebookEntryDto, type NotebookPageDoc, type NotebookSummaryDto } from "@mentor/types";
import { NOTEBOOK_PAGE_MAX_ITEMS, NOTEBOOK_PAGE_MAX_STROKES, notebookPageDocSchema } from "@mentor/validation";
import { lightThemeTokens } from "@mentor/ui/tokens";

import { getPage, putPage, uploadPagePhoto } from "../../lib/notebook-api.js";
import { editNotebookInk, itemPlacement, newWriting, replacePageItem, type NotebookInkEdit, type NotebookInkHistory } from "../../lib/notebooks-view.js";
import { notebookLimit } from "../../lib/paywall.js";
import { usePaywall } from "../premium/use-paywall.js";
import { newRequestId } from "../../lib/request-id.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Chip, Skeleton, TextField } from "../ui/index.js";
import { NotebookLayerTools } from "./notebook-layer-tools.js";
import { NotebookCanvas, type NotebookCanvasTool } from "./notebook-canvas.js";
import { NotebookError, NotebookFrame } from "./notebook-frame.js";
import { NotebookPager } from "./notebook-pager.js";

/** The pager under a page; each turn goes through the unsaved-changes check, like closing the page. */
type Turn = { label: string; prev: (() => void) | null; next: (() => void) | null };
type Props = { book: NotebookSummaryDto; page: number; close: () => void; turn?: Turn };
export function NotebookPageEditor(props: Props) {
  const page = useQuery({ queryKey: ["notebook", props.book.id, "page", props.page], queryFn: () => getPage(props.page, props.book.id) });
  const t = useTranslations("notebooks");
  return page.data ? <Editor {...props} initial={page.data.doc} entries={page.data.entries} /> :
    <NotebookFrame title={t("page", { n: props.page + 1 })} onBack={props.close}
      footer={props.turn ? <NotebookPager label={props.turn.label} prev={props.turn.prev} next={props.turn.next} /> : null}>
      {page.isError ? <NotebookError retry={() => void page.refetch()} /> : <Skeleton height={260} />}
    </NotebookFrame>;
}
function Editor({ book, page, close, turn, initial, entries }: Props & { initial: NotebookPageDoc; entries: NotebookEntryDto[] }) {
  const t = useTranslations("notebooks");

  const { space, touchTargets } = useThemeTokens();
  const client = useQueryClient();

  const [original] = useState(initial);
  const [editor, setEditor] = useState<NotebookInkHistory>({ doc: initial, past: [], future: [] });
  const { doc, past, future } = editor;
  const setDoc = (update: (doc: NotebookPageDoc) => NotebookPageDoc) =>
    setEditor(old => ({ ...old, doc: update(old.doc), future: [] }));
  const editInk = (action: NotebookInkEdit) => setEditor(old => editNotebookInk(old, action));

  const [selected, setSelected] = useState<string | null>(null);
  const [tool, setTool] = useState<NotebookCanvasTool | null>(null);

  const selectedItem = doc.items.find(i => i.id === selected);
  const canAdd = doc.items.length < NOTEBOOK_PAGE_MAX_ITEMS;
  // A used-up free photo allowance: the web opens its paywall; without a store the pickers hide.
  const paywall = usePaywall();
  const photoLimit = notebookLimit(book.limits, "photo");
  const canPhoto = canAdd && (!photoLimit || paywall.canSell);
  const valid = notebookPageDocSchema.safeParse(doc).success;
  const dirty = doc.ink !== original.ink || doc.items !== original.items || doc.paper !== original.paper;
  const upload = useMutation({
    mutationFn: uploadPagePhoto,
    onSuccess: image => {
      if (!image) return;
      const layerId = newRequestId();
      setSelected(layerId);
      setDoc(old => {
        const base = itemPlacement(old, layerId);
        const aspect = image.width > 0 && image.height > 0
          ? Math.max(0.05, Math.min(20, image.width / image.height))
          : 1;
        const height = Math.max(8, Math.min(base.height, base.width / aspect));
        return { ...old, items: [...old.items, { ...base, width: Math.max(8, height * aspect), height,
          kind: "image", storageKey: image.key, frame: "none", url: image.uri }] };
      });
    },
  });
  const save = useMutation({ mutationFn: () => putPage(page, notebookPageDocSchema.parse(doc), book.id), onSuccess: async data => {
    client.setQueryData(["notebook", book.id, "page", page], data);
    await client.invalidateQueries({ queryKey: ["notebook"] });
    close();
  } });
  const busy = upload.isPending || save.isPending;
  const leave = useCallback((go: () => void) => {
    if (busy) return;
    if (!dirty) { go(); return; }
    Alert.alert(t("pending"), undefined, [
      { text: t("stay"), style: "cancel" },
      { text: t("discard"), style: "destructive", onPress: go },
    ]);
  }, [busy, dirty, t]);
  const closePage = useCallback(() => leave(close), [leave, close]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      closePage();
      return true;
    });
    return () => subscription.remove();
  }, [closePage]));
  usePreventRemove(dirty || busy, ({ repeat }) => leave(repeat));
  const toolStyle = { minHeight: touchTargets.min };
  const historyStyle = { ...toolStyle, paddingHorizontal: space.sm };
  const toolbar = <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
    <Chip label={t("draw")} selected={tool === "pen"} style={toolStyle}
      onPress={busy || doc.ink.length >= NOTEBOOK_PAGE_MAX_STROKES ? undefined : () => setTool("pen")} />
    <Chip label={t("eraser")} selected={tool === "eraser"} style={toolStyle} onPress={busy ? undefined : () => setTool("eraser")} />
    <Button label={t("undo")} variant="secondary" style={historyStyle} disabled={busy || !past.length} onPress={() => editInk({ type: "undo" })} />
    <Button label={t("redo")} variant="secondary" style={historyStyle} disabled={busy || !future.length} onPress={() => editInk({ type: "redo" })} />
    {tool && <Chip label={t("done")} onPress={busy ? undefined : () => setTool(null)} style={toolStyle} />}
  </View>;
  const pager = turn ? <NotebookPager label={turn.label} prev={turn.prev && (() => leave(turn.prev!))} next={turn.next && (() => leave(turn.next!))} /> : null;
  return <NotebookFrame title={t("page", { n: page + 1 })} onBack={closePage} scroll={!tool} toolbar={toolbar} footer={pager}>
    <NotebookCanvas doc={doc} entries={entries} tool={busy ? null : tool} selected={selected} onSelect={setSelected}
      onStroke={stroke => editInk({ type: "draw", stroke })} onErase={ids => editInk({ type: "erase", ids })} />
    <View style={{ gap: space.sm }}>
      {selectedItem?.kind === "text" &&
        <TextField multiline maxLength={280} editable={!busy} label={t("writing")} value={selectedItem.text}
          onChangeText={text => setDoc(old => replacePageItem(old, { ...selectedItem, text }))} />}
      {selectedItem && !busy && <NotebookLayerTools item={selectedItem} change={item => setDoc(old => replacePageItem(old, item))}
        remove={() => { setDoc(old => ({ ...old, items: old.items.filter(i => i.id !== selected) })); setSelected(null); }} />}
      <Button label={t("write")} variant="secondary" disabled={!canAdd || busy} onPress={() => {
        const item = newWriting(doc, newRequestId(), lightThemeTokens.main);
        setDoc(old => ({ ...old, items: [...old.items, item] })); setSelected(item.id); setTool(null);
      }} />
      {canPhoto && (["camera", "gallery"] as const).map(source => <Button key={source} label={t(source)} variant="secondary" disabled={busy} onPress={() => photoLimit ? paywall.open(undefined, photoLimit) : upload.mutate(source)} />)}
      <AppText variant="caption">{t("paper")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{NOTEBOOK_PAPERS.map(paper =>
        <Chip key={paper} label={t(paper)} selected={paper === doc.paper} onPress={busy || paper === doc.paper ? undefined : () => setDoc(old => ({ ...old, paper }))} />)}</View>
      {upload.isError && <AppText tone="danger">{t("imageError")}</AppText>}
      {save.isError && <AppText tone="danger">{save.error.message || t("error")}</AppText>}
      <Button label={t("save")} disabled={!dirty || !valid || busy} loading={save.isPending} onPress={() => save.mutate()} />
    </View>
  </NotebookFrame>;
}
