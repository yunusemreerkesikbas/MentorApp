import { describe, expect, it } from "vitest";
import { ExamType } from "@mentor/types";
import { evaluateAdPolicy, istanbulDayStart } from "./ad-policy";

const enabledRewarded = {
  globalEnabled: true,
  formatEnabled: true,
  placementEnabled: true,
  format: "REWARDED" as const,
  countryCode: "TR",
  examType: ExamType.KPSS,
  contentExamType: null,
  isPremium: false,
  userId: "user-1",
  rolloutPercent: 100,
  displayAllowedCountries: ["TR"],
};

describe("evaluateAdPolicy", () => {
  it.each([[ExamType.KPSS, "NONE"], [ExamType.YKS, "TEEN"], [ExamType.LGS, "CHILD"]] as const)("serves each verified exam family in Turkey (%s)", (contentExamType, audienceTreatment) => {
    expect(evaluateAdPolicy({ ...enabledRewarded, format: "DISPLAY", examType: null, contentExamType, userId: null }))
      .toEqual({ enabled: true, reason: null, audienceTreatment });
  });

  it("keeps the stricter teen profile protection on adult content", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, format: "DISPLAY", examType: ExamType.YKS, contentExamType: ExamType.KPSS }).audienceTreatment).toBe("TEEN");
  });
  it.each([null, "", "XX", "US"])("blocks display inventory outside the country allowlist (%s)", (countryCode) => {
    expect(evaluateAdPolicy({ ...enabledRewarded, format: "DISPLAY", countryCode }))
      .toEqual({ enabled: false, reason: "REGION_NOT_ENABLED", audienceTreatment: "NONE" });
  });

  it("normalizes the edge country and honours an empty display allowlist", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, format: "DISPLAY", countryCode: " tr " }).enabled).toBe(true);
    expect(evaluateAdPolicy({ ...enabledRewarded, format: "DISPLAY", displayAllowedCountries: [] }).enabled).toBe(false);
  });
  it("renews the daily window exactly at Istanbul midnight", () => {
    expect(istanbulDayStart(new Date("2026-08-29T20:59:59.000Z"))).toEqual(
      new Date("2026-08-28T21:00:00.000Z"),
    );
    expect(istanbulDayStart(new Date("2026-08-29T21:00:00.000Z"))).toEqual(
      new Date("2026-08-29T21:00:00.000Z"),
    );
  });
  it("keeps every placement unavailable behind the global kill-switch", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, globalEnabled: false })).toEqual({
      enabled: false,
      reason: "GLOBAL_DISABLED",
      audienceTreatment: "NONE",
    });
  });

  it("keeps premium accounts entirely ad-free", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, isPremium: true })).toEqual({
      enabled: false,
      reason: "PREMIUM_AD_FREE",
      audienceTreatment: "NONE",
    });
  });

  it("does not serve without a CMP in an EEA country", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, countryCode: "DE" })).toEqual({
      enabled: false,
      reason: "REGION_REQUIRES_CONSENT",
      audienceTreatment: "NONE",
    });
  });

  it("maps LGS context to child treatment without collecting an age", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, examType: ExamType.LGS })).toEqual({
      enabled: true,
      reason: null,
      audienceTreatment: "CHILD",
    });
  });

  it("maps YKS context to teen treatment", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, examType: ExamType.YKS })).toEqual({
      enabled: true,
      reason: null,
      audienceTreatment: "TEEN",
    });
  });

  it("uses child treatment when an adult-profile user reads LGS content", () => {
    expect(
      evaluateAdPolicy({
        ...enabledRewarded,
        format: "DISPLAY",
        examType: ExamType.KPSS,
        contentExamType: ExamType.LGS,
      }),
    ).toEqual({ enabled: true, reason: null, audienceTreatment: "CHILD" });
  });

  it("keeps child treatment when an LGS user reads adult content", () => {
    expect(
      evaluateAdPolicy({
        ...enabledRewarded,
        format: "DISPLAY",
        examType: ExamType.LGS,
        contentExamType: ExamType.KPSS,
      }),
    ).toEqual({ enabled: true, reason: null, audienceTreatment: "CHILD" });
  });

  it("keeps a rewarded placement out of a zero-percent rollout", () => {
    expect(evaluateAdPolicy({ ...enabledRewarded, rolloutPercent: 0 })).toEqual({
      enabled: false,
      reason: "ROLLOUT_EXCLUDED",
      audienceTreatment: "NONE",
    });
  });

  it("does not require a user rollout for contextual display", () => {
    expect(
      evaluateAdPolicy({
        ...enabledRewarded,
        format: "DISPLAY",
        userId: null,
        rolloutPercent: 0,
      }),
    ).toEqual({ enabled: true, reason: null, audienceTreatment: "NONE" });
  });

  it("rolloutBypass skips rollout 0 but not the rewarded flag, Premium or consent region", () => {
    const base = { ...enabledRewarded, rolloutPercent: 0, rolloutBypass: true };
    expect(evaluateAdPolicy(base).enabled).toBe(true);
    expect(evaluateAdPolicy({ ...base, rolloutBypass: false }).reason).toBe("ROLLOUT_EXCLUDED");
    expect(evaluateAdPolicy({ ...base, formatEnabled: false }).reason).toBe("FORMAT_DISABLED");
    expect(evaluateAdPolicy({ ...base, isPremium: true }).reason).toBe("PREMIUM_AD_FREE");
    expect(evaluateAdPolicy({ ...base, countryCode: "DE" }).reason).toBe("REGION_REQUIRES_CONSENT");
  });
});
