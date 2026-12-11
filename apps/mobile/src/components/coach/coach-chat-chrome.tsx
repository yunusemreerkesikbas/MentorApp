import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { PanelRightIcon } from "@solar-icons/react-native/linear/panel-right";
import { Plane2Icon } from "@solar-icons/react-native/linear/plane-2";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { firstName, greetingKeyForHour } from "@mentor/core";
import type { CoachConversationDto } from "@mentor/types";
import { colors } from "@mentor/ui/tokens";
import { art } from "../../lib/art.js";
import { deleteCoachConversation } from "../../lib/coach-api.js";
import type { CoachComposerAccessNotice } from "../../lib/coach-composer-access.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { cardShadow } from "../../lib/layout.js";
import { useIsPremium } from "../../lib/premium.js";
import { signupLegalUrl } from "../../lib/signup-legal.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { BottomSheet } from "../panel/primitives.js";
import { AppText, Button, Chip, ConfirmDialog } from "../ui/index.js";
import { CoachProfileMemoryCard } from "./coach-profile-memory-card.js";

// Matches the low-balance hint in the web chat.
const REMAINING_HINT_THRESHOLD = 5;

export function CoachHistoryButton({ onPress }: { onPress: () => void }) {
  const t = useTranslations("coach");
  const { palette, radii, touchTargets } = useThemeTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={t("history_open")} onPress={onPress}
    style={[cardShadow, { width: touchTargets.min, height: touchTargets.min, borderRadius: radii.pill, backgroundColor: palette.surface, alignItems: "center", justifyContent: "center" }]}>
    <View style={styles.historyGlyph}><PanelRightIcon size={20} color={palette.main} /></View>
  </Pressable>;
}

/** `compact`: the community source card sits above, so Puhu shrinks rather than being cut off by the chips. */
export function CoachWelcome({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const premium = useIsPremium();
  const t = useTranslations("coach");
  const { space, typeScale } = useThemeTokens();
  const artSize = (premium ? 168 : 120) * (compact ? 0.6 : 1);
  return <View style={{ flex: 1, gap: space.md, paddingHorizontal: space.lg, paddingTop: space.sm }}>
    <View style={{ gap: space.xs, alignItems: "center" }}>
      <AppText style={{ fontSize: typeScale.title.fontSize, lineHeight: typeScale.title.lineHeight, textAlign: "center" }}>
        {t(greetingKeyForHour(), { name: firstName(user?.displayName ?? "") })}
      </AppText>
      <AppText variant="title" style={{ textAlign: "center" }}>{t("welcome_help")}</AppText>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingTop: space.sm, paddingBottom: space.xl }}>
      <CoachProfileMemoryCard calibrationOnly>
        <Image source={premium ? art.puhuPremiumHero : art.puhuEncouraging} contentFit="contain"
          style={{ alignSelf: "center", width: artSize, height: artSize, transform: [{ scale: premium ? 1.2 : 1 }] }} />
      </CoachProfileMemoryCard>
    </ScrollView>
  </View>;
}

export function CoachHistorySheet({ open, conversations, selectedId, onClose, onSelect, onDeleted }: {
  open: boolean;
  conversations: CoachConversationDto[];
  selectedId: string | null;
  onClose: () => void;
  onSelect: (id: string | null) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useTranslations("coach");
  const tPuhu = useTranslations("puhu");
  const common = useTranslations("common");
  const { palette, space, touchTargets } = useThemeTokens();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: deleteCoachConversation,
    onSuccess: (_, id) => {
      onDeleted(id);
      void queryClient.invalidateQueries({ queryKey: ["coach", "conversations"] });
    },
  });
  const [confirming, setConfirming] = useState<CoachConversationDto | null>(null);
  return <BottomSheet visible={open} onClose={onClose} closeLabel={common("close")} dragHandleOnly>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }}>
      <AppText variant="sectionHeading">{t("threads_title")}</AppText>
      <Button label={t("new_chat_cta")} onPress={() => { onSelect(null); onClose(); }} />
      {conversations.length === 0 ? (
        <AppText variant="caption" tone="secondary">{t("threads_empty")}</AppText>
      ) : (
        conversations.map((conversation) => {
          const deleting = remove.isPending && remove.variables === conversation.id;
          return <View key={conversation.id} style={{ flexDirection: "row", alignItems: "center", gap: space.xs, opacity: deleting ? 0.4 : 1 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Chip label={conversation.title} selected={conversation.id === selectedId}
                onPress={() => { if (deleting) return; onSelect(conversation.id); onClose(); }} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={tPuhu("deleteAria", { title: conversation.title })}
              accessibilityState={{ disabled: deleting, busy: deleting }} disabled={deleting} onPress={() => setConfirming(conversation)}
              style={{ width: touchTargets.min, height: touchTargets.min, alignItems: "center", justifyContent: "center" }}>
              {deleting ? <ActivityIndicator color={palette.danger} /> : <TrashBinTrashIcon size={20} color={palette.danger} />}
            </Pressable>
          </View>;
        })
      )}
      <CoachProfileMemoryCard />
      <Button label={common("close")} variant="secondary" onPress={onClose} />
    </ScrollView>
    {/* Web confirm copy; "Sil" is the destructive button. */}
    <ConfirmDialog visible={confirming !== null} destructive title={tPuhu("deleteTitle")}
      message={tPuhu("deleteMessage", { title: confirming?.title ?? "" })}
      confirmLabel={tPuhu("deleteYes")} cancelLabel={tPuhu("deleteNo")}
      onCancel={() => setConfirming(null)}
      onConfirm={() => { if (confirming) remove.mutate(confirming.id); setConfirming(null); }} />
  </BottomSheet>;
}

export function CoachComposer({ inputRef, value, busy, canChat, historyBlocked, error, remaining, accessNotice, keyboardOpen, upgrade, onChange, onSend, children }: {
  inputRef: Ref<ComponentRef<typeof TextInput>>;
  value: string;
  busy: boolean;
  canChat: boolean;
  historyBlocked: boolean;
  error: string | null;
  remaining?: number;
  accessNotice?: CoachComposerAccessNotice;
  keyboardOpen: boolean;
  /** Set while chat needs Premium and the store sells it (the web gate's upgrade button). */
  upgrade?: { label: string; onPress: () => void };
  onChange: (text: string) => void;
  onSend: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("coach");
  const common = useTranslations("common");
  const { locale } = useLocale();
  const { palette, radii, space, touchTargets, typeScale } = useThemeTokens();
  const [linkError, setLinkError] = useState(false);
  const editable = !busy && canChat && !historyBlocked;
  const disabled = !editable || !value.trim();
  const sendSize = touchTargets.min - space.sm;
  return <View style={{ gap: space.xs, paddingHorizontal: space.xl, paddingBottom: space.sm }}>
    {!keyboardOpen ? children : null}
    {!keyboardOpen && !accessNotice && remaining !== undefined && remaining <= REMAINING_HINT_THRESHOLD ? (
      <AppText variant="micro" tone="secondary" style={styles.notice}>{t("remaining_messages", { count: remaining })}</AppText>
    ) : null}
    {accessNotice ? <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>{t(accessNotice)}</AppText> : null}
    {!canChat && upgrade ? <Button label={upgrade.label} onPress={upgrade.onPress} /> : null}
    {error ? <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>{error}</AppText> : null}
    <View style={[cardShadow, { backgroundColor: palette.surface, borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, borderColor: palette.playLine, padding: space.sm }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
        <Image source={art.puhuDefault} contentFit="contain" style={{ width: 28, height: 28, marginTop: space.sm }} />
        <TextInput ref={inputRef} accessibilityLabel={t("input_label")} value={value} onChangeText={onChange} multiline
          placeholder={t("input_placeholder")} placeholderTextColor={palette.secondary} editable={editable}
          style={{ flex: 1, minHeight: 36, maxHeight: 222, paddingVertical: space.sm, paddingHorizontal: 0, color: palette.main, fontSize: typeScale.body.fontSize, fontFamily: fontFamilyFor(typeScale.body.fontWeight) }} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={busy ? t("sending_cta") : t("send_cta")}
        accessibilityState={{ disabled, busy }} disabled={disabled} onPress={onSend}
        style={[styles.sendTarget, { minWidth: touchTargets.min, minHeight: touchTargets.min }]}>
        <View style={[styles.sendIcon, { width: sendSize, height: sendSize, borderRadius: radii.pill, backgroundColor: palette.progress, opacity: disabled ? 0.4 : 1 }]}>
          {busy ? <ActivityIndicator color={colors.btnLabel} /> : <Plane2Icon size={16} color={colors.btnLabel} />}
        </View>
      </Pressable>
    </View>
    {!keyboardOpen ? (
      <AppText variant="micro" tone="secondary" style={styles.notice}>
        {t("privacy_notice")}{" "}
        <AppText variant="micro" accessibilityRole="link" style={styles.privacyLink} onPress={() => {
          setLinkError(false);
          void Linking.openURL(signupLegalUrl("privacy", locale)).catch(() => setLinkError(true));
        }}>
          {t("privacy_link")}
        </AppText>
      </AppText>
    ) : null}
    {linkError ? <AppText tone="danger" variant="caption">{common("error_body")}</AppText> : null}
  </View>;
}

const styles = StyleSheet.create({
  historyGlyph: { transform: [{ scaleX: -1 }] },
  sendTarget: { alignSelf: "flex-end", alignItems: "flex-end", justifyContent: "flex-end" },
  sendIcon: { alignItems: "center", justifyContent: "center" },
  notice: { textAlign: "center" },
  privacyLink: { textDecorationLine: "underline", fontWeight: "700" },
});
