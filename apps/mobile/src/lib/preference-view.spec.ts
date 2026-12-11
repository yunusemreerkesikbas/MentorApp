import assert from "node:assert/strict";
import { test } from "node:test";
import type {
  PreferenceSimulationDto,
  PreferenceScenarioItemDto,
  ProgramCatalogDatasetDto,
  ProgramCatalogSearchItemDto,
} from "@mentor/types";
import {
  addProgramToDraft, movePreferenceProgram, nextProgramPage, preferenceAccessMessage,
  preferenceComparisonView, preferenceDraftFromServer, preferenceSaveInput,
} from "./preference-view.ts";

const dataset: ProgramCatalogDatasetDto = {
  examType: "YKS", version: "yks-2026", guideYear: 2026, placementYear: 2025,
  officialPreferenceLimit: 2, source: "ÖSYM", sourceUrl: "https://example.test", verifiedAt: "2026-07-19",
};
const first: ProgramCatalogSearchItemDto = {
  code: "111111111", name: "Bilgisayar Mühendisliği", faculty: "Mühendislik",
  level: "LISANS", scoreType: "SAY", quota: 50, guideYear: 2026, placementYear: 2025,
  successRank: 12000, universityId: "university1", universityName: "Üniversite",
  cityCode: "42", cityName: "Konya",
};
const second = { ...first, code: "222222222" };
const compared: PreferenceScenarioItemDto = {
  snapshot: { ...first, position: 1, source: dataset.source, sourceUrl: dataset.sourceUrl, verifiedAt: dataset.verifiedAt },
  comparison: { status: "COMPARED", userRank: 5000, cutoffRank: 12000, delta: 7000, direction: "AHEAD" },
};
const stored: PreferenceSimulationDto = {
  dataset, stale: false, refreshSummary: null,
  scenario: {
    id: "draft", datasetVersion: dataset.version, revision: 9, items: [compared],
    ranks: { SAY: 5000, EA: null, SÖZ: null, DİL: null, TYT: null },
    createdAt: "2026-07-20", updatedAt: "2026-07-21",
  },
};

test("uses explicit feature, exam and catalog access states", () => {
  assert.equal(preferenceAccessMessage("FEATURE_DISABLED"), "unavailable");
  assert.equal(preferenceAccessMessage("EXAM_NOT_SUPPORTED"), "yksOnly");
  assert.equal(preferenceAccessMessage("DATASET_UNAVAILABLE"), "datasetUnavailable");
});

test("reopens server order and sends revision and dataset with the edited request", () => {
  const reopened = preferenceDraftFromServer(stored);
  assert.equal(reopened.ranks.SAY, "5000");
  assert.deepEqual(reopened.programs.map(({ code }) => code), [first.code]);
  const programs = addProgramToDraft(reopened.programs, second, dataset.officialPreferenceLimit);
  assert.deepEqual(preferenceSaveInput(stored, {
    ranks: { ...reopened.ranks, SAY: "", SÖZ: "6789" },
    programs: movePreferenceProgram(programs, 1, 0),
  }), {
    datasetVersion: dataset.version, expectedRevision: 9,
    ranks: { SAY: null, EA: null, SÖZ: 6789, DİL: null, TYT: null },
    programCodes: [second.code, first.code],
  });
  assert.equal(preferenceSaveInput({ ...stored, scenario: null }, reopened).expectedRevision, 0);
});

test("honors the official limit, skips duplicate programs and keeps reorder bounds", () => {
  const programList = [first];
  assert.equal(addProgramToDraft(programList, first, 2), programList);
  assert.equal(addProgramToDraft(programList, second, 1), programList);
  assert.equal(movePreferenceProgram(programList, 0, -1), programList);
  assert.equal(movePreferenceProgram(programList, 0, 1), programList);
});

test("presents comparison data verbatim with locale formatting and has an unsaved state", () => {
  assert.deepEqual(preferenceComparisonView(compared, new Intl.NumberFormat("tr").format), {
    key: "comparison", values: { user: "5.000", cutoff: "12.000", delta: "+7.000" },
  });
  assert.deepEqual(preferenceComparisonView(undefined, String), { key: "pending" });
  assert.deepEqual(preferenceComparisonView({
    ...compared,
    comparison: {
      status: "NOT_COMPARABLE", reason: "MISSING_PLACEMENT_RANK", userRank: 5000,
      cutoffRank: null, delta: null, direction: null,
    },
  }, String), { key: "MISSING_PLACEMENT_RANK" });
});

test("fetches only available pages from the search response", () => {
  const response = { dataset, items: [first], total: 41, page: 2, pageSize: 20 };
  assert.equal(nextProgramPage(response), 3);
  assert.equal(nextProgramPage({ ...response, page: 3 }), undefined);
  assert.equal(nextProgramPage({ ...response, total: 0, items: [] }), undefined);
});
