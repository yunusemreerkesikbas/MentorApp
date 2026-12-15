import { useState, type ComponentType } from "react";
import { ActivityIndicator, Pressable, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { useMutation } from "@tanstack/react-query";
import { CameraIcon } from "@solar-icons/react-native/linear/camera";
import { GalleryIcon } from "@solar-icons/react-native/linear/gallery";
import { ApiClientError } from "@mentor/api-client";
import { NOTEBOOK_ERROR_TYPES, type NotebookEntryDto, type NotebookErrorType } from "@mentor/types";
import { deleteNotebookEntry, updateNotebookEntry } from "../../lib/analysis-api.js";
import { haptics } from "../../lib/haptics.js";
import { uploadNotebookPhoto } from "../../lib/notebook-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { TopicField } from "../notebooks/topic-picker.js";
import type { NotebookTaxonomy } from "../notebooks/use-notebook-taxonomy.js";
import { AppText, Button, Chip, ConfirmDialog } from "../ui/index.js";
import { AnalysisLink } from "./analysis-link.js";

/** `aspect` is width over height: the shape of the card it makes on a page. */
export type StagedPhoto = { key: string; uri: string; aspect: number | null };

export const apiMessage = (err: unknown) => err instanceof ApiClientError ? err.body.message : null;

/** One of the two soft blue ways to bring a photo in. */
function PhotoButton({ label, Icon, disabled, onPress }: { label: string; Icon: ComponentType<{ size: number; color: string }>; disabled?: boolean; onPress: () => void }) {
  const { palette, radii, space } = useThemeTokens();
  // With large text the two buttons go under each other instead of breaking a word.
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale), minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.sm,
        borderRadius: radii.button, backgroundColor: palette.playSelected, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}>
      <Icon size={22} color={palette.playSelectedInk} />
      <AppText style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: "800", color: palette.playSelectedInk }}>{label}</AppText>
    </Pressable>
  );
}

/** The choice every card has to carry: what went wrong. */
export function ReasonField({ value, onChange }: { value: NotebookErrorType | null; onChange: (reason: NotebookErrorType) => void }) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" tone="secondary">{t("addReason")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {NOTEBOOK_ERROR_TYPES.map(key => <Chip key={key} label={t(`reason_${key}`)} selected={value === key} onPress={() => onChange(key)} />)}
      </View>
    </View>
  );
}

/**
 * One optional photo on a mistake entry (the question, or its solution). It uploads as soon as it is
 * picked, like the web, so the entry itself only ever carries the stored key. The photo limit and the
 * Premium gate come back as the API's own localized message.
 */
export function EntryPhotoField({ label, hideLabel, photo, onChange, disabled, locked, onLocked, onUploadingChange }: {
  label: string;
  hideLabel?: boolean;
  photo: StagedPhoto | null;
  onChange: (photo: StagedPhoto | null) => void;
  disabled?: boolean;
  /** The free photo allowance is used up: the pickers open the paywall, or are hidden without one. */
  locked?: boolean;
  onLocked?: () => void;
  /** Lets the form hold Kaydet (and the other photo field) while this upload runs. */
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const t = useTranslations("analysis");
  const tNotebooks = useTranslations("notebooks");
  const tPhoto = useTranslations("visionBoard");
  const { palette, radii, space } = useThemeTokens();
  const upload = useMutation({
    mutationFn: (source: "camera" | "gallery") => uploadNotebookPhoto(source),
    onSuccess: (image) => { if (image) onChange({ key: image.key, uri: image.uri, aspect: image.height ? image.width / image.height : null }); },
    onSettled: () => onUploadingChange?.(false),
  });
  // The form is told in the same tap, before the picker opens, so Kaydet can never slip in between.
  const pick = (source: "camera" | "gallery") => {
    if (disabled || upload.isPending) return;
    onUploadingChange?.(true);
    upload.mutate(source);
  };
  // A save or the other upload in flight holds the paywall too: leaving would drop the result.
  const choose = (source: "camera" | "gallery") => {
    if (disabled || upload.isPending) return;
    if (locked) onLocked?.();
    else pick(source);
  };
  return (
    <View style={{ gap: space.sm }}>
      {hideLabel ? null : <AppText variant="caption" tone="secondary">{label}</AppText>}
      {photo ? (
        <>
          <Image source={{ uri: photo.uri }} contentFit="contain" accessibilityLabel={label} style={{ height: 180, borderRadius: radii.inner, backgroundColor: palette.surfaceAlt }} />
          <AnalysisLink label={t("entry_photo_remove")} onPress={() => onChange(null)} />
        </>
      ) : upload.isPending ? (
        <View accessibilityLiveRegion="polite" style={{ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, borderRadius: radii.button, backgroundColor: palette.surfaceAlt }}>
          <ActivityIndicator color={palette.secondary} />
          <AppText variant="caption" tone="secondary">{tNotebooks("addUploading")}</AppText>
        </View>
      ) : locked && !onLocked ? null : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <PhotoButton label={tNotebooks("camera")} Icon={CameraIcon} disabled={disabled} onPress={() => choose("camera")} />
          <PhotoButton label={tNotebooks("addGallery")} Icon={GalleryIcon} disabled={disabled} onPress={() => choose("gallery")} />
        </View>
      )}
      {upload.isError ? <AppText tone="danger">{apiMessage(upload.error) ?? (
        upload.error.message === "permission" ? tPhoto("permission") :
        upload.error.message === "photo_too_large" ? tPhoto("uploadLarge") :
        upload.error.message === "format" ? tPhoto("format") : t("entry_photo_error")
      )}</AppText> : null}
    </View>
  );
}

/**
 * Correct a filed card, take it in or out of the review deck, or delete it — the web's
 * `NotebookEntryEditDialog`. Kept off the review deck on purpose: a card never vanishes mid-review.
 */
export function NotebookEntryEditForm({ entry, taxonomy, onSaved, onDeleted }: {
  entry: NotebookEntryDto;
  taxonomy: Pick<NotebookTaxonomy, "subjects" | "topics">;
  onSaved: (entry: NotebookEntryDto) => void;
  onDeleted: () => void;
}) {
  const t = useTranslations("analysis");
  const { space } = useThemeTokens();
  const [subject, setSubject] = useState(entry.subjectRef);
  const [topic, setTopic] = useState(entry.topicRef);
  const [reason, setReason] = useState<NotebookErrorType>(entry.errorType);
  const [confirming, setConfirming] = useState(false);
  const save = useMutation({
    mutationFn: () => updateNotebookEntry(entry.id, { errorType: reason, subjectRef: subject, topicRef: topic }),
    onSuccess: saved => { haptics.success(); onSaved(saved); },
  });
  const rotation = useMutation({
    mutationFn: (inRotation: boolean) => updateNotebookEntry(entry.id, { status: inRotation ? "ACTIVE" : "ARCHIVED" }),
    onSuccess: saved => { haptics.success(); onSaved(saved); },
  });
  const remove = useMutation({
    mutationFn: () => deleteNotebookEntry(entry.id),
    onSuccess: () => { haptics.success(); onDeleted(); },
  });
  const busy = save.isPending || rotation.isPending || remove.isPending;

  return (
    <View style={{ gap: space.md }}>
      <ReasonField value={reason} onChange={setReason} />
      <TopicField taxonomy={taxonomy} subject={subject} topic={topic} onPick={(nextSubject, nextTopic) => { setSubject(nextSubject); setTopic(nextTopic); }} />
      {save.isError ? <AppText tone="danger">{apiMessage(save.error) ?? t("entry_save_error")}</AppText> : null}
      <Button label={t("entry_edit_save")} loading={save.isPending} disabled={busy} onPress={() => save.mutate()} />

      <AppText variant="cardTitle">{t("entry_rotation_title")}</AppText>
      <AppText tone="secondary">
        {entry.status === "ACTIVE" ? t("entry_rotation_in") : entry.status === "HEALED" ? t("entry_rotation_healed") : t("entry_rotation_out")}
      </AppText>
      <Button variant="secondary" loading={rotation.isPending} disabled={busy}
        label={entry.status === "ACTIVE" ? t("entry_rotation_remove") : entry.status === "HEALED" ? t("entry_rotation_restudy") : t("entry_rotation_add")}
        onPress={() => rotation.mutate(entry.status !== "ACTIVE")} />
      {rotation.isError ? <AppText tone="danger">{apiMessage(rotation.error) ?? t("entry_save_error")}</AppText> : null}

      <Button variant="danger" label={t("entry_delete")} loading={remove.isPending} disabled={busy} onPress={() => setConfirming(true)} />
      {remove.isError ? <AppText tone="danger">{apiMessage(remove.error) ?? t("entry_delete_error")}</AppText> : null}
      <ConfirmDialog visible={confirming} destructive title={t("entry_delete_title")} message={t("entry_delete_body")}
        confirmLabel={t("entry_delete")} cancelLabel={t("entry_cancel")}
        onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); remove.mutate(); }} />
    </View>
  );
}
