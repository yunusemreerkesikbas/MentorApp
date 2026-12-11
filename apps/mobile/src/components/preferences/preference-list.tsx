import { Pressable, View } from "react-native";
import { AltArrowUpIcon } from "@solar-icons/react-native/linear/alt-arrow-up";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import { TrashBinTrashIcon } from "@solar-icons/react-native/linear/trash-bin-trash";
import type { PreferenceScenarioItemDto, ProgramCatalogSearchItemDto } from "@mentor/types";
import type { ReactNode } from "react";
import { preferenceComparisonView } from "../../lib/preference-view.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Card } from "../ui/index.js";

export function PreferenceList({ programs, saved, limit, readOnly, busy, pending, goalId, goalBusy, onMove, onRemove, onGoal }: {
  programs: readonly ProgramCatalogSearchItemDto[];
  saved: readonly PreferenceScenarioItemDto[];
  limit: number;
  readOnly: boolean;
  busy: boolean;
  pending: boolean;
  goalId?: string | null;
  goalBusy: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (code: string) => void;
  onGoal: (item: ProgramCatalogSearchItemDto) => void;
}) {
  const t = useTranslations("preference");
  const { locale } = useLocale();
  const { palette, space } = useThemeTokens();
  const number = new Intl.NumberFormat(locale);
  const comparisons = new Map(saved.map((item) => [item.snapshot.code, item]));
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm }}>
        <AppText variant="sectionHeading" accessibilityRole="header">{t("list")}</AppText>
        <AppText tone="secondary">{t("listCount", { count: programs.length, limit })}</AppText>
      </View>
      {!programs.length ? <AppText tone="secondary">{t("listEmpty")}</AppText> : null}
      {programs.map((program, index) => {
        const savedItem = comparisons.get(program.code);
        const comparison = preferenceComparisonView(pending ? undefined : savedItem, number.format);
        const isGoal = goalId === program.universityId;
        return (
          <Card key={program.code} style={{ gap: space.sm }}>
            <AppText variant="cardTitle">{index + 1}. {program.name}</AppText>
            <AppText tone="secondary">{program.universityName} · {program.scoreType}</AppText>
            <AppText variant="caption" tone="secondary">{t(comparison.key, "values" in comparison ? comparison.values : undefined)}</AppText>
            {!readOnly ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              <ListAction label={t("moveUp", { name: program.name })} disabled={busy || index === 0}
                onPress={() => onMove(index, index - 1)}><AltArrowUpIcon size={20} color={palette.main} /></ListAction>
              <ListAction label={t("moveDown", { name: program.name })} disabled={busy || index === programs.length - 1}
                onPress={() => onMove(index, index + 1)}><AltArrowDownIcon size={20} color={palette.main} /></ListAction>
              <ListAction label={t("remove", { name: program.name })} disabled={busy} onPress={() => onRemove(program.code)}>
                <TrashBinTrashIcon size={19} color={palette.danger} />
              </ListAction>
            </View> : null}
            {savedItem ? <Button label={t(isGoal ? "goalSet" : "setGoal")}
              variant="secondary" disabled={isGoal || goalBusy}
              onPress={() => onGoal(program)} /> : null}
          </Card>
        );
      })}
    </View>
  );
}

function ListAction({ label, disabled = false, onPress, children }: {
  label: string; disabled?: boolean; onPress: () => void; children: ReactNode;
}) {
  const { palette, radii, touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={{
        width: touchTargets.min, height: touchTargets.min, borderRadius: radii.inner,
        alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1,
        backgroundColor: palette.surfaceAlt,
      }}>{children}</Pressable>
  );
}
