import { useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiClientError } from "@mentor/api-client";
import type { AttachmentInput } from "@mentor/validation";
import { ArrowUpIcon } from "@solar-icons/react-native/linear/arrow-up";
import { fontFamilyFor } from "../../lib/fonts.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { useKeyboardOpen } from "../navigation/role-tab-bar.js";
import { AttachButton, AttachmentStrip, useForumAttachments } from "./attachment-picker.js";

/**
 * The bar docked under a post or comment detail: photo, text, send. It rides the keyboard (the root
 * layout makes the room). Photos upload on send; any failure keeps the text and the photos.
 */
export function ReplyBar({ placeholder, submitLabel, onSubmit, onEditingStart }: {
  placeholder: string;
  submitLabel: string;
  /** Fired when the student starts writing (the screen stops advertising for the visit). */
  onEditingStart?: () => void;
  onSubmit: (body: string, attachments: AttachmentInput[]) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { palette, typeScale } = useThemeTokens();
  const t = useTranslations("community");
  const toast = useToast();
  const picker = useForumAttachments();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    picker.setError(null);
    try {
      let attachments: AttachmentInput[];
      try {
        attachments = await picker.uploadAll();
      } catch {
        picker.setError(t("attach_failed"));
        return;
      }
      await onSubmit(body, attachments);
      haptics.success();
      setText("");
      picker.reset();
      Keyboard.dismiss();
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("composer_error"));
    } finally {
      setSending(false);
    }
  }

  const ready = Boolean(text.trim()) && !sending;
  return (
    <View style={[styles.bar, {
      paddingBottom: 8 + (keyboardOpen ? 0 : insets.bottom), backgroundColor: palette.bg, borderTopColor: palette.border,
    }]}>
      <View style={styles.strip}><AttachmentStrip picker={picker} disabled={sending} /></View>
      <View style={styles.row}>
        <AttachButton picker={picker} disabled={sending} />
        <TextInput
          accessibilityLabel={placeholder}
          placeholder={placeholder}
          placeholderTextColor={palette.muted}
          value={text}
          onFocus={onEditingStart}
          onChangeText={setText}
          editable={!sending}
          multiline
          maxLength={4000}
          style={[styles.input, {
            color: palette.main, borderColor: palette.border, backgroundColor: palette.bg,
            fontSize: typeScale.body.fontSize, fontFamily: fontFamilyFor("600"),
          }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={submitLabel} accessibilityState={{ disabled: !ready, busy: sending }}
          disabled={!ready} onPress={() => void send()}
          style={({ pressed }) => [styles.send, {
            backgroundColor: ready || sending ? palette.ctaPlayBg : palette.surfaceAlt,
            borderBottomColor: ready || sending ? palette.ctaPlayEdge : palette.border,
            opacity: pressed ? 0.8 : 1,
          }]}>
          {sending
            ? <ActivityIndicator size="small" color={palette.ctaPlayInk} />
            : <ArrowUpIcon size={22} color={ready ? palette.ctaPlayInk : palette.muted} strokeWidth={2.2} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  strip: { paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "flex-end", paddingLeft: 4, paddingRight: 12 },
  input: { flex: 1, minHeight: 44, maxHeight: 128, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, textAlignVertical: "center" },
  send: { width: 44, height: 44, marginLeft: 8, borderRadius: 16, borderBottomWidth: 3, alignItems: "center", justifyContent: "center" },
});
