import { useRef, useState } from "react";
import { Image } from "expo-image";
import { View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { AuthUser } from "@mentor/types";
import { updateMeSchema } from "@mentor/validation";
import { pickDevicePhoto } from "../../lib/device-photo.js";
import {
  AvatarUploadError, isProfileReauthentication, profileAvatarUrl,
  updateStudentProfile, uploadProfileAvatar, type AvatarMime,
} from "../../lib/profile-api.js";
import { profileFields, profilePatch, type ProfileFields } from "../../lib/profile-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Card, TextField } from "../ui/index.js";

const AVATAR_PREVIEW_SIZE = 64;
type ChosenPhoto = { uri: string; mimeType: AvatarMime };

export function ProfileEditor({ user, onClose, onSave, onSignInAgain }: {
  user: AuthUser;
  onClose: () => void;
  onSave: (user: AuthUser) => void;
  onSignInAgain: (reason: "emailChanged" | "reauth") => void;
}) {
  const t = useTranslations("profile");
  const common = useTranslations("common");
  const { radii, space } = useThemeTokens();
  const [fields, setFields] = useState(() => profileFields(user));
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [invalidField, setInvalidField] = useState<PropertyKey>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const request = useRef(false);
  const avatarUpload = useRef<{ photo: ChosenPhoto; key: string } | null>(null);
  const preview = removePhoto ? null : (photo?.uri ?? (user.avatarUrl && profileAvatarUrl(user.avatarUrl)));

  const change = (field: keyof ProfileFields, value: string) => {
    setFields((previous) => ({ ...previous, [field]: value }));
    if (invalidField === field) setInvalidField(undefined);
  };

  async function choosePhoto() {
    if (request.current) return;
    request.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const chosen = await pickDevicePhoto("gallery");
      if (!chosen) return;
      if (chosen.mimeType !== "image/jpeg" && chosen.mimeType !== "image/png") {
        setError(t("invalidPhoto"));
        return;
      }
      setPhoto({ uri: chosen.uri, mimeType: chosen.mimeType });
      setRemovePhoto(false);
    } catch (cause) {
      setError(t(cause instanceof Error && cause.message === "format" ? "invalidPhoto" : "photoError"));
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  async function save() {
    if (request.current) return;
    setError(undefined);
    const patch = profilePatch(user, fields, removePhoto);
    if (Object.keys(patch).length === 0 && !photo) {
      onClose();
      return;
    }
    const parsed = Object.keys(patch).length ? updateMeSchema.safeParse(patch) : null;
    if (parsed?.success === false) {
      setInvalidField(parsed.error.issues[0]?.path[0]);
      setError(t("invalid"));
      return;
    }
    request.current = true;
    setBusy(true);
    try {
      let payload = parsed?.data ?? {};
      if (photo) {
        if (avatarUpload.current?.photo !== photo) {
          avatarUpload.current = { photo, key: await uploadProfileAvatar(photo.uri, photo.mimeType) };
        }
        payload = updateMeSchema.parse({ ...payload, avatarStorageKey: avatarUpload.current.key });
      }
      const updated = await updateStudentProfile(payload);
      if (payload.email !== undefined) onSignInAgain("emailChanged");
      else onSave(updated);
    } catch (cause) {
      if (isProfileReauthentication(cause)) onSignInAgain("reauth");
      else if (cause instanceof AvatarUploadError) setError(t(cause.code));
      else setError(cause instanceof ApiClientError ? cause.body.message : t("saveError"));
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  const fieldError = (field: keyof ProfileFields) => invalidField === field ? t("invalid") : null;
  return (
    <FormSheet visible title={t("edit")} closeLabel={common("close")} onClose={onClose} closeDisabled={busy}
      footer={<Button label={common("save")} onPress={() => void save()} loading={busy} />}>
      <View style={{ gap: space.md }}>
        {error ? <AppText accessibilityRole="alert" tone="danger">{error}</AppText> : null}
        <Card variant="alt" style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            {preview ? <Image source={{ uri: preview }} accessibilityLabel={t("avatar")} contentFit="cover"
              style={{ width: AVATAR_PREVIEW_SIZE, height: AVATAR_PREVIEW_SIZE, borderRadius: radii.pill }} /> : null}
            <View style={{ flex: 1 }}>
              <AppText variant="cardTitle">{t("avatar")}</AppText>
              <AppText variant="caption" tone="secondary">{t("photoHint")}</AppText>
            </View>
          </View>
          <Button disabled={busy} variant="secondary" label={t("choosePhoto")} onPress={() => void choosePhoto()} />
          {preview ? <Button disabled={busy} variant="secondary" label={t("removePhoto")} onPress={() => {
            setPhoto(null);
            setRemovePhoto(true);
            setError(undefined);
          }} /> : null}
        </Card>
        <TextField label={t("name")} value={fields.displayName} maxLength={64} editable={!busy}
          autoComplete="name" onChangeText={(value) => change("displayName", value)} errorMessage={fieldError("displayName")} />
        <TextField label={t("username")} value={fields.username} maxLength={24} editable={!busy}
          autoCapitalize="none" autoCorrect={false} onChangeText={(value) => change("username", value)} errorMessage={fieldError("username")} />
        <TextField label={t("bio")} value={fields.bio} maxLength={200} editable={!busy}
          multiline placeholder={t("bioPlaceholder")} onChangeText={(value) => change("bio", value)} errorMessage={fieldError("bio")} />
        <TextField label={t("website")} value={fields.website} maxLength={200} editable={!busy}
          autoCapitalize="none" autoCorrect={false} keyboardType="url"
          onChangeText={(value) => change("website", value)} errorMessage={fieldError("website")} />
        <TextField label={t("email")} value={fields.email} maxLength={254} editable={!busy}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address"
          onChangeText={(value) => change("email", value)} errorMessage={fieldError("email")} />
      </View>
    </FormSheet>
  );
}
