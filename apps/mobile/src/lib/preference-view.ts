import type {
  PreferenceScenarioItemDto,
  PreferenceSimulationAccessDto,
  PreferenceSimulationDto,
  ProgramCatalogSearchItemDto,
  ProgramCatalogSearchResponseDto,
  YksScoreType,
} from "@mentor/types";
import type { PutPreferenceSimulationInput } from "@mentor/validation";

export type PreferenceDraft = {
  ranks: Record<YksScoreType, string>;
  programs: readonly ProgramCatalogSearchItemDto[];
};

export function preferenceAccessMessage(reason: PreferenceSimulationAccessDto["reason"]) {
  if (reason === "EXAM_NOT_SUPPORTED") return "yksOnly";
  if (reason === "DATASET_UNAVAILABLE") return "datasetUnavailable";
  return "unavailable";
}

export function preferenceDraftFromServer(simulation: PreferenceSimulationDto): PreferenceDraft {
  const ranks = simulation.scenario?.ranks;
  return {
    ranks: {
      SAY: String(ranks?.SAY ?? ""),
      EA: String(ranks?.EA ?? ""),
      SÖZ: String(ranks?.SÖZ ?? ""),
      DİL: String(ranks?.DİL ?? ""),
      TYT: String(ranks?.TYT ?? ""),
    },
    programs: simulation.scenario?.items.map(({ snapshot }) => snapshot) ?? [],
  };
}

export function preferenceSaveInput(
  simulation: PreferenceSimulationDto,
  draft: PreferenceDraft,
): PutPreferenceSimulationInput {
  const rank = (value: string) => value.trim() ? Number(value) : null;
  return {
    datasetVersion: simulation.dataset.version,
    expectedRevision: simulation.scenario?.revision ?? 0,
    ranks: {
      SAY: rank(draft.ranks.SAY), EA: rank(draft.ranks.EA), SÖZ: rank(draft.ranks.SÖZ),
      DİL: rank(draft.ranks.DİL), TYT: rank(draft.ranks.TYT),
    },
    programCodes: draft.programs.map(({ code }) => code),
  };
}

export function addProgramToDraft(
  programs: PreferenceDraft["programs"],
  program: ProgramCatalogSearchItemDto,
  limit: number,
) {
  if (programs.length >= limit || programs.some((item) => item.code === program.code)) return programs;
  return [...programs, program];
}

export function movePreferenceProgram(programs: PreferenceDraft["programs"], from: number, to: number) {
  const program = programs[from];
  if (!program || to < 0 || to >= programs.length || from === to) return programs;
  const reordered = programs.filter((_, index) => index !== from);
  reordered.splice(to, 0, program);
  return reordered;
}

export function nextProgramPage(current: ProgramCatalogSearchResponseDto) {
  return current.page * current.pageSize < current.total ? current.page + 1 : undefined;
}

export function preferenceComparisonView(item: PreferenceScenarioItemDto | undefined, format: (value: number) => string) {
  if (!item) return { key: "pending" } as const;
  const result = item.comparison;
  if (result.status === "NOT_COMPARABLE") return { key: result.reason } as const;
  return {
    key: "comparison",
    values: {
      user: format(result.userRank),
      cutoff: format(result.cutoffRank),
      delta: result.delta > 0 ? "+" + format(result.delta) : format(result.delta),
    },
  } as const;
}
