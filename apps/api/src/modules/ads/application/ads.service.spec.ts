import { describe, expect, it, vi } from "vitest";
import { AdPlacementId, ExamType } from "@mentor/types";
import { AdsService } from "./ads.service";
import type {
  AdRewardSessionRow,
  NewAdRewardSession,
} from "../infrastructure/ad-reward-session.repository";

const CONFIG: Record<string, number | boolean | string> = {
  "economy.enabled": true,
  "ads.enabled": true,
  "ads.display.enabled": true,
  "ads.display.allowed_countries": "TR",
  "ads.rewarded.enabled": true,
  "ads.placement.knowledge_article_end.enabled": true,
  "ads.placement.dashboard_rewarded_coin.enabled": true,
  "ads.rewarded.web.reward_coin": 5,
  "ads.rewarded.web.daily_limit": 2,
  "ads.rewarded.web.cooldown_seconds": 0,
  "ads.rewarded.web.session_ttl_seconds": 300,
  "ads.rewarded.web.rollout_percent": 100,
  "ads.rewarded.tester_user_ids": "",
};

function setup(
  isPremium = false,
  options: {
    profileExamType?: ExamType;
    articleFamily?: ExamType;
    nodeEnv?: string;
    localTest?: boolean;
    appEnv?: string;
    appUrl?: string;
    adsDisabled?: boolean;
    articleUnit?: string;
    admobIds?: string;
    config?: Record<string, number | boolean | string>;
    studied?: boolean;
  } = {},
) {
  const sessions: AdRewardSessionRow[] = [];
  const rewardedCountSince = vi.fn(async () => sessions.filter((row) => row.status === "REWARDED").length);
  const repo = {
    withServiceTx: async (fn: (tx: object) => Promise<unknown>) => fn({}),
    acquireUserLock: vi.fn(),
    rewardedCountSince,
    latestRewarded: async () => sessions.find((row) => row.status === "REWARDED"),
    findActive: async (userId: string) => sessions.find((row) => row.userId === userId && row.status === "CREATED" && row.expiresAt > new Date()),
    findByIdempotencyKey: async (userId: string, key: string) =>
      sessions.find((row) => row.userId === userId && row.idempotencyKey === key),
    listExpiredCreated: async () => [],
    listExpiredCandidates: async (now: Date, limit: number) =>
      sessions
        .filter((row) => row.status === "CREATED" && row.expiresAt <= now)
        .slice(0, limit),
    lockExpiredForUser: async (userId: string, now: Date, limit: number) =>
      sessions
        .filter(
          (row) =>
            row.userId === userId && row.status === "CREATED" && row.expiresAt <= now,
        )
        .slice(0, limit),
    create: async (entry: NewAdRewardSession) => {
      const row: AdRewardSessionRow = { platform: "WEB", provider: "GOOGLE_AD_MANAGER", proofType: "CLIENT_EVENT", ...entry, status: "CREATED", rewardedAt: null, rejectionCode: null, providerTransactionId: null, createdAt: new Date(), updatedAt: new Date() };
      sessions.push(row);
      return row;
    },
    findOwned: async (id: string, userId: string) => sessions.find((row) => row.id === id && row.userId === userId),
    setStatus: async (id: string, _from: string, status: string) => {
      const row = sessions.find((item) => item.id === id);
      if (!row || row.status !== "CREATED") return false;
      row.status = status;
      if (status === "REWARDED") row.rewardedAt = new Date();
      return true;
    },
  };
  const economy = {
    reserveCoinGrantInServiceTx: vi.fn(),
    settleCoinGrantInServiceTx: vi.fn(),
    releaseCoinGrantInServiceTx: vi.fn(),
    getAdminBalance: async () => ({ coinConfirmed: 5, coinPending: 0, xp: 0 }),
  };
  const getToday = vi.fn(async () => ({
    date: "2026-12-03",
    weeklyActiveDates: options.studied ? ["2026-12-03"] : [],
  }));
  const service = new AdsService(
    repo as never,
    { get: async (key: string) => options.adsDisabled && key.endsWith("enabled") ? false : (options.config ?? {})[key] ?? CONFIG[key] } as never,
    {
      get: (key: string) => {
        if (key === "NODE_ENV") return options.nodeEnv ?? "development";
        if (key === "APP_ENV") return options.appEnv;
        if (key === "APP_URL") return options.appUrl ?? "http://localhost:3000";
        if (key === "ADMOB_REWARDED_AD_UNIT_IDS") return options.admobIds;
        if (key === "ADS_LOCAL_TEST_ENABLED") return options.localTest ? "true" : "false";
        return key.includes("KNOWLEDGE") ? options.articleUnit ?? "/network/article" : "/network/reward";
      },
    } as never,
    { getEntitlement: async () => ({ isPremium }) } as never,
    { getDiscoveryProfile: async () => ({ examType: options.profileExamType ?? ExamType.LGS }) } as never,
    economy as never,
    {
      getInfoArticleBySlug: async () => ({ family: options.articleFamily ?? ExamType.LGS }),
    } as never,
    {} as never, {} as never, {} as never,
    { getToday } as never,
  );
  return { service, sessions, economy, rewardedCountSince, getToday };
}

describe("AdsService", () => {
  it.each([{ nodeEnv: "production" }, { appEnv: "production" }])("blocks official sample inventory from the legacy blog environment in %j", async (environment) => {
    const { service } = setup(false, { ...environment, articleUnit: "/6355419/Travel/Europe/France/Paris" });
    expect(await service.getPublicPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, "lgs-guide", null, "TR"))
      .toMatchObject({ enabled: false, reason: "TEST_INVENTORY_NOT_ALLOWED", adUnitPath: null });
  });

  it("uses only official test inventory locally without enabling database flags", async () => {
    const view = await setup(false, { localTest: true, adsDisabled: true }).service.getPublicPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END, "lgs-guide", null, null,
    );
    expect(view).toMatchObject({ enabled: true, adUnitPath: "/6355419/Travel/Europe/France/Paris", limitedAds: true, audienceTreatment: "CHILD" });
  });

  it.each([
    { nodeEnv: "production" },
    { appEnv: "staging" },
    { appEnv: "production" },
    { appUrl: "https://puhukoc.com" },
    { localTest: false },
  ])("cannot override normal policy outside local development (%j)", async (guard) => {
    const view = await setup(false, { localTest: true, adsDisabled: true, ...guard }).service.getPublicPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END, "lgs-guide", null, null,
    );
    expect(view).toMatchObject({ enabled: false, reason: "GLOBAL_DISABLED", adUnitPath: "/network/article" });
  });

  it("keeps Premium ad-free even in local test mode", async () => {
    const view = await setup(true, { localTest: true }).service.getPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END, "user-1", ["STAFF"], "lgs-guide", null,
    );
    expect(view).toMatchObject({ enabled: false, reason: "PREMIUM_AD_FREE" });
  });

  it("still requires verified content and respects explicit country restrictions locally", async () => {
    const { service } = setup(false, { localTest: true });
    expect(await service.getPublicPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, null, null, null))
      .toMatchObject({ enabled: false, reason: "CONTEXT_UNVERIFIED", adUnitPath: null });
    expect(await service.getPublicPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, "lgs-guide", null, "DE"))
      .toMatchObject({ enabled: false, reason: "REGION_REQUIRES_CONSENT" });
    expect(await service.getPublicPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, "lgs-guide", null, "US"))
      .toMatchObject({ enabled: false, reason: "REGION_NOT_ENABLED" });
    const disabledRewards = setup(false, { localTest: true, adsDisabled: true }).service;
    expect(await disabledRewards.getRewardOffer(AdPlacementId.DASHBOARD_REWARDED_COIN, "user-1", [], null))
      .toMatchObject({ enabled: false, reason: "GLOBAL_DISABLED", adUnitPath: "/network/reward" });
  });

  it("returns an ineligible placement for Premium without weakening child treatment rules", async () => {
    const view = await setup(true).service.getPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END,
      "user-1",
      [],
      "lgs-guide",
      "TR",
    );
    expect(view).toMatchObject({ enabled: false, reason: "PREMIUM_AD_FREE" });
  });

  it("derives anonymous contextual treatment from published content, not the legacy query", async () => {
    const view = await setup(false, { articleFamily: ExamType.LGS }).service.getPublicPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END,
      "lgs-guide",
      ExamType.KPSS,
      "TR",
    );

    expect(view).toMatchObject({ enabled: true, audienceTreatment: "CHILD" });
  });

  it("does not expose an ad unit without verified contextual content", async () => {
    const view = await setup().service.getPublicPlacement(
      AdPlacementId.KNOWLEDGE_ARTICLE_END,
      null,
      ExamType.KPSS,
      "TR",
    );

    expect(view).toMatchObject({
      enabled: false,
      reason: "CONTEXT_UNVERIFIED",
      adUnitPath: null,
    });
  });

  it.each([{ nodeEnv: "production" }, { appEnv: "production" }])(
    "fails closed for rewarded web ads in production without server verification (%j)",
    async (environment) => {
      const { service, sessions } = setup(false, environment);

      const offer = await service.getRewardOffer(
        AdPlacementId.DASHBOARD_REWARDED_COIN,
        "user-1",
        [],
        "TR",
      );

      expect(offer).toMatchObject({
        enabled: false,
        eligible: false,
        reason: "SERVER_VERIFICATION_UNAVAILABLE",
      });

      sessions.push({
        id: "pre-existing-session",
        userId: "user-1",
        placementId: AdPlacementId.DASHBOARD_REWARDED_COIN,
        status: "CREATED",
        rewardCoin: 5,
        expiresAt: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      } as AdRewardSessionRow);

      await expect(
        service.completeRewardSession("pre-existing-session", "user-1"),
      ).rejects.toMatchObject({
        code: "ADS_NOT_ELIGIBLE",
        details: { reason: "SERVER_VERIFICATION_UNAVAILABLE" },
      });
    },
  );

  it("creates one reserved session and completes duplicate callbacks idempotently", async () => {
    const { service, economy } = setup();
    const session = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
    );
    const first = await service.completeRewardSession(session.id, "user-1");
    const second = await service.completeRewardSession(session.id, "user-1");

    expect(first.balance).toBe(5);
    expect(second.status).toBe("REWARDED");
    expect(economy.reserveCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
    expect(economy.settleCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
  });

  it("keeps the second daily reward offer eligible immediately after the first completion", async () => {
    const { service } = setup();
    const first = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
    );
    await service.completeRewardSession(first.id, "user-1");

    const offer = await service.getRewardOffer(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      "user-1",
      [],
      "TR",
    );

    expect(offer).toMatchObject({
      eligible: true,
      reason: "ELIGIBLE",
      dailyRemaining: 1,
      cooldownEndsAt: null,
    });
  });

  it("returns the same session when creation is retried with one idempotency key", async () => {
    const { service, economy, sessions } = setup();
    const key = "11111111-1111-4111-8111-111111111111";

    const first = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
      key,
    );
    const replay = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
      key,
    );

    expect(replay.id).toBe(first.id);
    expect(sessions).toHaveLength(1);
    expect(economy.reserveCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
  });

  it("replays creation when a concurrent request commits while the offer is being checked", async () => {
    const { service, economy, sessions } = setup();
    const key = "11111111-1111-4111-8111-111111111111";
    const user = { id: "user-1", roles: [], orgId: null };
    const getOffer = service.getRewardOffer.bind(service);
    vi.spyOn(service, "getRewardOffer").mockImplementationOnce(async (...args) => {
      await service.createRewardSession(AdPlacementId.DASHBOARD_REWARDED_COIN, user, "TR", key);
      return getOffer(...args);
    });

    const replay = await service.createRewardSession(AdPlacementId.DASHBOARD_REWARDED_COIN, user, "TR", key);
    expect(replay.id).toBe(sessions[0]!.id);
    expect(sessions).toHaveLength(1);
    expect(economy.reserveCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
  });

  it("releases the reservation when the user closes before a reward", async () => {
    const { service, economy } = setup();
    const session = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
    );
    await service.closeRewardSession(session.id, "user-1");
    await service.closeRewardSession(session.id, "user-1");
    expect(economy.releaseCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
  });

  it("does not let another user read or complete a reward session", async () => {
    const { service, economy } = setup();
    const session = await service.createRewardSession(
      AdPlacementId.DASHBOARD_REWARDED_COIN,
      { id: "user-1", roles: [], orgId: null },
      "TR",
    );

    await expect(service.completeRewardSession(session.id, "user-2")).rejects.toMatchObject({
      code: "ADS_SESSION_NOT_FOUND",
    });
    expect(economy.settleCoinGrantInServiceTx).not.toHaveBeenCalled();
  });

  it("counts rewarded sessions from the start of the Istanbul calendar day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-29T20:59:59.000Z"));
    try {
      const { service, rewardedCountSince } = setup();
      await service.getRewardOffer(
        AdPlacementId.DASHBOARD_REWARDED_COIN,
        "user-1",
        [],
        "TR",
      );

      expect(rewardedCountSince).toHaveBeenCalledWith(
        "user-1",
        AdPlacementId.DASHBOARD_REWARDED_COIN,
        new Date("2026-08-28T21:00:00.000Z"),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires a bounded batch and releases each Coin reservation", async () => {
    const { service, sessions, economy } = setup();
    sessions.push({
      id: "expired-session",
      userId: "user-1",
      placementId: AdPlacementId.DASHBOARD_REWARDED_COIN,
      status: "CREATED",
      rewardCoin: 5,
      expiresAt: new Date("2026-08-01T00:00:00.000Z"),
      createdAt: new Date("2026-08-01T00:00:00.000Z"),
      updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    });

    const result = await service.expireDueSessions(200);

    expect(result).toEqual({ expired: 1 });
    expect(sessions[0]?.status).toBe("EXPIRED");
    expect(economy.releaseCoinGrantInServiceTx).toHaveBeenCalledTimes(1);
  });

  describe("mobile, study gate, testers, coach", () => {
    const OFFER = AdPlacementId.DASHBOARD_REWARDED_COIN;
    const user = { id: "user-1", roles: [], orgId: null };

    it("mobile display needs no GAM unit and reports ADMOB with a null unit path", async () => {
      const { service } = setup(false, { nodeEnv: "production", articleUnit: "" });
      expect(await service.getPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, "user-1", [], "lgs-guide", "TR", undefined, undefined, undefined, undefined, "MOBILE"))
        .toMatchObject({ enabled: true, reason: "ELIGIBLE", provider: "ADMOB", adUnitPath: null });
    });

    it("mobile rewarded in production is SSV with AdMob ids and PROVIDER_NOT_CONFIGURED without them", async () => {
      const withIds = await setup(false, { nodeEnv: "production", admobIds: "ca-app-pub-1/2,ca-app-pub-1/3" })
        .service.getRewardOffer(OFFER, "user-1", [], "TR", "MOBILE");
      expect(withIds).toMatchObject({ eligible: true, provider: "ADMOB", adUnitPath: null, verification: "SSV" });
      const without = await setup(false, { nodeEnv: "production" }).service.getRewardOffer(OFFER, "user-1", [], "TR", "MOBILE");
      expect(without).toMatchObject({ eligible: false, reason: "PROVIDER_NOT_CONFIGURED", verification: "CLIENT_EVENT" });
    });

    it("mobile rewarded outside production without ids is CLIENT_EVENT and eligible", async () => {
      expect(await setup().service.getRewardOffer(OFFER, "user-1", [], "TR", "MOBILE"))
        .toMatchObject({ eligible: true, provider: "ADMOB", verification: "CLIENT_EVENT" });
    });

    it("web rewarded in production stays SERVER_VERIFICATION_UNAVAILABLE", async () => {
      expect(await setup(false, { nodeEnv: "production", admobIds: "ca-app-pub-1/2" }).service.getRewardOffer(OFFER, "user-1", [], "TR"))
        .toMatchObject({ eligible: false, reason: "SERVER_VERIFICATION_UNAVAILABLE", verification: "CLIENT_EVENT" });
    });

    it("offer is STUDY_REQUIRED until today is an active day, ELIGIBLE after; flag off skips the signal call", async () => {
      const config = { "ads.rewarded.require_active_day": true };
      const notYet = setup(false, { config });
      expect(await notYet.service.getRewardOffer(OFFER, "user-1", [], "TR")).toMatchObject({ eligible: false, reason: "STUDY_REQUIRED" });
      const studied = setup(false, { config, studied: true });
      expect(await studied.service.getRewardOffer(OFFER, "user-1", [], "TR")).toMatchObject({ eligible: true, reason: "ELIGIBLE" });
      const off = setup(false, { config: { "ads.rewarded.require_active_day": false } });
      expect(await off.service.getRewardOffer(OFFER, "user-1", [], "TR")).toMatchObject({ eligible: true });
      expect(off.getToday).not.toHaveBeenCalled();
    });

    it("daily limit wins over the study gate", async () => {
      const { service, sessions, getToday } = setup(false, { config: { "ads.rewarded.require_active_day": true, "ads.rewarded.web.daily_limit": 1 } });
      sessions.push({ id: "r", userId: "user-1", placementId: OFFER, status: "REWARDED", rewardCoin: 5, expiresAt: new Date(), createdAt: new Date(), updatedAt: new Date(), rewardedAt: new Date() } as AdRewardSessionRow);
      expect(await service.getRewardOffer(OFFER, "user-1", [], "TR")).toMatchObject({ reason: "DAILY_LIMIT_REACHED" });
      expect(getToday).not.toHaveBeenCalled();
    });

    it("coach role gets PREMIUM_AD_FREE for display and rewarded", async () => {
      const { service } = setup();
      expect(await service.getPlacement(AdPlacementId.KNOWLEDGE_ARTICLE_END, "user-1", ["COACH"], "lgs-guide", "TR"))
        .toMatchObject({ enabled: false, reason: "PREMIUM_AD_FREE" });
      expect(await service.getRewardOffer(OFFER, "user-1", ["COACH"], "TR"))
        .toMatchObject({ eligible: false, reason: "PREMIUM_AD_FREE" });
    });

    it("tester skips rollout 0; a non-tester stays ROLLOUT_EXCLUDED", async () => {
      const config = { "ads.rewarded.web.rollout_percent": 0, "ads.rewarded.tester_user_ids": "user-9,user-1" };
      const { service } = setup(false, { config });
      expect(await service.getRewardOffer(OFFER, "user-1", [], "TR")).toMatchObject({ eligible: true });
      expect(await service.getRewardOffer(OFFER, "user-2", [], "TR")).toMatchObject({ reason: "ROLLOUT_EXCLUDED" });
    });

    it("session create stores IOS, ADMOB and SSV from the offer", async () => {
      const { service, sessions } = setup(false, { nodeEnv: "production", admobIds: "ca-app-pub-1/2" });
      await service.createRewardSession(OFFER, user, "TR", undefined, "IOS");
      expect(sessions[0]).toMatchObject({ platform: "IOS", provider: "ADMOB", proofType: "SSV" });
    });

    it("complete refuses an SSV session without settling", async () => {
      const { service, economy } = setup(false, { admobIds: "ca-app-pub-1/2" });
      const session = await service.createRewardSession(OFFER, user, "TR", undefined, "ANDROID");
      await expect(service.completeRewardSession(session.id, "user-1")).rejects.toMatchObject({ code: "ADS_NOT_ELIGIBLE" });
      expect(economy.settleCoinGrantInServiceTx).not.toHaveBeenCalled();
    });
  });
});
