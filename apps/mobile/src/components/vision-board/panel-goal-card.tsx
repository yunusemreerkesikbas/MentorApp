import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isPremiumFeatureAvailable } from "@mentor/core";
import { useSubscriptionView } from "../../lib/premium.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { Pressable, View } from "react-native";
import { PenIcon } from "@solar-icons/react-native/linear/pen";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import type { VisionDto } from "@mentor/types";
import { PanelCard, PanelCardTitle } from "../panel/primitives.js";
import { AppText, Button } from "../ui/index.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PremiumLockNudge } from "../premium/premium-lock-nudge.js";
import { HungBoard } from "./hung-board.js";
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
  const { space, palette } = useThemeTokens();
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
  const published = vision?.board?.status === "PUBLISHED" ? vision.board : null;
  return (
    <PanelCard style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <PanelCardTitle>{t("home")}</PanelCardTitle>
        {vision && <Pressable accessibilityRole="button" accessibilityLabel={t("editGoal")} onPress={onOpenGoal}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginVertical: -space.sm, marginRight: -space.sm }}>
          <PenIcon size={20} color={palette.secondary} />
        </Pressable>}
      </View>
      {/* The goal already reads inside a published board; the text is only for a goal without one. */}
      {published ? <HungBoard doc={published} /> : <AppText>{vision?.goalTitle || panel("goal_empty")}</AppText>}
      {noteEnabled && note.isPending ? <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite">{t("noteWriting")}</AppText>
        : noteEnabled && vision?.aiNote ? <View style={{ gap: space.xs }}>
          <AppText variant="caption" tone="secondary" style={{ fontWeight: "800" }}>{t("noteLabel")}</AppText>
          <AppText tone="secondary">{vision.aiNote}</AppText>
        </View> : vision ? <PremiumLockNudge feature="vision.note" label="nudge_vision" /> : null}
      {vision ? <Button label={t("reopen")} onPress={onOpenBoard} /> : <Button label={panel("goal_set_cta")} onPress={onOpenGoal} />}
      <Pressable accessibilityRole="button" onPress={onOpenDesk}
        style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs }}>
        <AppText style={{ fontWeight: "800", color: palette.main }}>{t("desk")}</AppText>
        <AltArrowRightIcon size={18} color={palette.main} />
      </Pressable>
    </PanelCard>
  );
}
