import { useRef, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import type { NotebookEntryDto } from "@mentor/types";
import { listForumZones, postZoneThread } from "../../lib/forum-api.js";
import { copyNotebookPhoto, linkNotebookThread } from "../../lib/notebook-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { PanelCard, PanelCardTitle } from "../panel/primitives.js";
import { AppText, Button, Chip, Skeleton, TextField } from "../ui/index.js";
import { askReady, askTitle, askZones, linkOutcome } from "./notebook-ask-flow.js";

/**
 * Web `StuckPanel` + the community composer's notebook handoff, in one place: P's community
 * composer is not ours to change, so the notebook posts the question itself (as `board-share` does)
 * and opens it in the community's own thread screen.
 */
export function NotebookAskPanel({ entry, intro, onSkip, onPosted, onPostingChange }: {
  entry: NotebookEntryDto;
  /** The stuck screen after a second miss; false when the student asks from the card itself. */
  intro: boolean;
  onSkip: () => void;
  /** With the new question, or without one when the student went to the community to join a room. */
  onPosted: (threadId?: string) => void;
  /** The sheet holds its close while the question posts, so the thread never opens behind a closed sheet. */
  onPostingChange?: (posting: boolean) => void;
}) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  const [composing, setComposing] = useState(!intro);
  const label = askTitle(entry, t("unlabelled"));

  if (!composing) return (
    <View style={{ gap: space.md }}>
      <AppText variant="sectionHeading">{t("stuckTitle")}</AppText>
      <AppText tone="secondary">{t("stuckSubtitle")}</AppText>
      <PanelCard style={{ gap: space.xs }}>
        <PanelCardTitle>{label}</PanelCardTitle>
        <AppText variant="caption" tone="secondary">{t(`reason_${entry.errorType}`)}</AppText>
      </PanelCard>
      <AppText variant="caption" tone="secondary">{t("stuckCopyright")}</AppText>
      <Button label={t("stuckAsk")} onPress={() => setComposing(true)} />
      <Button variant="secondary" label={t("stuckSkip")} onPress={onSkip} />
    </View>
  );
  return <AskCompose entry={entry} label={label} onBack={onSkip} onPosted={onPosted} onPostingChange={onPostingChange} />;
}

function AskCompose({ entry, label, onBack, onPosted, onPostingChange }: {
  entry: NotebookEntryDto;
  label: string;
  onBack: () => void;
  onPosted: (threadId?: string) => void;
  onPostingChange?: (posting: boolean) => void;
}) {
  const t = useTranslations("notebooks");
  const tCommon = useTranslations("common");
  const { space } = useThemeTokens();
  const { mediaImageSource } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const zones = useQuery({ queryKey: ["forum", "zones"], queryFn: listForumZones });
  const rooms = askZones(zones.data ?? []);
  const [zoneId, setZoneId] = useState("");
  const [title, setTitle] = useState(label);
  const [body, setBody] = useState("");
  const [withPhoto, setWithPhoto] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const postingRef = useRef(false);
  const zone = rooms.find(room => room.id === zoneId)?.id ?? rooms[0]?.id ?? "";
  // Only the question photo: the solution stays in the notebook (web rule).
  const photo = entry.storageKey && entry.url ? { key: entry.storageKey, url: entry.url } : null;

  async function post() {
    if (postingRef.current || !askReady(zone, title, body)) return;
    postingRef.current = true;
    setPosting(true);
    onPostingChange?.(true);
    setError(null);
    try {
      const attachments = withPhoto && photo ? [await copyNotebookPhoto(photo.key)] : undefined;
      const thread = await postZoneThread({ zoneId: zone, title, body, attachments });
      const linked = await linkNotebookThread(entry.id, thread.id).then(() => "linked" as const, () => "failed" as const);
      const outcome = linkOutcome(linked);
      toast.show(t(outcome.toast));
      void queryClient.invalidateQueries({ queryKey: ["notebook"] });
      void queryClient.invalidateQueries({ queryKey: ["forum"] });
      onPosted(thread.id);
      router.push({ pathname: "/(app)/community-thread", params: { id: thread.id, kind: "question" } } as never);
    } catch (failure) {
      setError(failure instanceof ApiClientError ? failure.message : t("postFailed"));
    } finally {
      postingRef.current = false;
      setPosting(false);
      onPostingChange?.(false);
    }
  }

  if (zones.isPending) return <Skeleton height={120} />;
  if (zones.isError) return <>
    <AppText tone="secondary">{tCommon("error_body")}</AppText>
    <Button variant="secondary" label={tCommon("retry")} onPress={() => void zones.refetch()} />
  </>;
  if (!rooms.length) return (
    <View style={{ gap: space.md }}>
      <AppText tone="secondary">{t("askNoZone")}</AppText>
      <Button label={t("askOpenCommunity")} onPress={() => { onPosted(); router.push("/(app)/(tabs)/community" as never); }} />
      <Button variant="secondary" label={t("stuckSkip")} onPress={onBack} />
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="caption" tone="secondary">{t("askHint")}</AppText>
      <AppText variant="caption" tone="secondary">{t("askZone")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {rooms.map(room => <Chip key={room.id} label={room.title} selected={zone === room.id} onPress={() => setZoneId(room.id)} />)}
      </View>
      <TextField label={t("askTitle")} value={title} onChangeText={setTitle} maxLength={200} />
      <TextField label={t("askBody")} value={body} onChangeText={setBody} multiline maxLength={4000} />
      {photo ? <View style={{ gap: space.sm }}>
        <Chip label={withPhoto ? t("askPhotoOn") : t("askPhoto")} selected={withPhoto} onPress={() => setWithPhoto(on => !on)} />
        {withPhoto ? <Image cachePolicy="none" source={mediaImageSource(photo.url)} contentFit="contain" style={{ height: 160 }}
          accessibilityLabel={t("askPhotoOn")} /> : null}
      </View> : null}
      <AppText variant="caption" tone="secondary">{t("stuckCopyright")}</AppText>
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <Button label={t("askPost")} loading={posting} disabled={!askReady(zone, title, body)} onPress={() => void post()} />
      <Button variant="secondary" label={t("stuckSkip")} disabled={posting} onPress={onBack} />
    </View>
  );
}
