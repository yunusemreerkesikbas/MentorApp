import { useState } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchDailyQuests } from "../../lib/coaching-api.js";
import { createDismissQueue } from "../../lib/plan-puhu.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { QuestsSheet, type QuestDestination } from "../panel/quests-sheet.js";
import { CoinSheet } from "./coin-sheet.js";
import { InviteSheet } from "./invite-sheet.js";
import { SettingsCard, SettingsRow } from "./settings-row.js";

type Sheet = "coin" | "quests" | "invite";

/** "Kazanımlar": three rows, each opening its sheet. Students only; hidden with the economy flag. */
export function EconomyCard() {
  const t = useTranslations("earned");
  const router = useRouter();
  const { availability } = useAppAvailability();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [dismiss] = useState(() => createDismissQueue(Platform.OS));
  const questsQuery = useQuery({ queryKey: ["economy", "quests"], queryFn: fetchDailyQuests, enabled: Boolean(availability?.economy) });
  if (!availability?.economy) return null;

  const close = () => setSheet(null);
  /** From one sheet to the next: iOS waits for the first to finish closing. */
  const swapTo = (next: Sheet) => {
    close();
    dismiss.queue(() => setSheet(next));
  };
  const goFromQuest = (destination: QuestDestination) => {
    if (destination === "invite") return swapTo("invite");
    close();
    if (destination === "plan") router.replace("/plan" as never);
    else router.push("/(app)/study-session" as never);
  };

  return (
    <>
      <SettingsCard title={t("title")}>
        <SettingsRow label={t("coin")} onPress={() => setSheet("coin")} />
        <SettingsRow label={t("quests")} onPress={() => setSheet("quests")} />
        <SettingsRow label={t("invite")} onPress={() => setSheet("invite")} />
      </SettingsCard>
      <CoinSheet visible={sheet === "coin"} onClose={close} onDismiss={dismiss.flush} onQuests={() => swapTo("quests")} />
      <QuestsSheet visible={sheet === "quests"} quests={questsQuery.data ?? []} onClose={close} onDismiss={dismiss.flush} onGo={goFromQuest}
        onRetry={questsQuery.isError && !questsQuery.data ? () => void questsQuery.refetch() : undefined} />
      {sheet === "invite" ? <InviteSheet onClose={close} /> : null}
    </>
  );
}
