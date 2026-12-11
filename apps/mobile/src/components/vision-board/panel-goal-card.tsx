import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isPremiumFeatureAvailable } from "@mentor/core";
import { useSubscriptionView } from "../../lib/premium.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { View } from "react-native";
import type { VisionDto } from "@mentor/types";
import { PanelCard, PanelCardTitle } from "../panel/primitives.js";
import { AppText, Button } from "../ui/index.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PremiumLockNudge } from "../premium/premium-lock-nudge.js";
import { BoardStage } from "./board-stage.js";
import { writeVisionNote } from "../../lib/vision-board-api.js";
import { visionNoteRequest } from "../../lib/vision-board-view.js";

export function GoalCard({ vision, onOpenGoal, onOpenBoard, onOpenDesk }: {
  vision: VisionDto | null; onOpenGoal: () => void; onOpenBoard: () => void; onOpenDesk: () => void;
}) {
  const t = useTranslations("visionBoard");
  const subscription = useSubscriptionView();
  const { availability } = useAppAvailability();
  const noteEnabled = Boolean(availability?.aiCoach) && isPremiumFeatureAvailable(subscription, "vision.note");
  const panel = useTranslations("panel");
  const { space } = useThemeTokens();
  const queryClient = useQueryClient();
  const requested = useRef(false);
  const note = useMutation({
    mutationFn: writeVisionNote,
    // Premium extra: a failure leaves the plain goal, as on the web.
    onSuccess: ({ note: aiNote }) => queryClient.setQueryData<VisionDto | null>(["coaching", "vision"],
      (current) => current ? { ...current, aiNote } : current),
  });
  useEffect(() => {
    if (!visionNoteRequest(vision, noteEnabled, requested.current)) return;
    requested.current = true;
    note.mutate();
  }, [vision, noteEnabled, note]);
  return <>
    <PanelCard style={{ gap: space.md }}>
      <PanelCardTitle>{t("home")}</PanelCardTitle>
      {vision?.board?.status === "PUBLISHED" && <BoardStage doc={vision.board} />}
      <AppText>{vision?.goalTitle || panel("goal_empty")}</AppText>
      {noteEnabled && note.isPending ? <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite">{t("noteWriting")}</AppText>
        : noteEnabled && vision?.aiNote ? <View style={{ gap: space.xs }}>
          <AppText variant="caption" tone="secondary" style={{ fontWeight: "800" }}>{t("noteLabel")}</AppText>
          <AppText tone="secondary">{vision.aiNote}</AppText>
        </View> : vision ? <PremiumLockNudge feature="vision.note" label="nudge_vision" /> : null}
      <Button label={vision ? panel("goal_edit") : panel("goal_set_cta")} variant="secondary" onPress={onOpenGoal} />
      {vision && <Button label={t("reopen")} onPress={onOpenBoard} />}
    </PanelCard>
    <Button label={t("desk")} variant="secondary" onPress={onOpenDesk} />
  </>;
}
