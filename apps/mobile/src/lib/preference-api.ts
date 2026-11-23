import {
  getCoachingControllerGetPreferenceSimulationAccessUrl,
  getCoachingControllerGetPreferenceSimulationUrl,
  getCoachingControllerRefreshPreferenceSimulationUrl,
  getGeoControllerSearchProgramsUrl,
  http,
} from "@mentor/api-client";
import type {
  ExamType,
  PreferenceSimulationAccessDto,
  PreferenceSimulationDto,
  PreferenceSimulationRefreshResultDto,
  ProgramCatalogSearchResponseDto,
} from "@mentor/types";
import {
  programCatalogSearchQuerySchema,
  type ProgramCatalogSearchQuery,
  type PutPreferenceSimulationInput,
} from "@mentor/validation";

export function preferenceAccessKey(userId?: string, examType?: ExamType | null) {
  return ["preference-access", userId, examType] as const;
}

export function fetchPreferenceAccess(signal?: AbortSignal) {
  return http<PreferenceSimulationAccessDto>(getCoachingControllerGetPreferenceSimulationAccessUrl(), { signal });
}

export function fetchPreferenceDraft(signal?: AbortSignal) {
  return http<PreferenceSimulationDto>(getCoachingControllerGetPreferenceSimulationUrl(), { signal });
}

export function savePreferenceDraft(input: PutPreferenceSimulationInput) {
  return http<PreferenceSimulationDto>(getCoachingControllerGetPreferenceSimulationUrl(), {
    method: "PUT", body: JSON.stringify(input),
  });
}

export function refreshPreferenceDraft(expectedRevision: number) {
  return http<PreferenceSimulationRefreshResultDto>(getCoachingControllerRefreshPreferenceSimulationUrl(), {
    method: "POST", body: JSON.stringify({ expectedRevision }),
  });
}

export function searchYksPrograms(input: ProgramCatalogSearchQuery, signal?: AbortSignal) {
  return http<ProgramCatalogSearchResponseDto>(
    getGeoControllerSearchProgramsUrl(programCatalogSearchQuerySchema.parse(input)),
    { signal },
  );
}
