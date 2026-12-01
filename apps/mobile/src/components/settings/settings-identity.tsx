import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { VerifiedCheckIcon } from "@solar-icons/react-native/bold/verified-check";
import { LetterUnreadIcon } from "@solar-icons/react-native/bold/letter-unread";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import Svg, { Path } from "react-native-svg";
import { ApiClientError, usersControllerResendVerificationEmail } from "@mentor/api-client";
import type { AuthUser } from "@mentor/types";
import { cardShadow, mixHex } from "../../lib/layout.js";
import { PREMIUM_MASK_EYES, PREMIUM_MASK_OUTLINE, useIsPremium } from "../../lib/premium.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { AppText } from "../ui/index.js";
import { ProfileAvatar } from "./profile-avatar.js";

const MASK_RING_INNER =
  "M4.8 12.4a2.6 2.1 0 1 0 5.2 0a2.6 2.1 0 1 0-5.2 0ZM14 12.4a2.6 2.1 0 1 0 5.2 0a2.6 2.1 0 1 0-5.2 0Z";

/** The web's `ProfileHeader`: avatar with the edit pencil, name, @username · email status, community link. */
export function SettingsIdentity({ user, onEdit }: { user: AuthUser; onEdit: () => void }) {
  const t = useTranslations("settings");
  const tPanel = useTranslations("panel");
  const premium = useIsPremium();
  const router = useRouter();
  const toast = useToast();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const [sending, setSending] = useState(false);

  async function resendVerification() {
    if (sending) return;
    setSending(true);
    try {
      await usersControllerResendVerificationEmail();
      toast.show(t("verification_sent"));
    } catch (err) {
      toast.show(err instanceof ApiClientError ? err.body.message : t("verification_send_error"));
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={{ alignItems: "center", paddingTop: space.sm, paddingHorizontal: space.sm }}>
      <View>
        <ProfileAvatar uri={user.avatarUrl} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("edit_action")} onPress={onEdit}
          style={{ position: "absolute", right: 0, bottom: 0, width: touchTargets.min, height: touchTargets.min, alignItems: "center", justifyContent: "center" }}>
          {({ pressed }) => (
            <View style={[cardShadow, {
              width: 36, height: 36, borderRadius: radii.pill, alignItems: "center", justifyContent: "center",
              backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
            }]}>
              <Pen2Icon size={16} color={palette.main} />
            </View>
          )}
        </Pressable>
      </View>
      <View style={{ maxWidth: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: space.sm, marginTop: space.md }}>
        <AppText accessibilityRole="header" variant="display" style={{ maxWidth: "100%", flexShrink: 1, textAlign: "center", fontSize: 36, lineHeight: 40, fontWeight: "700" }}>
          {user.displayName}
        </AppText>
        {premium ? (
          <Svg width={24} height={24} viewBox="0 0 24 24" accessibilityRole="image"
            accessibilityLabel={tPanel("premium_member")}>
            <Path fill={palette.premiumMark} fillRule="evenodd" d={PREMIUM_MASK_OUTLINE + PREMIUM_MASK_EYES} />
            <Path fill={palette.premiumRingTo} fillRule="evenodd" d={PREMIUM_MASK_EYES + MASK_RING_INNER} />
          </Svg>
        ) : null}
      </View>
      <View style={{ maxWidth: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: space.sm, marginTop: space.sm }}>
        <AppText variant="body" tone="secondary" numberOfLines={1} style={{ flexShrink: 1, maxWidth: "100%" }}>
          {user.username ? `@${user.username}` : user.email}
        </AppText>
        <View style={{ flexDirection: "row", maxWidth: "100%", alignItems: "center", gap: space.sm }}>
          {user.emailVerified ? (
            <View style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <VerifiedCheckIcon size={14} color={palette.success} />
              <AppText variant="caption" tone="success" style={{ flexShrink: 1 }}>{t("email_verified")}</AppText>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t(sending ? "verification_sending" : "verify_email_cta")}
              accessibilityState={{ disabled: sending, busy: sending }} disabled={sending}
              onPress={() => void resendVerification()}
              style={{ minHeight: touchTargets.min, minWidth: touchTargets.min, justifyContent: "center", flexShrink: 1 }}>
              {({ pressed }) => (
                <View style={{
                  minHeight: 28, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md,
                  borderRadius: radii.pill, opacity: sending ? 0.6 : 1,
                  backgroundColor: mixHex(palette.star, palette.surface, pressed ? 0.34 : 0.22),
                }}>
                  {sending ? <ActivityIndicator size="small" color={palette.main} /> : <LetterUnreadIcon size={14} color={palette.main} />}
                  <AppText variant="caption" style={{ flexShrink: 1 }}>{t(sending ? "verification_sending" : "verify_email_cta")}</AppText>
                  {sending ? null : <AltArrowRightIcon size={12} color={palette.main} />}
                </View>
              )}
            </Pressable>
          )}
        </View>
      </View>
      {user.username ? (
        <Pressable accessibilityRole="link" accessibilityLabel={t("community_profile_link")}
          onPress={() => router.push({ pathname: "/(app)/community-member", params: { username: user.username! } } as never)}
          style={({ pressed }) => ({
            minHeight: touchTargets.min, maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: space.xs,
            paddingHorizontal: space.md, marginTop: space.xs, borderRadius: radii.pill,
            backgroundColor: pressed ? palette.surfaceAlt : undefined,
          })}>
          <AppText variant="body" style={{ flexShrink: 1, fontWeight: "600", color: palette.playSelectedInk }}>{t("community_profile_link")}</AppText>
          <AltArrowRightIcon size={14} color={palette.playSelectedInk} />
        </Pressable>
      ) : null}
    </View>
  );
}
