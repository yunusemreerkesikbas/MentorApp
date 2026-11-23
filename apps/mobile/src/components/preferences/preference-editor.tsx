import { useCallback, useMemo, useState } from "react";
import { Alert, Modal, ScrollView, View } from "react-native";
import { usePreventRemove } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import { YKS_SCORE_TYPES, type PreferenceSimulationDto, type ProgramCatalogSearchItemDto } from "@mentor/types";
import { fetchVision, upsertVision } from "../../lib/coaching-api.js";
import { addProgramToDraft, movePreferenceProgram } from "../../lib/preference-view.js";
import { goalFields } from "../../lib/vision-board-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { MentorshipStackBar } from "../mentorship/coach-identity-badges.js";
import { AppText, Button, Card, TextField } from "../ui/index.js";
import { PreferenceList } from "./preference-list.js";
import { PreferenceSource } from "./preference-source.js";
import { ProgramSearchList } from "./program-search-list.js";
import { usePreferenceDraft } from "./use-preference-draft.js";

const visionKey = ["coaching", "vision"] as const;

export function PreferenceEditor({ userId, simulation, backgroundError, onRetry }: {
  userId: string;
  simulation: PreferenceSimulationDto;
  backgroundError?: Error | null;
  onRetry: () => void;
}) {
  const t = useTranslations("preference");
  const common = useTranslations("common");
  const { palette, space } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const draft = usePreferenceDraft(userId, simulation);
  const [searchOpen, setSearchOpen] = useState(false);
  const vision = useQuery({ queryKey: visionKey, queryFn: fetchVision });
  const goalMutation = useMutation({
    mutationFn: async (program: ProgramCatalogSearchItemDto) => {
      // Read the current goal before patching its targets so existing board metadata is preserved.
      const current = await fetchVision();
      return upsertVision({
        ...goalFields(current),
        goalTitle: current?.goalTitle ?? program.name,
        targetCityCode: program.cityCode,
        targetUniversityId: program.universityId,
      });
    },
    onSuccess: async (fresh) => {
      await client.cancelQueries({ queryKey: visionKey });
      client.setQueryData(visionKey, fresh);
    },
  });
  const selectedCodes = useMemo(() => new Set(draft.value.programs.map(({ code }) => code)), [draft.value.programs]);
  const limit = draft.baseline.dataset.officialPreferenceLimit;
  const canAdd = draft.value.programs.length < limit;
  const readOnly = draft.baseline.stale || draft.needsReload;
  const edit = draft.edit;
  const add = useCallback((program: ProgramCatalogSearchItemDto) => edit((current) => {
    const programs = addProgramToDraft(current.programs, program, limit);
    return programs === current.programs ? current : { ...current, programs };
  }), [edit, limit]);

  usePreventRemove(draft.dirty || draft.busy, ({ repeat }) => {
    if (draft.busy) return;
    Alert.alert(t("discardTitle"), t("discardBody"), [
      { text: common("cancel"), style: "cancel" },
      { text: t("discard"), style: "destructive", onPress: () => {
        if (draft.discard()) repeat();
      } },
    ]);
  });

  function reload() {
    if (!draft.dirty) {
      void draft.reload();
      return;
    }
    Alert.alert(t("conflict"), t("reloadBody"), [
      { text: common("cancel"), style: "cancel" },
      { text: t("reload"), style: "destructive", onPress: () => void draft.reload() },
    ]);
  }

  const failure = draft.failure;
  const failed = failure?.cause instanceof ApiClientError ? failure.cause.body.message
    : failure?.action === "save" ? t("saveError") : t("refreshError");

  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
        gap: space.lg, padding: space.lg, paddingBottom: insets.bottom + space.xl,
      }}>
        <AppText tone="secondary">{t("disclaimer")}</AppText>
        {backgroundError ? <Card style={{ gap: space.sm }}>
          <AppText accessibilityRole="alert" tone="danger">
            {backgroundError instanceof ApiClientError ? backgroundError.body.message : common("offline_banner")}
          </AppText>
          <Button variant="secondary" label={common("retry")} onPress={onRetry} />
        </Card> : null}
        {draft.baseline.stale ? <Card variant="alt" style={{ gap: space.sm }}>
          <AppText>{t("stale", { count: draft.baseline.refreshSummary?.removableProgramCodes.length ?? 0 })}</AppText>
          <Button label={t("refresh")} loading={draft.busy} disabled={draft.needsReload}
            onPress={() => void draft.refresh()} />
        </Card> : null}
        {draft.removedCodes?.length ? <AppText accessibilityLiveRegion="polite" tone="secondary">
          {t("removed", { codes: draft.removedCodes.join(", ") })}
        </AppText> : null}
        {failure ? <Card style={{ gap: space.sm }}>
          <AppText accessibilityRole="alert" tone="danger">{failed}</AppText>
          {draft.needsReload ? <Button label={t("conflict")} variant="secondary"
            loading={draft.busy} onPress={reload} /> : null}
        </Card> : null}
        <Card style={{ gap: space.md }}>
          <AppText variant="sectionHeading" accessibilityRole="header">{t("ranks")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {YKS_SCORE_TYPES.map((type) => (
              <View key={type} style={{ flexBasis: "46%", flexGrow: 1 }}>
                <TextField label={t("rankLabel", { score: type })} value={draft.value.ranks[type]}
                  keyboardType="number-pad" editable={!readOnly && !draft.busy}
                  onChangeText={(value) => edit((previous) => ({
                    ...previous, ranks: { ...previous.ranks, [type]: value.replace(/[^0-9]/g, "") },
                  }))} />
              </View>
            ))}
          </View>
          {draft.invalid ? <AppText tone="danger" accessibilityRole="alert">{t("rankInvalid")}</AppText> : null}
          {draft.busy || (simulation.scenario && !draft.dirty) ? <AppText accessibilityLiveRegion="polite" variant="caption" tone="secondary">
            {t(draft.busy ? "saving" : "saved")}
          </AppText> : null}
          {draft.dirty && !readOnly ? <Button label={common("save")} loading={draft.busy} disabled={draft.invalid}
            onPress={() => void draft.save()} /> : null}
        </Card>
        <Button label={t("searchTitle")} variant="secondary" disabled={readOnly}
          onPress={() => setSearchOpen(true)} />
        <PreferenceList programs={draft.value.programs} saved={draft.baseline.scenario?.items ?? []}
          limit={limit} readOnly={readOnly} busy={draft.busy} pending={draft.dirty} goalId={vision.data?.targetUniversityId}
          goalBusy={goalMutation.isPending || draft.dirty} onGoal={(program) => goalMutation.mutate(program)}
          onMove={(from, to) => edit((current) => ({
            ...current, programs: movePreferenceProgram(current.programs, from, to),
          }))}
          onRemove={(code) => edit((current) => ({
            ...current, programs: current.programs.filter((item) => item.code !== code),
          }))} />
        {goalMutation.isError ? <AppText accessibilityRole="alert" tone="danger">
          {goalMutation.error instanceof ApiClientError ? goalMutation.error.body.message : t("goalError")}
        </AppText> : null}
        <PreferenceSource dataset={draft.baseline.dataset} />
      </ScrollView>
      {searchOpen ? <Modal visible animationType="slide" onRequestClose={() => setSearchOpen(false)}>
        <View style={{ flex: 1, backgroundColor: palette.bg }}>
          <MentorshipStackBar title={t("searchTitle")} onBack={() => setSearchOpen(false)} />
          <ProgramSearchList selectedCodes={selectedCodes} canAdd={canAdd}
            additionsPaused={readOnly || draft.busy} onAdd={add} />
        </View>
      </Modal> : null}
    </>
  );
}
