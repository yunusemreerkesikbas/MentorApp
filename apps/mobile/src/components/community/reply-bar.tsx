import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { AttachmentInput } from "@mentor/validation";
import { fontFamilyFor } from "../../lib/fonts.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { Button } from "../ui/index.js";
import { PanelCard } from "../panel/primitives.js";
import { AttachButton, AttachmentStrip, useForumAttachments } from "./attachment-picker.js";
import { CommunityAvatar } from "./community-avatar.js";

/**
 * The inline composer of a post or comment detail: text, up to four photos, send. Photos upload
 * on send; any failure keeps the text and the photos for another try.
 */
export function ReplyBar({ placeholder, submitLabel, onSubmit, onEditingStart }: {
  placeholder: string;
  submitLabel: string;
  /** Fired when the student starts writing (the screen stops advertising for the visit). */
  onEditingStart?: () => void;
  onSubmit: (body: string, attachments: AttachmentInput[]) => Promise<void>;
}) {
  const { user } = useAuth();
  const { palette, space, typeScale, touchTargets } = useThemeTokens();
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
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.message : t("composer_error"));
    } finally {
      setSending(false);
    }
  }

  return (
    <PanelCard style={{ gap: space.sm }}>
      <View style={[styles.row, { gap: space.md }]}>
        <CommunityAvatar name={user?.displayName ?? t("unknown_author")} avatarUrl={user?.avatarUrl ?? null} size={40} />
        <TextInput
          accessibilityLabel={placeholder}
          placeholder={placeholder}
          placeholderTextColor={palette.muted}
          value={text}
          onFocus={onEditingStart}
          onChangeText={setText}
          multiline
          maxLength={4000}
          style={[styles.input, {
            minHeight: touchTargets.min, paddingVertical: space.sm, color: palette.main,
            fontSize: typeScale.body.fontSize, fontFamily: fontFamilyFor(typeScale.body.fontWeight),
          }]}
        />
      </View>
      <AttachmentStrip picker={picker} disabled={sending} />
      <View style={styles.actions}>
        <AttachButton picker={picker} disabled={sending} />
        <Button label={submitLabel} onPress={() => void send()} loading={sending} disabled={!text.trim()} variant="primary" />
      </View>
    </PanelCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  input: { flex: 1, maxHeight: 110, textAlignVertical: "top" },
});
