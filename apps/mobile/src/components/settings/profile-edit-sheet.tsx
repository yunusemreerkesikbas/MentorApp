import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { GalleryAddIcon } from "@solar-icons/react-native/bold/gallery-add";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import { ApiClientError, usersControllerUpdateMe } from "@mentor/api-client";
import type { AuthUser } from "@mentor/types";
import { updateMeSchema, usernameSchema } from "@mentor/validation";
import { cardShadow } from "../../lib/layout.js";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, AvatarUploadError, uploadAvatar } from "../../lib/avatar-upload.js";
import { devicePhotoSize, pickDevicePhoto, type DevicePhoto } from "../../lib/device-photo.js";
import { setAuthNotice, type AuthNoticeReason } from "../../lib/auth-notice.js";
import { haptics } from "../../lib/haptics.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, TextField } from "../ui/index.js";
import { ProfileAvatar } from "./profile-avatar.js";

const BIO_MAX = 200;

const isReauthRequired = (err: unknown) =>
  err instanceof ApiClientError && err.status === 403 && err.body.code === "AUTH_REAUTHENTICATION_REQUIRED";

/** The web's `ProfileEditForm` in the same titled sheet: avatar, name, username, about, website, email. */
export function ProfileEditSheet({ user, onClose }: { user: AuthUser; onClose: () => void }) {
  const t = useTranslations("settings");
  const tOnboarding = useTranslations("onboarding");
  const router = useRouter();
  const toast = useToast();
  const { setUserFromServer, logout } = useAuth();
  const { palette, radii, space } = useThemeTokens();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [website, setWebsite] = useState(user.website ?? "");
  const [email, setEmail] = useState(user.email);
  const [photo, setPhoto] = useState<DevicePhoto | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewUrl = photo ? photo.uri : removeAvatar ? null : user.avatarUrl;
  const trimmedUsername = username.trim();
  const usernameInvalid = Boolean(trimmedUsername || user.username) && !usernameSchema.safeParse(trimmedUsername).success;
  const fieldStyle = [cardShadow, { paddingHorizontal: space.xl, borderColor: palette.playLine }];

  async function choosePhoto() {
    try {
      const picked = await pickDevicePhoto("gallery");
      if (!picked) return;
      if (!AVATAR_TYPES.has(picked.mimeType)) return setError(t("edit_avatar_type_error"));
      if (devicePhotoSize(picked) > AVATAR_MAX_BYTES) return setError(t("edit_avatar_too_big"));
      setPhoto(picked);
      setRemoveAvatar(false);
      setError(null);
    } catch {
      setError(t("edit_avatar_type_error"));
    }
  }

  async function signInAgain(reason: AuthNoticeReason, message: string) {
    setAuthNotice({ reason, message });
    onClose();
    await logout().catch(() => undefined);
    router.replace("/(auth)/login" as never);
  }

  async function save() {
    if (usernameInvalid) return;
    const trimmedEmail = email.trim().toLowerCase();
    const emailChanged = trimmedEmail !== user.email.toLowerCase();
    const parsed = updateMeSchema.safeParse({
      displayName: displayName.trim(),
      ...((trimmedUsername || user.username) && { username: trimmedUsername }),
      ...(emailChanged && { email: trimmedEmail }),
      ...(removeAvatar && { avatarStorageKey: null }),
      bio: bio.trim(),
      website: website.trim(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues.some((issue) => issue.path[0] === "email") ? t("edit_email_error") : t("edit_form_error"));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let payload = parsed.data;
      if (photo) {
        const key = await uploadAvatar(photo).catch((err: unknown) => {
          if (!(err instanceof AvatarUploadError)) throw err;
          throw new Error(t(err.reason === "too_big" ? "edit_avatar_too_big" : "edit_avatar_upload_error"));
        });
        payload = { ...payload, avatarStorageKey: key };
      }
      const updated = (await usersControllerUpdateMe(payload)) as unknown as AuthUser;
      if (emailChanged) {
        await signInAgain("emailchanged", t("edit_email_changed"));
        return;
      }
      setUserFromServer(updated);
      haptics.success();
      toast.show(t("edit_saved"));
      onClose();
    } catch (err) {
      if (isReauthRequired(err)) {
        await signInAgain("reauth", t("edit_reauth"));
        return;
      }
      haptics.error();
      setError(err instanceof ApiClientError ? err.body.message : err instanceof Error ? err.message : t("edit_save_error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormSheet visible title={t("edit_title")} closeLabel={t("edit_close")} onClose={onClose} closeDisabled={saving}
      footer={(
        <View style={{ flexDirection: "row", gap: space.md }}>
          <Button label={t("edit_cancel")} variant="secondary" disabled={saving} onPress={onClose} style={{ flex: 1, paddingHorizontal: space.sm }} />
          <Button label={t("edit_save")} disabled={usernameInvalid} loading={saving} onPress={() => void save()} style={{ flex: 1, paddingHorizontal: space.sm }} />
        </View>
      )}>
      <View style={{ gap: space.md }}>
        {error ? <AppText variant="caption" tone="danger" accessibilityRole="alert">{error}</AppText> : null}
        <View style={[cardShadow, {
          flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md,
          borderRadius: radii.inner, backgroundColor: palette.surface,
        }]}>
          <ProfileAvatar uri={previewUrl} size={64} />
          <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
            <AppText variant="caption" tone="secondary">{t("edit_avatar_label")}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              <PhotoButton label={t("edit_avatar_change")} icon={<GalleryAddIcon size={18} color={palette.main} />}
                disabled={saving} onPress={() => void choosePhoto()} />
              {previewUrl ? (
                <PhotoButton label={t("edit_avatar_remove")} icon={<TrashBinTrashIcon size={18} color={palette.danger} />}
                  danger disabled={saving} onPress={() => { setPhoto(null); setRemoveAvatar(true); setError(null); }} />
              ) : null}
            </View>
            <AppText variant="caption" tone="secondary">{t("edit_avatar_hint")}</AppText>
          </View>
        </View>
        <TextField label={t("edit_name_label")} value={displayName} onChangeText={setDisplayName} editable={!saving}
          autoComplete="name" maxLength={64} style={fieldStyle} />
        <TextField label={t("edit_username_label")} value={username} onChangeText={setUsername}
          editable={!saving} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={24}
          style={usernameInvalid ? [fieldStyle, { borderColor: palette.danger }] : fieldStyle}
          errorMessage={usernameInvalid ? tOnboarding("username_invalid") : undefined} />
        <TextField label={t("edit_bio_label")} placeholder={t("edit_bio_placeholder")} value={bio} onChangeText={setBio}
          editable={!saving} multiline maxLength={BIO_MAX} textAlignVertical="top"
          style={[fieldStyle, { minHeight: 96, paddingTop: space.md }]}
          hint={t("edit_bio_count", { count: bio.trim().length })} />
        <TextField label={t("edit_website_label")} placeholder={t("edit_website_placeholder")} value={website}
          onChangeText={setWebsite} editable={!saving} autoCapitalize="none" autoCorrect={false} keyboardType="url"
          maxLength={200} style={fieldStyle} />
        <TextField label={t("edit_email_label")} value={email} onChangeText={setEmail}
          editable={!saving} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email"
          maxLength={254} style={fieldStyle} />
      </View>
    </FormSheet>
  );
}

function PhotoButton({ label, icon, onPress, disabled, danger }: {
  label: string; icon: React.ReactNode; onPress: () => void; disabled?: boolean; danger?: boolean;
}) {
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [cardShadow, {
        minHeight: touchTargets.min, maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: space.sm,
        paddingHorizontal: space.md, borderRadius: radii.inner, opacity: disabled ? 0.5 : 1,
        backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
      }]}>
      {icon}
      <AppText variant="body" tone={danger ? "danger" : "main"} style={{ flexShrink: 1, fontWeight: "700" }}>{label}</AppText>
    </Pressable>
  );
}
