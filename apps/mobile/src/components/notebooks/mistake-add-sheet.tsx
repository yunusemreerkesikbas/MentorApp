import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { useMutation } from "@tanstack/react-query";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import type { NotebookEntryDto, NotebookErrorType } from "@mentor/types";
import { NOTEBOOK_NOTE_MAX_LENGTH } from "@mentor/validation";
import { createNotebookEntry, type MistakeScope } from "../../lib/analysis-api.js";
import { haptics } from "../../lib/haptics.js";
import type { PaywallLimit } from "../../lib/paywall.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { apiMessage, EntryPhotoField, ReasonField, type StagedPhoto } from "../analysis/mistake-entry-forms.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Skeleton, TextField } from "../ui/index.js";
import { TopicField } from "./topic-picker.js";
import { useNotebookTaxonomy } from "./use-notebook-taxonomy.js";

/** What the form holds. Put away unfinished, or left for Premium, it comes back as it was. */
export type AddDraft = {
  subject: string | null;
  topic: string | null;
  reason: NotebookErrorType | null;
  note: string;
  photo: StagedPhoto | null;
  solutionNote: string;
  solutionPhoto: StagedPhoto | null;
};

/** Web `NotebookAddDialog`: a new mistake. Only the error type is asked for; the rest can stay empty. */
export function MistakeAddSheet({ scope, draft, photoLimit, onPhotoLimit, onSaved, onClose }: {
  /** The filters a link came with: a new card belongs to the same exam, subject and topic. */
  scope: MistakeScope; draft: AddDraft | null;
  photoLimit: PaywallLimit | null;
  /** Set while the store sells Premium: a used-up photo allowance opens its paywall, the draft kept. */
  onPhotoLimit?: (limit: PaywallLimit, draft: AddDraft) => void;
  /** `aspect` is the photo's shape, for the card it makes on a page. */
  onSaved: (entry: NotebookEntryDto, aspect: number | null) => void;
  onClose: (draft: AddDraft) => void;
}) {
  const t = useTranslations("notebooks");
  const { palette, space, touchTargets } = useThemeTokens();
  const taxonomy = useNotebookTaxonomy(scope.examId);
  const [form, setForm] = useState<AddDraft>(draft ?? { subject: scope.subjectRef ?? null, topic: scope.topicRef ?? null, reason: null, note: "", photo: null, solutionNote: "", solutionPhoto: null });
  const set = (next: Partial<AddDraft>) => setForm(old => ({ ...old, ...next }));
  const [solving, setSolving] = useState(Boolean(form.solutionNote || form.solutionPhoto));
  // One photo at a time: the API keeps one live upload ticket per student, and saving waits for it.
  const [uploading, setUploading] = useState<"question" | "solution" | null>(null);
  const uploads = (which: "question" | "solution") => (on: boolean) => setUploading(on ? which : null);
  // The paywall is a screen: the sheet slides away first (on iOS the next one waits for it).
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));
  const [leaving, setLeaving] = useState(false);
  const lockedPhoto = photoLimit && onPhotoLimit ? () => {
    setLeaving(true);
    dismiss.queue(() => onPhotoLimit(photoLimit, form));
  } : undefined;
  const save = useMutation({
    mutationFn: ({ examId, reason }: { examId: string; reason: NotebookErrorType }) => createNotebookEntry({
      examId, mockExamId: scope.mockExamId, source: "OWN", subjectRef: form.subject, topicRef: form.topic, errorType: reason,
      note: form.note.trim() || null, storageKey: form.photo?.key ?? null,
      solutionNote: form.solutionNote.trim() || null, solutionStorageKey: form.solutionPhoto?.key ?? null,
    }),
    onSuccess: entry => { haptics.success(); onSaved(entry, form.photo?.aspect ?? null); },
    onError: () => haptics.error(),
  });
  const { examId } = taxonomy;
  const { reason } = form;
  const area = { minHeight: 96, paddingVertical: 12, textAlignVertical: "top" as const, borderWidth: 1.5 };

  return (
    <FormSheet visible={!leaving} onDismiss={dismiss.flush} title={t("addTitle")} closeLabel={t("close")} closeDisabled={save.isPending} onClose={() => onClose(form)}
      footer={<View style={{ gap: space.sm }}>
        {save.isError ? <AppText accessibilityLiveRegion="polite" tone="danger">{apiMessage(save.error) ?? t("addError")}</AppText> : null}
        <Button label={t(!reason ? "addNeedsReason" : uploading ? "addUploading" : "addSubmit")} loading={save.isPending} disabled={!reason || !examId || uploading !== null}
          onPress={() => { if (reason && examId && !save.isPending) save.mutate({ examId, reason }); }} />
      </View>}>
      <View style={{ gap: space.sm }}>
        <EntryPhotoField hideLabel label={t("toolPhoto")} photo={form.photo} onChange={photo => set({ photo })} disabled={save.isPending || uploading === "solution"}
          onUploadingChange={uploads("question")} locked={photoLimit !== null} onLocked={lockedPhoto} />
        {form.photo ? null : <AppText variant="caption" tone="secondary">{t("addPhotoHint")}</AppText>}
      </View>
      <ReasonField value={reason} onChange={next => set({ reason: next })} />
      {/* The rest can be filled in while the subjects are on their way, or fail to come. */}
      {taxonomy.failed ? <>
        <AppText accessibilityLiveRegion="polite" tone="secondary">{t("error")}</AppText>
        <Button variant="secondary" label={t("retry")} onPress={taxonomy.retry} />
      </> : !examId ? <Skeleton height={80} /> :
        <TopicField taxonomy={taxonomy} subject={form.subject} topic={form.topic} onPick={(subject, topic) => set({ subject, topic })} />}
      <TextField multiline label={t("addNote")} placeholder={t("noteHint")} maxLength={NOTEBOOK_NOTE_MAX_LENGTH} value={form.note} onChangeText={note => set({ note })} style={area} />
      {solving ? <>
        <EntryPhotoField label={t("addSolutionPhoto")} photo={form.solutionPhoto} onChange={solutionPhoto => set({ solutionPhoto })} disabled={save.isPending || uploading === "question"}
          onUploadingChange={uploads("solution")} locked={photoLimit !== null} onLocked={lockedPhoto} />
        <TextField multiline label={t("addSolutionNote")} placeholder={t("solutionHint")} maxLength={NOTEBOOK_NOTE_MAX_LENGTH} value={form.solutionNote} onChangeText={solutionNote => set({ solutionNote })} style={area} />
      </> : (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }} onPress={() => setSolving(true)} style={{ minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <AppText style={{ fontSize: 14, fontWeight: "800", color: palette.playSelectedInk }}>{t("addSolution")}</AppText>
          <AltArrowDownIcon size={16} color={palette.playSelectedInk} />
        </Pressable>
      )}
    </FormSheet>
  );
}
