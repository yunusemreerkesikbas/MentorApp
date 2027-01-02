import { useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PlayIcon } from "@solar-icons/react-native/bold/play";
import { StarsIcon } from "@solar-icons/react-native/bold/stars";
import { ChecklistMinimalisticIcon } from "@solar-icons/react-native/linear/checklist-minimalistic";
import { StopwatchIcon } from "@solar-icons/react-native/linear/stopwatch";
import { fetchCoachAccess } from "../../lib/coach-api.js";
import { coachUnlockView, type CoachGate } from "../../lib/coach-composer-access.js";
import { fetchDailyQuests, fetchEconomyBalance } from "../../lib/coaching-api.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { useRewardedAd } from "../../lib/use-rewarded-ad.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { FormSheet, ProgressLine } from "../panel/primitives.js";
import { QuestsSheet, type QuestDestination } from "../panel/quests-sheet.js";
import { usePaywall } from "../premium/use-paywall.js";
import { AppText, Button } from "../ui/index.js";
import { UnlockCaption, UnlockRow } from "../unlock/unlock-rows.js";

/** The refused try: a typed message still waiting in the field, or "write again" on Puhu's last reply. */
export interface CoachRefusal {
  gate: CoachGate;
  attempt: "send" | "rewrite";
}

const TITLES = { coin: "title", premium: "title", spent: "title_spent", quota: "title_quota" } as const;

/**
 * Opens over the chat when the API refuses a message, with the next step to take right there.
 * The one place near the chat where Coin may appear (AGENTS.md §4 #3).
 */
export function CoachUnlockSheet({ refusal, onSend, onLeaveTab, onClose }: {
  refusal: CoachRefusal | null;
  onSend: (attempt: CoachRefusal["attempt"]) => void;
  /** Just before a quest opens another tab, which ends the chat screen. */
  onLeaveTab: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("coachUnlock");
  const router = useRouter();
  const paywall = usePaywall();
  const [questsOpen, setQuestsOpen] = useState(false);
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));
  const questsQuery = useQuery({ queryKey: ["economy", "quests"], queryFn: fetchDailyQuests, enabled: questsOpen });
  // The last refusal stays drawn while the sheet slides out.
  const last = useRef(refusal);
  if (refusal) last.current = refusal;
  const shown = last.current;
  if (!shown) return null;

  /** iOS shows the next modal only after this one has gone. */
  const leaveFor = (next: () => void) => {
    onClose();
    dismiss.queue(next);
  };
  const startSession = () => router.push("/(app)/study-session" as never);
  const goFromQuest = (destination: QuestDestination) => {
    if (destination === "study-session") return startSession();
    onLeaveTab();
    router.replace((destination === "plan" ? "/plan" : "/settings") as never);
  };

  return (
    <>
      <FormSheet visible={refusal !== null} title={t(TITLES[shown.gate])} closeLabel={t("close")}
        onClose={onClose} onDismiss={dismiss.flush}>
        <UnlockBody
          refusal={shown}
          canSell={paywall.canSell}
          onSend={() => leaveFor(() => onSend(shown.attempt))}
          onSession={() => leaveFor(startSession)}
          onQuests={() => leaveFor(() => setQuestsOpen(true))}
          onPremium={() => leaveFor(() => paywall.open("coach.chat"))}
          onClose={onClose}
        />
      </FormSheet>
      <QuestsSheet visible={questsOpen} quests={questsQuery.data ?? []} onClose={() => setQuestsOpen(false)} onGo={goFromQuest}
        onRetry={questsQuery.isError && !questsQuery.data ? () => void questsQuery.refetch() : undefined} />
    </>
  );
}

/** Apart from the sheet, so its queries and a running ad end when the sheet has closed. */
function UnlockBody({ refusal, canSell, onSend, onSession, onQuests, onPremium, onClose }: {
  refusal: CoachRefusal;
  canSell: boolean;
  onSend: () => void;
  onSession: () => void;
  onQuests: () => void;
  onPremium: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("coachUnlock");
  const tAds = useTranslations("ads");
  const { palette, space } = useThemeTokens();
  const queryClient = useQueryClient();
  const isCoin = refusal.gate === "coin";
  const accessQuery = useQuery({ queryKey: ["coach", "access"], queryFn: fetchCoachAccess });
  const balanceQuery = useQuery({ queryKey: ["economy", "balance"], queryFn: fetchEconomyBalance, enabled: isCoin });
  const { row, busy, watch } = useRewardedAd({
    onRewarded: () => void queryClient.invalidateQueries({ queryKey: ["coach", "access"] }),
  });
  const view = coachUnlockView({
    gate: refusal.gate, access: accessQuery.data, coin: balanceQuery.data?.coinConfirmed, ad: row, canSell,
  });
  const rewrite = refusal.attempt === "rewrite";
  const variant = (lead: typeof view.lead) => (view.lead === lead ? "primary" : "secondary");

  const lines = {
    ready: t("ready"),
    short: view.cost === undefined ? null : t(rewrite ? "cost_rewrite" : "cost", { cost: view.cost }),
    spent: t("spent"),
    quota: t("quota"),
    premium: t("premium_only"),
  };
  const intro = [rewrite ? null : t("kept"), lines[view.kind]].filter(Boolean).join(" ");

  return (
    <>
      <View accessibilityLiveRegion="polite" style={{ gap: space.md, paddingBottom: space.lg }}>
        {intro ? <AppText variant="body">{intro}</AppText> : null}
        {isCoin && view.cost !== undefined && view.coin !== undefined ? (
          <View style={{ gap: space.xs }}>
            <ProgressLine value={view.coin} max={view.cost} complete={view.kind === "ready"}
              label={t("progress", { coin: view.coin, cost: view.cost })} />
            <AppText variant="caption" tone="secondary" tabularNums style={styles.count}>
              {t("progress", { coin: view.coin, cost: view.cost })}
            </AppText>
          </View>
        ) : null}
      </View>

      {view.kind === "ready" ? <Button label={t(rewrite ? "rewrite" : "send")} onPress={onSend} /> : null}

      {view.ad?.kind === "ready" ? (
        <UnlockRow title={t("ad_title")} aside={tAds("label")} icon={<PlayIcon size={22} color={palette.ctaPlayBg} />}>
          <UnlockCaption>{t("ad_detail", { coin: view.ad.rewardCoin, count: view.ad.remaining })}</UnlockCaption>
          <Button label={busy ? tAds("watching") : t("ad_cta")} variant={variant("ad")} disabled={busy} onPress={() => void watch()} />
        </UnlockRow>
      ) : null}
      {view.ad?.kind === "study" ? (
        <UnlockRow title={t("study_title")} icon={<StopwatchIcon size={22} color={palette.ctaPlayBg} />}>
          <UnlockCaption>{t("study_detail")}</UnlockCaption>
          <Button label={t("study_cta")} variant={variant("ad")} onPress={onSession} />
        </UnlockRow>
      ) : null}
      {view.ad?.kind === "pending" ? <UnlockCaption>{tAds("pending")}</UnlockCaption> : null}

      {view.quests ? (
        <UnlockRow title={t("quests_title")} icon={<ChecklistMinimalisticIcon size={22} color={palette.ctaPlayBg} />}>
          <Button label={t("quests_cta")} variant={variant("quests")} onPress={onQuests} />
        </UnlockRow>
      ) : null}
      {view.premium ? (
        <UnlockRow title={t("premium_title")} icon={<StarsIcon size={22} color={palette.ctaPlayBg} />}>
          {view.kind === "premium" ? null : <UnlockCaption>{t(view.kind === "spent" ? "premium_more" : "premium_detail")}</UnlockCaption>}
          <Button label={t("premium_cta")} variant={variant("premium")} onPress={onPremium} />
        </UnlockRow>
      ) : null}
      {view.kind === "ready" || view.kind === "short" ? null : (
        <Button label={t("ok")} variant={view.lead ? "secondary" : "primary"} onPress={onClose} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  count: { textAlign: "right", fontWeight: "700" },
});
