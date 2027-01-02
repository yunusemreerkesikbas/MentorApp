import { StyleSheet, Switch, useWindowDimensions, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { revertFailedChoice } from "@mentor/core";
import type { CoachProfileDto } from "@mentor/types";
import { colors } from "@mentor/ui/tokens";
import type { CoachProfilePatchInput } from "@mentor/validation";
import { fetchCoachProfile, updateCoachProfilePreferences } from "../../lib/coach-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { CompanionBubble } from "../panel/companion-bubble.js";
import { FormSheet } from "../panel/primitives.js";
import { SheetError } from "../settings/sheet-error.js";
import { AppText, Chip, Skeleton, SlidingTabs } from "../ui/index.js";
import { CoachMemoryFacts } from "./coach-memory-facts.js";
import { useOptimisticSave } from "./use-optimistic-save.js";

/** "Puhu'nun ayarları": how Puhu talks and what it may remember. Every choice saves on tap. */
export function CoachSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTranslations("coach");
  const common = useTranslations("common");
  return <FormSheet visible={visible} title={t("settings_title")} closeLabel={common("close")} onClose={onClose}>
    <CompanionBubble text={t("calibration_title")} />
    <Preferences />
    <CoachMemoryFacts />
  </FormSheet>;
}

function Preferences() {
  const t = useTranslations("coach");
  const { palette } = useThemeTokens();
  const profile = useQuery({ queryKey: ["coach", "profile"], queryFn: fetchCoachProfile });
  const save = useOptimisticSave<CoachProfileDto, CoachProfilePatchInput>({
    queryKey: ["coach", "profile"],
    save: updateCoachProfilePreferences,
    apply: (data, patch) => ({ ...data, ...patch }),
    revert: revertFailedChoice,
  });

  if (!profile.data) {
    return profile.isFetching
      ? <View style={styles.bones}>{[72, 72, 56].map((height, index) => <Skeleton key={index} height={height} />)}</View>
      : <SheetError message={t("settings_error")} onRetry={() => void profile.refetch()} />;
  }
  const { supportPreference, directnessPreference, memoryConsent } = profile.data;
  const remembers = memoryConsent === "GRANTED";
  return <>
    {/* The chat reads an empty preference as balanced, so that is what shows. */}
    <Question label={t("calibration_support")} value={supportPreference ?? "BALANCED"}
      onChange={(value) => save.mutate({ supportPreference: value })} items={[
        { id: "EMOTIONAL", label: t("calibration_emotional") },
        { id: "BALANCED", label: t("calibration_balanced") },
        { id: "ACTION", label: t("calibration_action") },
      ]} />
    <Question label={t("calibration_directness")} value={directnessPreference ?? "BALANCED"}
      onChange={(value) => save.mutate({ directnessPreference: value })} items={[
        { id: "GENTLE", label: t("directness_GENTLE") },
        { id: "BALANCED", label: t("directness_BALANCED") },
        { id: "DIRECT", label: t("directness_DIRECT") },
      ]} />
    <View style={[styles.memory, { borderTopColor: palette.playLine }]}>
      <View style={styles.memoryText}>
        <AppText style={styles.label}>{t("memory_question")}</AppText>
        <AppText variant="caption" tone="secondary">{t(remembers ? "memory_on" : "memory_off")}</AppText>
      </View>
      <Switch accessibilityLabel={t("memory_question")} value={remembers}
        onValueChange={(next) => save.mutate({ memoryConsent: next ? "GRANTED" : "DECLINED" })}
        trackColor={{ false: palette.playTrack, true: palette.ctaPlayBg }} thumbColor={colors.surface} ios_backgroundColor={palette.playTrack} />
    </View>
  </>;
}

function Question<T extends string>({ label, value, items, onChange }: {
  label: string;
  value: T;
  items: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { fontScale } = useWindowDimensions();
  return <View style={styles.question}>
    <AppText style={styles.label}>{label}</AppText>
    {/* A third of a narrow phone cannot hold "Önce sakinleştir" at a larger text size. */}
    {fontScale > 1.1 ? <View accessibilityLabel={label} style={styles.chips}>
      {items.map((item) => <Chip key={item.id} label={item.label} selected={item.id === value}
        onPress={() => { if (item.id !== value) onChange(item.id); }} />)}
    </View> : <SlidingTabs compact items={items} value={value} onChange={onChange} accessibilityLabel={label} />}
  </View>;
}

const styles = StyleSheet.create({
  bones: { gap: 16 },
  question: { gap: 8 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  memory: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  memoryText: { flex: 1, gap: 2 },
});
