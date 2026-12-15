import { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import type { QuestProgressView } from "@mentor/types";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Chip, SlidingTabs } from "../ui/index.js";
import { RewardedQuestRow } from "../ads/rewarded-quest-row.js";
import { BottomSheet, ProgressLine } from "./primitives.js";

const SECTION_LABELS = {
  daily_ritual: "quests_section_daily",
  weekly_ritual: "quests_section_weekly",
  milestone: "quests_section_milestone",
  onboarding: "quests_section_onboarding",
} as const satisfies Record<QuestProgressView["category"], string>;

type Section = keyof typeof SECTION_LABELS;
const SECTIONS = Object.keys(SECTION_LABELS) as Section[];

/** Where a quest's step can be taken from the phone; the other actions only show progress. */
export type QuestDestination = "plan" | "study-session" | "invite";

const DESTINATIONS: Partial<Record<NonNullable<QuestProgressView["action"]>, QuestDestination>> = {
  plan: "plan",
  "study-session": "study-session",
  invite: "invite",
};

/**
 * The web's `EconomyQuestsCard` groups, with the rewarded-ad quest in the daily tab.
 * Mobile continues to show quests with supported destinations and readable progress.
 */
export function QuestsSheet({
  visible,
  quests,
  onClose,
  onGo,
  onRetry,
  onDismiss,
}: {
  visible: boolean;
  quests: QuestProgressView[];
  /** Set when loading failed, so an empty list reads as an error with a retry, not as "no quests". */
  onRetry?: () => void;
  onClose: () => void;
  onGo: (destination: QuestDestination) => void;
  /** iOS only: the sheet has finished closing, so the next modal may open (`createDismissQueue`). */
  onDismiss?: () => void;
}) {
  const t = useTranslations("panel");
  const { height } = useWindowDimensions();
  const [selected, setSelected] = useState<Section>("daily_ritual");
  const shown = quests.filter((quest) => quest.action !== "subscription");
  const sections = SECTIONS.filter((id) => id === "daily_ritual" || shown.some((quest) => quest.category === id));
  const active = sections.includes(selected) ? selected : "daily_ritual";
  const activeQuests = shown.filter((quest) => quest.category === active);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      closeLabel={t("sheet_close")}
      onDismiss={onDismiss}
      scrollable
      sheetStyle={{ maxHeight: height * 0.78 }}
      bodyContentStyle={styles.list}
      header={
        <View style={styles.section}>
          <AppText accessibilityRole="header" style={styles.title}>{t("quests_sheet_title")}</AppText>
          <SlidingTabs variant="underline" value={active} onChange={setSelected}
            accessibilityLabel={t("quests_sheet_title")}
            items={sections.map((id) => ({ id, label: t(SECTION_LABELS[id]) }))} />
        </View>
      }
    >
      {onRetry && shown.length === 0 ? (
        <View style={styles.section}>
          <AppText variant="caption" tone="danger" accessibilityRole="alert">{t("quests_load_error")}</AppText>
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}>
            <AppText style={{ fontWeight: "800" }}>{t("retry")}</AppText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.section}>
          {activeQuests.length === 0 ? <AppText tone="secondary">{t("quests_section_empty")}</AppText> : null}
          {activeQuests.map((quest) => (
            <QuestRow
              key={quest.id}
              quest={quest}
              onGo={(destination) => {
                onClose();
                onGo(destination);
              }}
            />
          ))}
          {active === "daily_ritual" ? (
            <RewardedQuestRow
              onStartSession={() => {
                onClose();
                onGo("study-session");
              }}
            />
          ) : null}
        </View>
      )}
    </BottomSheet>
  );
}

function QuestRow({
  quest,
  onGo,
}: {
  quest: QuestProgressView;
  onGo: (destination: QuestDestination) => void;
}) {
  const t = useTranslations("panel");
  const { palette } = useThemeTokens();
  const target = Math.max(quest.progressTarget ?? 1, 1);
  const current = quest.completed ? target : Math.min(quest.progressCurrent ?? 0, target);
  const destination = !quest.completed && quest.action ? DESTINATIONS[quest.action] : undefined;
  const reward = quest.completed
    ? t("quest_completed")
    : quest.rewardUnit === "XP"
      ? t("quest_reward_xp", { count: quest.rewardAmount })
      : quest.rewardUnit === "COIN"
        ? t("quest_reward_coin", { count: quest.rewardAmount })
        : null;

  const body = (
    <>
      {quest.completed || quest.rewardPendingMessage ? <CheckCircleIcon size={20} color={palette.success} /> : (
        <View style={[styles.statusRing, { borderColor: palette.muted }]} />
      )}
      <View style={styles.rowBody}>
        <View style={styles.rowHead}>
          <AppText numberOfLines={2} tone={quest.completed ? "secondary" : "main"}
            style={[styles.rowTitle, quest.completed && styles.completed]}>
            {quest.title}
          </AppText>
          {target > 1 && !quest.completed ? (
            <AppText tabularNums style={[styles.rowCount, { color: palette.secondary }]}>
              {current}/{target}
            </AppText>
          ) : null}
        </View>
        {target > 1 && !quest.completed ? <ProgressLine label={quest.title} value={current} max={target} /> : null}
        {!quest.completed && quest.rewardPendingMessage ? (
          <AppText variant="micro" tone="secondary">{quest.rewardPendingMessage}</AppText>
        ) : null}
      </View>
      {reward && (quest.completed || !quest.rewardPendingMessage) ? (
        <Chip label={reward} tone={quest.completed ? "success" : "default"} style={styles.reward} />
      ) : null}
      {destination ? <AltArrowRightIcon size={18} color={palette.secondary} /> : null}
    </>
  );

  return destination ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => onGo(destination)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? palette.surfaceAlt : palette.surface, borderColor: palette.border },
      ]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>{body}</View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "800",
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  list: {
    gap: 16,
    paddingBottom: 4,
  },
  section: {
    gap: 8,
  },
  statusRing: { width: 20, height: 20, borderWidth: 1.5, borderRadius: 10 },
  completed: { textDecorationLine: "line-through" },
  reward: { alignSelf: "center" },
  row: {
    minHeight: 56,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  rowHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  rowTitle: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "800",
  },
  rowCount: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
  },
});
