import { useRef, useState } from "react";
import { ApiClientError } from "@mentor/api-client";
import { updateForumThreadSchema } from "@mentor/validation";
import { useQueryClient } from "@tanstack/react-query";
import { communityEditPatch, type CommunityEditContent } from "../../lib/community-edit.js";
import { updateForumPost, updateForumThread } from "../../lib/forum-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, TextField } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";

export function CommunityEditSheet({ target, onClose }: {
  target: CommunityEditContent & { id: string };
  onClose: () => void;
}) {
  const t = useCommunityCopy();
  const common = useTranslations("common");
  const community = useTranslations("community");
  const queryClient = useQueryClient();
  const [original] = useState(target);
  const [title, setTitle] = useState(original.kind === "thread" ? original.title ?? "" : "");
  const [body, setBody] = useState(original.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const patch = communityEditPatch(original, { body, title });
  const titleValidation = updateForumThreadSchema.shape.title.safeParse(title.trim() || null);
  const shortTitle = !titleValidation.success && titleValidation.error.issues.some(({ code }) => code === "too_small");

  async function save() {
    if (inFlight.current || !patch) return;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      if (original.kind === "thread") await updateForumThread(original.id, patch);
      else if (patch.body) await updateForumPost(original.id, patch.body);
      await queryClient.invalidateQueries({ queryKey: ["forum"] });
      onClose();
    } catch (failure) {
      setError(failure instanceof ApiClientError ? failure.message : community("action_failed"));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <FormSheet visible title={t("edit")} closeLabel={common("cancel")} onClose={onClose} closeDisabled={saving}
      footer={<Button label={t("save")} onPress={() => void save()} loading={saving} disabled={!patch} />}>
      {original.kind === "thread" ? <TextField label={t("composer_title")} value={title} onChangeText={setTitle}
        maxLength={200} editable={!saving} errorMessage={shortTitle ? t("edit_short_title") : null} /> : null}
      <TextField label={t("composer_content")} value={body} onChangeText={setBody} maxLength={4000}
        multiline editable={!saving} style={{ minHeight: 120, paddingVertical: 12, textAlignVertical: "top" }} />
      {error ? <AppText tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
    </FormSheet>
  );
}
