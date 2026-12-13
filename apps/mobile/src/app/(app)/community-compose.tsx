import { useEffect, useRef, useState, type ComponentRef, type ComponentType } from "react";
import { ActivityIndicator, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ApiClientError } from "@mentor/api-client";
import type { AttachmentInput } from "@mentor/validation";
import { forumPollInputSchema } from "@mentor/validation";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import { ChecklistMinimalisticIcon } from "@solar-icons/react-native/linear/checklist-minimalistic";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { GalleryAddIcon } from "@solar-icons/react-native/linear/gallery-add";
import { TagIcon } from "@solar-icons/react-native/linear/tag";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AttachSheet, AttachmentStrip, useForumAttachments } from "../../components/community/attachment-picker.js";
import { CommunityAvatar } from "../../components/community/community-avatar.js";
import { CommunityComposerTags } from "../../components/community/community-composer-tags.js";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunityTextLink } from "../../components/community/community-surface.js";
import { Pill } from "../../components/community/pill.js";
import { useCommunityNav, type ComposeMode } from "../../components/community/use-community-nav.js";
import { ZoneIcon } from "../../components/community/zone-icon.js";
import { useKeyboardOpen } from "../../components/navigation/role-tab-bar.js";
import { ActionSheet, FormSheet } from "../../components/panel/primitives.js";
import { AppText, Button, ConfirmDialog, SlidingTabs, TextField } from "../../components/ui/index.js";
import { hasDraft, roomAccess } from "../../lib/community-view.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { listForumTags, listForumZones, postZoneThread } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

const BODY_MAX = 4000;
const TITLE_MIN = 5;
/** The counter shows up for the last stretch only. */
const COUNTER_FROM = BODY_MAX - 200;

const POLL_DURATIONS = [
  { minutes: 60, key: "poll_duration_1h" },
  { minutes: 1440, key: "poll_duration_1d" },
  { minutes: 4320, key: "poll_duration_3d" },
  { minutes: 10080, key: "poll_duration_7d" },
] as const;

/** The full-screen page for a new post or question; its tools ride the keyboard. */
export default function CommunityComposeScreen() {
  const params = useLocalSearchParams<{ mode?: string; zoneId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const queryClient = useQueryClient();
  const { openRooms } = useCommunityNav();
  const { availability } = useAppAvailability();
  const { user } = useAuth();
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const common = useTranslations("common");
  const copy = useCommunityCopy();
  const toast = useToast();
  const picker = useForumAttachments();

  const [mode, setMode] = useState<ComposeMode>(params.mode === "QA" ? "QA" : "CHAT");
  const [pickedZoneId, setPickedZoneId] = useState(params.zoneId ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [poll, setPoll] = useState<{ options: string[]; minutes: number } | null>(null);
  const [sheet, setSheet] = useState<"zone" | "photo" | "tags" | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bodyInput = useRef<ComponentRef<typeof TextInput>>(null);

  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones, enabled: Boolean(availability?.forum) });
  const tags = useQuery({ queryKey: ["forum", "tags"], queryFn: listForumTags, enabled: tagIds.length > 0 });
  const rooms = (zones.data ?? []).filter((zone) => zone.type === mode && roomAccess(zone).canPost);
  const room = rooms.find((zone) => zone.id === pickedZoneId) ?? rooms[0] ?? null;
  const isQuestion = mode === "QA";
  const titleLength = title.trim().length;
  const ready = Boolean(room) && body.trim() !== "" && (!isQuestion || titleLength >= TITLE_MIN) && !sending;

  function close() {
    if (sending) return;
    if (hasDraft({ title: isQuestion ? title : "", body, photoCount: picker.items.length, pollOptions: poll?.options ?? [] })) {
      Keyboard.dismiss();
      setLeaveOpen(true);
    } else router.back();
  }
  // The system back button asks too. The latest `close` is read through a ref, so typing does not re-subscribe.
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  useFocusEffect(useRef(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { closeRef.current(); return true; });
    return () => subscription.remove();
  }).current);

  function openSheet(next: "zone" | "photo" | "tags") {
    haptics.selection();
    Keyboard.dismiss();
    setSheet(next);
  }

  function togglePoll() {
    haptics.selection();
    if (picker.items.length > 0) return toast.show(copy("compose_poll_or_photo"));
    setPoll((current) => (current ? null : { options: ["", ""], minutes: 1440 }));
  }

  async function submit() {
    if (!ready || !room) return;
    let pollInput;
    if (poll) {
      const parsed = forumPollInputSchema.safeParse({
        options: poll.options.map((option) => option.trim()).filter(Boolean),
        durationMinutes: poll.minutes,
      });
      if (!parsed.success) return setError(t("poll_validation_error"));
      pollInput = parsed.data;
    }
    Keyboard.dismiss();
    setSending(true);
    setError(null);
    let attachments: AttachmentInput[];
    try {
      attachments = await picker.uploadAll();
    } catch {
      picker.setError(t("attach_failed"));
      setSending(false);
      return;
    }
    try {
      const created = await postZoneThread({
        attachments,
        zoneId: room.id,
        body: body.trim(),
        ...(isQuestion ? { title: title.trim() } : {}),
        ...(tagIds.length > 0 ? { tagIds } : {}),
        ...(pollInput ? { poll: pollInput } : {}),
      });
      haptics.success();
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
      router.replace({ pathname: "/(app)/community-thread", params: { id: created.id, kind: isQuestion ? "question" : "thread" } });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t("composer_error"));
      setSending(false);
    }
  }

  const inputColors = { color: palette.main };
  return (
    <View style={[styles.screen, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel={common("close")} onPress={close} style={styles.icon}>
          <CloseIcon size={24} color={palette.main} strokeWidth={1.75} />
        </Pressable>
        <SlidingTabs size="small" accessibilityLabel={copy("compose_kind")} value={mode} style={styles.kinds}
          onChange={(next) => { setMode(next); setError(null); }}
          items={[{ id: "CHAT", label: t("composer_mode_post") }, { id: "QA", label: t("composer_mode_question") }]} />
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready, busy: sending }} disabled={!ready}
          accessibilityLabel={isQuestion ? copy("question_submit") : t("post_thread_cta")}
          onPress={() => void submit()} hitSlop={2}
          style={({ pressed }) => [styles.submit, {
            backgroundColor: ready || sending ? palette.ctaPlayBg : palette.surfaceAlt,
            borderBottomColor: ready || sending ? palette.ctaPlayEdge : palette.border,
            opacity: pressed ? 0.8 : 1,
          }]}>
          {sending ? <ActivityIndicator size="small" color={palette.ctaPlayInk} /> : (
            <AppText style={[styles.submitLabel, { color: ready ? palette.ctaPlayInk : palette.muted }]}>
              {isQuestion ? copy("compose_ask") : t("post_thread_cta")}
            </AppText>
          )}
        </Pressable>
      </View>

      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.author}>
          <CommunityAvatar name={user?.displayName ?? t("unknown_author")} avatarUrl={user?.avatarUrl ?? null} size={40} />
          {room ? (
            <Pressable accessibilityRole={rooms.length > 1 ? "button" : "text"} accessibilityLabel={copy("compose_room", { name: room.title })}
              disabled={rooms.length < 2 || sending} onPress={() => openSheet("zone")} style={styles.room}>
              <ZoneIcon type={room.type} size={18} color={palette.secondary} />
              <AppText numberOfLines={1} style={styles.roomName}>{room.title}</AppText>
              {rooms.length > 1 ? <AltArrowDownIcon size={17} color={palette.muted} strokeWidth={2} /> : null}
            </Pressable>
          ) : zones.isSuccess ? (
            <View style={styles.noRoom}>
              <AppText tone="secondary">{t("composer_no_zone")}</AppText>
              <CommunityTextLink label={copy("rooms_title")} onPress={openRooms} />
            </View>
          ) : null}
        </View>

        {isQuestion ? (
          <>
            <TextInput key="title" autoFocus accessibilityLabel={t("thread_title_label")} placeholder={copy("compose_title")}
              placeholderTextColor={palette.muted} value={title} onChangeText={setTitle} maxLength={200} editable={!sending}
              multiline submitBehavior="submit" returnKeyType="next" onSubmitEditing={() => bodyInput.current?.focus()}
              scrollEnabled={false} style={[styles.title, inputColors]} />
            {titleLength > 0 && titleLength < TITLE_MIN && body.trim() ? (
              <AppText variant="caption" tone="secondary" style={styles.inset}>{copy("edit_short_title")}</AppText>
            ) : null}
          </>
        ) : null}
        <TextInput key={`body-${mode}`} ref={bodyInput} autoFocus={!isQuestion} multiline scrollEnabled={false}
          accessibilityLabel={isQuestion ? copy("question_content_label") : t("thread_body_label")}
          placeholder={isQuestion ? copy("compose_question_body") : copy("composer_prompt")}
          placeholderTextColor={palette.muted} value={body} onChangeText={setBody} maxLength={BODY_MAX} editable={!sending}
          style={[styles.body, inputColors, poll || picker.items.length > 0 ? styles.bodyShort : null]} />
        {body.length >= COUNTER_FROM ? (
          <AppText variant="caption" tone="secondary" tabularNums style={styles.counter}>{`${body.length}/${BODY_MAX}`}</AppText>
        ) : null}

        <View style={styles.inset}><AttachmentStrip picker={picker} disabled={sending} size={112} /></View>

        {poll ? (
          <PollEditor poll={poll} onChange={setPoll} disabled={sending} />
        ) : null}

        {tagIds.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={copy("compose_tags")} disabled={sending} onPress={() => openSheet("tags")} style={styles.tags}>
            {tagIds.map((id) => (
              <AppText key={id} style={[styles.tag, { color: palette.playSelectedInk }]}>
                {`#${tags.data?.find((tag) => tag.id === id)?.name ?? "…"}`}
              </AppText>
            ))}
          </Pressable>
        ) : null}
      </ScrollView>

      {error ? <AppText accessibilityLiveRegion="polite" tone="danger" style={styles.error}>{error}</AppText> : null}
      <View style={[styles.tools, { borderTopColor: palette.border, paddingBottom: keyboardOpen ? 0 : insets.bottom }]}>
        <Tool icon={GalleryAddIcon} label={copy("compose_photo")} disabled={sending}
          onPress={() => (poll ? toast.show(copy("compose_poll_or_photo")) : openSheet("photo"))} />
        <Tool icon={TagIcon} label={copy("compose_tag")} disabled={sending} onPress={() => openSheet("tags")} />
        <Tool icon={ChecklistMinimalisticIcon} label={t("poll_title")} selected={Boolean(poll)} disabled={sending} onPress={togglePoll} />
      </View>

      <ActionSheet title={sheet === "zone" ? t("composer_zone_label") : null} onClose={() => setSheet(null)}
        actions={rooms.map((zone) => ({ label: zone.title, onPress: () => setPickedZoneId(zone.id) }))} />
      <AttachSheet picker={picker} open={sheet === "photo"} onClose={() => setSheet(null)} />
      <FormSheet visible={sheet === "tags"} title={t("composer_tags_label")} closeLabel={common("close")} onClose={() => setSheet(null)}
        footer={<Button label={copy("compose_tags_done")} onPress={() => setSheet(null)} />}>
        <CommunityComposerTags selected={tagIds} allowSuggestion={isQuestion} disabled={sending}
          onToggle={(id) => setTagIds((current) => (current.includes(id) ? current.filter((tag) => tag !== id) : current.length < 3 ? [...current, id] : current))} />
      </FormSheet>
      <ConfirmDialog visible={leaveOpen} destructive title={copy("compose_leave_title")} message={copy("compose_leave_body")}
        confirmLabel={copy("compose_leave_confirm")} cancelLabel={copy("compose_leave_cancel")}
        onCancel={() => setLeaveOpen(false)}
        onConfirm={() => { setLeaveOpen(false); router.back(); }} />
    </View>
  );
}

function Tool({ icon: Icon, label, selected, disabled, onPress }: {
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  selected?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { palette } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.tool, { opacity: pressed || disabled ? 0.5 : 1 }]}>
      <Icon size={21} color={palette.playSelectedInk} strokeWidth={selected ? 2.4 : 1.75} />
      <AppText numberOfLines={1} tone={selected ? "main" : "secondary"} style={styles.toolLabel}>{label}</AppText>
    </Pressable>
  );
}

type PollDraft = { options: string[]; minutes: number };

function PollEditor({ poll, onChange, disabled }: { poll: PollDraft; onChange: (poll: PollDraft | null) => void; disabled: boolean }) {
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  return (
    <View style={[styles.poll, { borderColor: palette.border }]}>
      {poll.options.map((option, index) => (
        <TextField key={index} hideLabel label={t("poll_option_placeholder", { number: index + 1 })}
          placeholder={t("poll_option_placeholder", { number: index + 1 })} value={option} maxLength={25} editable={!disabled}
          onChangeText={(text) => onChange({ ...poll, options: poll.options.map((item, i) => (i === index ? text : item)) })} />
      ))}
      {poll.options.length < 4 ? (
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onChange({ ...poll, options: [...poll.options, ""] })} style={styles.pollLink}>
          <AppText style={[styles.tag, { color: palette.playSelectedInk }]}>{t("poll_add_option")}</AppText>
        </Pressable>
      ) : null}
      <AppText variant="caption" tone="secondary">{t("poll_duration_label")}</AppText>
      <View style={styles.durations}>
        {POLL_DURATIONS.map(({ minutes, key }) => (
          <Pill key={minutes} role="radio" label={t(key)} selected={poll.minutes === minutes} disabled={disabled} onPress={() => onChange({ ...poll, minutes })} />
        ))}
      </View>
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onChange(null)} style={styles.pollLink}>
        <AppText tone="secondary" style={styles.tag}>{t("poll_remove")}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4, paddingRight: 12 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  kinds: { flex: 1, marginHorizontal: 6 },
  submit: { minHeight: 40, minWidth: 72, paddingHorizontal: 16, borderRadius: 14, borderBottomWidth: 3, alignItems: "center", justifyContent: "center" },
  submitLabel: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  content: { paddingBottom: 24 },
  author: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  room: { flexShrink: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 },
  roomName: { flexShrink: 1, fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  noRoom: { flex: 1, minWidth: 0 },
  title: { paddingHorizontal: 20, paddingVertical: 6, fontSize: 20, lineHeight: 27, fontFamily: fontFamilyFor("800") },
  body: { minHeight: 160, paddingHorizontal: 20, paddingVertical: 6, fontSize: 16, lineHeight: 24, fontFamily: fontFamilyFor("500"), textAlignVertical: "top" },
  bodyShort: { minHeight: 64 },
  inset: { paddingHorizontal: 20 },
  counter: { alignSelf: "flex-end", paddingHorizontal: 20 },
  tags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, minHeight: 44, paddingHorizontal: 20, marginTop: 8 },
  tag: { fontSize: 14.5, lineHeight: 20, fontWeight: "800" },
  error: { fontSize: 14, lineHeight: 20, fontWeight: "700", paddingHorizontal: 16, paddingVertical: 8 },
  tools: { flexDirection: "row", alignItems: "center", gap: 24, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
  tool: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 7, flexShrink: 1 },
  toolLabel: { fontSize: 14, lineHeight: 19, fontWeight: "700", flexShrink: 1 },
  poll: { gap: 10, marginHorizontal: 20, marginTop: 12, padding: 12, borderWidth: 1, borderRadius: 16 },
  pollLink: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  durations: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
