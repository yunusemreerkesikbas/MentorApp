import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { PenNewSquareIcon } from "@solar-icons/react-native/linear/pen-new-square";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import { groupChatsByDay } from "@mentor/core";
import type { CoachConversationDto } from "@mentor/types";
import { art } from "../../lib/art.js";
import { deleteCoachConversation } from "../../lib/coach-api.js";
import { mergeCoachPages } from "../../lib/coach-chat-state.js";
import { coachConversationList } from "../../lib/coach-message-history.js";
import { haptics } from "../../lib/haptics.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { ActionSheet, LedgeButton } from "../panel/primitives.js";
import { SheetError } from "../settings/sheet-error.js";
import { AppText, Button, ConfirmDialog, DraggableSheet, Skeleton } from "../ui/index.js";
import { CoachSettingsSheet } from "./coach-settings-sheet.js";

interface CoachHistorySheetProps {
  visible: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}

/** "Sohbetlerin": the student's chats by day, with Puhu's settings one tap away. */
export function CoachHistorySheet({ visible, onClose, ...list }: CoachHistorySheetProps) {
  const t = useTranslations("coach");
  const common = useTranslations("common");
  const insets = useSafeAreaInsets();
  const { palette, radii, touchTargets } = useThemeTokens();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return <DraggableSheet visible={visible} onClose={onClose} closeLabel={common("close")} scrollable
    bodyContentStyle={styles.body}
    header={<View style={styles.header}>
      <AppText accessibilityRole="header" style={styles.heading}>{t("threads_title")}</AppText>
      <Pressable accessibilityRole="button" onPress={() => { haptics.selection(); setSettingsOpen(true); }}
        style={({ pressed }) => [styles.settings, {
          minHeight: touchTargets.min, borderRadius: radii.pill, borderColor: palette.border,
          backgroundColor: pressed ? palette.surfaceHover : palette.surface,
        }]}>
        <Image source={art.puhuDefault} contentFit="contain" accessible={false} style={styles.settingsFace} />
        <AppText style={styles.settingsLabel}>{t("settings_title")}</AppText>
      </Pressable>
    </View>}
    footer={<View style={[styles.footer, { borderTopColor: palette.playLine, paddingBottom: insets.bottom + 12 }]}>
      <LedgeButton accessibilityLabel={t("new_chat_cta")} onPress={() => { list.onSelect(null); onClose(); }}>
        {(ink) => <>
          <PenNewSquareIcon size={20} color={ink} />
          <AppText numberOfLines={1} style={[styles.cta, { color: ink }]}>{t("new_chat_cta")}</AppText>
        </>}
      </LedgeButton>
    </View>}>
    <ChatList {...list} onClose={onClose} />
    {/* Inside the sheet: iOS only opens a second modal from the one on screen. */}
    <CoachSettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
  </DraggableSheet>;
}

function ChatList({ selectedId, onSelect, onDeleted, onClose }: Omit<CoachHistorySheetProps, "visible">) {
  const t = useTranslations("coach");
  const tPuhu = useTranslations("puhu");
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const toast = useToast();
  const chats = useInfiniteQuery(coachConversationList());
  const pages = chats.data?.pages;
  const groups = useMemo(() => pages && groupChatsByDay(mergeCoachPages(pages), new Date(), locale), [pages, locale]);
  const [menuFor, setMenuFor] = useState<CoachConversationDto | null>(null);
  const [confirming, setConfirming] = useState<CoachConversationDto | null>(null);
  const remove = useMutation({
    mutationFn: deleteCoachConversation,
    onSuccess: (_, id) => {
      onDeleted(id);
      const { queryKey } = coachConversationList();
      // Out of the list before the refetch lands, or the faded row would come back for a moment.
      queryClient.setQueryData(queryKey, (list) => list && ({
        ...list,
        pages: list.pages.map((page) => ({ ...page, items: page.items.filter((item) => item.id !== id) })),
      }));
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.show(error instanceof ApiClientError ? error.body.message : tPuhu("deleteFailed")),
  });

  if (!groups) {
    return chats.isFetching
      ? <View style={styles.bones}>{[210, 180, 236, 196, 220].map((width) => <View key={width} style={styles.bone}>
          <Skeleton width={width} height={16} />
          <Skeleton width={96} height={12} />
        </View>)}</View>
      : <SheetError message={t("threads_error")} onRetry={() => void chats.refetch()} />;
  }
  if (groups.length === 0) {
    return <View style={styles.empty}>
      <Image source={art.puhuDefault} contentFit="contain" accessible={false} style={styles.emptyArt} />
      <AppText style={styles.emptyTitle}>{t("threads_empty")}</AppText>
      <AppText tone="secondary" style={styles.centered}>{t("threads_empty_body")}</AppText>
    </View>;
  }
  const fixedNames = { today: t("threads_today"), yesterday: t("threads_yesterday"), week: t("threads_week"), month: "" };
  return <>
    {/* ponytail: not virtualized, 20 rows per tap; a FlatList once students load hundreds. */}
    {groups.map((group) => <View key={group.key}>
      <AppText accessibilityRole="header" tone="secondary" style={styles.group}>{group.label ?? fixedNames[group.id]}</AppText>
      {group.rows.map(({ chat, when }) => <ChatRow key={chat.id} chat={chat} when={when} selected={chat.id === selectedId}
        deleting={remove.isPending && remove.variables === chat.id}
        onPress={() => { haptics.selection(); onSelect(chat.id); onClose(); }} onMenu={() => setMenuFor(chat)} />)}
    </View>)}
    {chats.hasNextPage ? <View style={styles.older}>
      {chats.isFetchNextPageError && !chats.isFetchingNextPage
        ? <AppText accessibilityRole="alert" variant="caption" tone="secondary" style={styles.centered}>{t("threads_older_error")}</AppText> : null}
      <Button label={t("threads_older")} variant="secondary" loading={chats.isFetchingNextPage} onPress={() => void chats.fetchNextPage()} />
    </View> : null}
    <ActionSheet title={menuFor?.title ?? null} onClose={() => setMenuFor(null)}
      actions={[{ label: tPuhu("menuDelete"), tone: "danger", Icon: TrashBinTrashIcon, onPress: () => setConfirming(menuFor) }]} />
    <ConfirmDialog visible={confirming !== null} destructive title={tPuhu("deleteTitle")}
      message={tPuhu("deleteMessage", { title: confirming?.title ?? "" })}
      confirmLabel={tPuhu("deleteYes")} cancelLabel={tPuhu("deleteNo")}
      onCancel={() => setConfirming(null)}
      onConfirm={() => { if (confirming) remove.mutate(confirming.id); setConfirming(null); }} />
  </>;
}

function ChatRow({ chat, when, selected, deleting, onPress, onMenu }: {
  chat: CoachConversationDto;
  when: string;
  selected: boolean;
  deleting: boolean;
  onPress: () => void;
  onMenu: () => void;
}) {
  const t = useTranslations("coach");
  const tPuhu = useTranslations("puhu");
  const { palette, radii, touchTargets } = useThemeTokens();
  const line = [
    selected ? t("threads_open") : when,
    !selected && chat.origin?.type === "COMMUNITY_THREAD" ? tPuhu("communitySource") : null,
    // A listed chat has a message, so 0 means the count is not known.
    chat.messageCount > 0 ? t(chat.messageCount === 1 ? "threads_messages_one" : "threads_messages", { count: chat.messageCount }) : null,
  ].filter(Boolean).join(" · ");
  return <View style={[styles.row, { borderRadius: radii.inner, opacity: deleting ? 0.4 : 1, backgroundColor: selected ? palette.playSelected : undefined }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${chat.title}, ${line}`}
      accessibilityState={{ selected, disabled: deleting, busy: deleting }} disabled={deleting} onPress={onPress}
      style={({ pressed }) => [styles.rowText, { borderRadius: radii.inner, backgroundColor: pressed && !selected ? palette.surfaceHover : undefined }]}>
      <AppText numberOfLines={1} style={[styles.title, { color: selected ? palette.playSelectedInk : palette.main }]}>{chat.title}</AppText>
      <AppText style={[styles.line, { color: selected ? palette.playSelectedInk : palette.secondary }]}>{line}</AppText>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={tPuhu("menuAria", { title: chat.title })}
      accessibilityState={{ disabled: deleting }} disabled={deleting} onPress={() => { haptics.selection(); onMenu(); }}
      style={[styles.menu, { width: touchTargets.min, height: touchTargets.min }]}>
      <MenuDotsIcon size={20} color={selected ? palette.playSelectedInk : palette.secondary} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  // Wraps the settings pill under the title when the two do not fit side by side.
  header: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, paddingLeft: 20, paddingRight: 16, paddingBottom: 4 },
  heading: { fontSize: 22, lineHeight: 28, fontWeight: "800" },
  settings: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 8, paddingRight: 12, borderWidth: 1 },
  settingsFace: { width: 26, height: 28 },
  settingsLabel: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
  body: { paddingHorizontal: 8, paddingBottom: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cta: { fontSize: 16, lineHeight: 22, fontWeight: "800" },
  group: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4, fontSize: 13, lineHeight: 18, fontWeight: "700" },
  row: { minHeight: 58, flexDirection: "row", alignItems: "center" },
  rowText: { flex: 1, minWidth: 0, minHeight: 58, justifyContent: "center", paddingLeft: 12, paddingVertical: 8 },
  title: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
  line: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  menu: { alignItems: "center", justifyContent: "center" },
  older: { gap: 8, paddingHorizontal: 12, paddingTop: 12 },
  bones: { paddingHorizontal: 12, paddingTop: 12 },
  bone: { minHeight: 58, justifyContent: "center", gap: 8 },
  empty: { alignItems: "center", gap: 4, paddingHorizontal: 24, paddingVertical: 16 },
  emptyArt: { width: 104, height: 110, marginBottom: 8 },
  emptyTitle: { fontSize: 17, lineHeight: 23, fontWeight: "800", textAlign: "center" },
  centered: { textAlign: "center" },
});
