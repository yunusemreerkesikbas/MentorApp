import { randomUUID } from "node:crypto";
import type { AdBlogListContext } from "@mentor/validation";
import { HttpStatus, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AdPlacementId,
  ExamType,
  UserRole,
  type AdClientPlatform,
  type AdEligibilityReason,
  type AdPlacementView,
  type AdQuestionContext,
  type AdAnnouncementContext,
  type AdRewardCompletionView,
  type AdRewardOfferView,
  type AdRewardSessionStatusView,
  type AdRewardSessionView,
} from "@mentor/types";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import { isLocalDisplayTestAllowed } from "../../../config/local-display-test";
import { ContentService } from "../../content/application/content.service";
import { DailyQuestSignalService } from "../../coaching/application/daily-quest-signal.service";
import { EconomyService } from "../../economy/application/economy.service";
import { UsersService } from "../../identity/application/users.service";
import { EntitlementService } from "../../payments/application/entitlement.service";
import { evaluateAdPolicy, istanbulDayStart, type AdClient } from "../domain/ad-policy";
import { AD_PLACEMENTS, ADS_REWARD_REASON, ADS_REWARD_SOURCE, GOOGLE_DISPLAY_TEST_AD_UNIT, PUBLIC_DISPLAY_PLACEMENTS } from "../domain/ads.constants";
import { isGoogleTestAdUnit, resolveAdUnit } from "../domain/ad-unit";
import { parseAllowedRewardedUnits } from "../domain/admob-ssv";
import { AdRewardSessionRepository, type AdRewardSessionRow } from "../infrastructure/ad-reward-session.repository";
import { resolveBlogAdContext } from "./blog-ad-context";
import { AdsQuestionReviewService } from "./ads-question-review.service";
import { ForumHubPageService } from "../../forum/application/forum-hub-page.service";
import { AdsAnnouncementReviewService } from "./ads-announcement-review.service";

@Injectable()
export class AdsService {
  constructor(
    private readonly repo: AdRewardSessionRepository,
    private readonly config: ConfigRegistryService,
    private readonly env: ConfigService<Env, true>,
    private readonly entitlements: EntitlementService,
    private readonly users: UsersService,
    private readonly economy: EconomyService,
    private readonly content: ContentService,
    private readonly questionReviews: AdsQuestionReviewService,
    private readonly hubPages: ForumHubPageService,
    private readonly announcementReviews: AdsAnnouncementReviewService,
    private readonly signals: DailyQuestSignalService,
  ) {}

  private admobRewardedIds(): string[] {
    return parseAllowedRewardedUnits(this.env.get("ADMOB_REWARDED_AD_UNIT_IDS", { infer: true }));
  }

  private isProductionEnv(): boolean {
    return (
      this.env.get("NODE_ENV", { infer: true }) === "production" ||
      this.env.get("APP_ENV", { infer: true }) === "production"
    );
  }

  private async adUnitPath(placementId: AdPlacementId): Promise<string | null> {
    const { unitConfigKey, envKey } = AD_PLACEMENTS[placementId];
    const configured = unitConfigKey ? await this.config.get(unitConfigKey) : "";
    // Only the existing blog/reward inventory has an explicit legacy environment fallback.
    const value = envKey ? this.env.get(envKey, { infer: true }) : null;
    return resolveAdUnit(configured, value).path;
  }

  private async placement(
    placementId: AdPlacementId,
    context: {
      userId: string | null;
      roles?: string[];
      examType: ExamType | null;
      contentExamType?: ExamType | null;
      contextVerified?: boolean;
      countryCode: string | null;
      client?: AdClient;
    },
  ): Promise<AdPlacementView> {
    const mobile = context.client === "MOBILE";
    const placement = AD_PLACEMENTS[placementId];
    const localTest = placement.format === "DISPLAY" && isLocalDisplayTestAllowed({
      NODE_ENV: this.env.get("NODE_ENV", { infer: true }),
      APP_ENV: this.env.get("APP_ENV", { infer: true }),
      APP_URL: this.env.get("APP_URL", { infer: true }),
      ADS_LOCAL_TEST_ENABLED: this.env.get("ADS_LOCAL_TEST_ENABLED", { infer: true }),
    });
    const [globalEnabled, formatEnabled, placementEnabled, rolloutPercent, allowedCountries, testerIds, entitlement] = await Promise.all([
      this.config.get("ads.enabled"),
      this.config.get(placement.format === "DISPLAY" ? "ads.display.enabled" : "ads.rewarded.enabled"),
      this.config.get(placement.configKey),
      this.config.get("ads.rewarded.web.rollout_percent"),
      this.config.get("ads.display.allowed_countries"),
      this.config.get("ads.rewarded.tester_user_ids"),
      context.userId
        ? this.entitlements.getEntitlement(context.userId, context.roles)
        : Promise.resolve({ isPremium: false }),
    ]);
    const decision = evaluateAdPolicy({
      globalEnabled: localTest || globalEnabled,
      formatEnabled: localTest || formatEnabled,
      placementEnabled: localTest || placementEnabled,
      format: placement.format,
      // Local requests have no trusted edge country. Only test inventory may assume TR.
      countryCode: localTest && context.countryCode === null ? "TR" : context.countryCode,
      examType: context.examType,
      contentExamType: context.contentExamType,
      // Coaches are ad-free; the reason stays PREMIUM_AD_FREE.
      isPremium: entitlement.isPremium || Boolean(context.roles?.includes(UserRole.COACH)),
      userId: context.userId,
      rolloutPercent,
      rolloutBypass: context.userId !== null && (testerIds ?? "").split(",").includes(context.userId),
      displayAllowedCountries: allowedCountries.split(",").filter(Boolean),
    });
    const isProd = this.isProductionEnv();
    // Mobile ads are served by AdMob from app-side ids: no Ad Manager unit, no sample-unit block.
    const mobileRewardedReady =
      this.admobRewardedIds().length > 0 || !isProd;
    const adUnitPath = mobile
      ? null
      : localTest ? GOOGLE_DISPLAY_TEST_AD_UNIT : await this.adUnitPath(placementId);
    const configured = mobile
      ? placement.format === "DISPLAY" || mobileRewardedReady
      : Boolean(adUnitPath);
    const sampleBlocked =
      !mobile && placement.format === "DISPLAY" && isGoogleTestAdUnit(adUnitPath) && isProd;
    const contextUnverified = placement.format === "DISPLAY" && context.contextVerified === false;
    // Google Ad Manager does not provide server-side verification for Rewarded Web. A browser
    // event is forgeable, so production must stay closed until the provider/format can prove it.
    const serverVerificationUnavailable = !mobile && placement.format === "REWARDED" && isProd;
    const reason: AdEligibilityReason = contextUnverified
      ? "CONTEXT_UNVERIFIED"
      : !decision.enabled
      ? decision.reason!
      : !configured
        ? "PROVIDER_NOT_CONFIGURED"
        : sampleBlocked
          ? "TEST_INVENTORY_NOT_ALLOWED"
        : serverVerificationUnavailable
          ? "SERVER_VERIFICATION_UNAVAILABLE"
          : "ELIGIBLE";
    return {
      id: placement.id,
      format: placement.format,
      enabled:
        !contextUnverified &&
        !serverVerificationUnavailable &&
        !sampleBlocked &&
        decision.enabled &&
        configured,
      reason,
      provider: mobile ? "ADMOB" : "GOOGLE_AD_MANAGER",
      adUnitPath: contextUnverified || sampleBlocked ? null : adUnitPath,
      audienceTreatment: decision.audienceTreatment,
      limitedAds: true,
      sizes: placement.sizes,
    };
  }

  async getPublicPlacement(
    placementId: AdPlacementId,
    contentSlug: string | null,
    _legacyExamType: ExamType | null,
    countryCode: string | null,
    blogList?: AdBlogListContext,
    question?: AdQuestionContext,
  ) {
    if (!PUBLIC_DISPLAY_PLACEMENTS.has(placementId)) {
      throw new DomainError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    const contentContext = await this.resolveContentContext(placementId, contentSlug, blogList, question);
    return this.placement(placementId, {
      userId: null,
      examType: null,
      contentExamType: contentContext.examType,
      contextVerified: contentContext.verified,
      countryCode,
    });
  }

  async getPlacement(
    placementId: AdPlacementId,
    userId: string,
    roles: string[],
    contentSlug: string | null,
    countryCode: string | null,
    blogList?: AdBlogListContext,
    question?: AdQuestionContext,
    hubRevision?: string,
    announcement?: AdAnnouncementContext,
    client: AdClient = "WEB",
  ) {
    const [profile, contentContext] = await Promise.all([
      this.users.getDiscoveryProfile(userId),
      placementId === AdPlacementId.COMMUNITY_ANNOUNCEMENT_END
        ? this.announcementReviews.resolve({ id: userId, roles }, announcement)
        : placementId === AdPlacementId.COMMUNITY_OVERVIEW
        ? this.hubPages.resolve({ id: userId, roles }, hubRevision)
        : placementId === AdPlacementId.COMMUNITY_QUESTION_END
        ? this.questionReviews.resolveCommunity({ id: userId, roles }, question)
        : this.resolveContentContext(placementId, contentSlug, blogList, question),
    ]);
    return this.placement(placementId, {
      userId,
      roles,
      examType: profile.examType as ExamType | null,
      contentExamType: contentContext.examType,
      contextVerified: (placementId === AdPlacementId.NOTEBOOKS_OVERVIEW || placementId === AdPlacementId.VISION_OVERVIEW)
        ? Object.values(ExamType).includes(profile.examType as ExamType)
        : contentContext.verified && (placementId !== AdPlacementId.COMMUNITY_OVERVIEW || Object.values(ExamType).includes(profile.examType as ExamType)),
      countryCode,
      client,
    });
  }

  private async resolveContentContext(
    placementId: AdPlacementId,
    contentSlug: string | null,
    blogList?: AdBlogListContext,
    question?: AdQuestionContext,
  ): Promise<{ verified: boolean; examType: ExamType | null }> {
    if (placementId === AdPlacementId.FORUM_QUESTION_END) return this.questionReviews.resolve(question);
    if (placementId === AdPlacementId.KNOWLEDGE_INDEX) return resolveBlogAdContext(this.content, blogList);
    if (placementId !== AdPlacementId.KNOWLEDGE_ARTICLE_END) {
      return { verified: true, examType: null };
    }
    if (!contentSlug) return { verified: false, examType: null };
    try {
      const article = await this.content.getInfoArticleBySlug(contentSlug);
      return { verified: true, examType: article.family as ExamType };
    } catch (error) {
      if (
        error instanceof DomainError &&
        (error.code === ErrorCode.CONTENT_ARTICLE_NOT_FOUND ||
          error.code === ErrorCode.VALIDATION_ERROR)
      ) {
        return { verified: false, examType: null };
      }
      throw error;
    }
  }

  async getRewardOffer(
    placementId: AdPlacementId,
    userId: string,
    roles: string[],
    countryCode: string | null,
    client: AdClient = "WEB",
  ): Promise<AdRewardOfferView> {
    if (placementId !== AdPlacementId.DASHBOARD_REWARDED_COIN) {
      throw new DomainError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    const base = await this.getPlacement(
      placementId, userId, roles, null, countryCode, undefined, undefined, undefined, undefined, client,
    );
    await this.expireAbandonedSessions(userId);
    const [rewardCoin, dailyLimit, cooldownSeconds] = await Promise.all([
      this.config.get("ads.rewarded.web.reward_coin"),
      this.config.get("ads.rewarded.web.daily_limit"),
      this.config.get("ads.rewarded.web.cooldown_seconds"),
    ]);
    const now = new Date();
    const [rewardedToday, latest, active] = await Promise.all([
      this.repo.rewardedCountSince(userId, placementId, istanbulDayStart(now)),
      this.repo.latestRewarded(userId, placementId),
      this.repo.findActive(userId, placementId, now),
    ]);
    const cooldownEndsAt = cooldownSeconds > 0 && latest?.rewardedAt
      ? new Date(latest.rewardedAt.getTime() + cooldownSeconds * 1000)
      : null;
    let reason = base.reason;
    if (base.enabled && rewardedToday >= dailyLimit) reason = "DAILY_LIMIT_REACHED";
    else if (base.enabled && cooldownEndsAt && cooldownEndsAt > now) reason = "COOLDOWN_ACTIVE";
    else if (base.enabled && active) reason = "ACTIVE_SESSION_EXISTS";
    else if (base.enabled && (await this.config.get("ads.rewarded.require_active_day"))) {
      // Opens its own DB connection: only here, never inside the session transaction.
      const today = await this.signals.getToday(userId);
      if (!today.weeklyActiveDates.includes(today.date)) reason = "STUDY_REQUIRED";
    }
    const eligible = base.enabled && reason === "ELIGIBLE";
    return {
      ...base,
      enabled: eligible,
      reason,
      eligible,
      rewardCoin,
      dailyRemaining: Math.max(0, dailyLimit - rewardedToday),
      cooldownEndsAt: cooldownEndsAt?.toISOString() ?? null,
      verification: client === "MOBILE" && this.admobRewardedIds().length > 0 ? "SSV" : "CLIENT_EVENT",
    };
  }

  private async expireAbandonedSessions(userId: string): Promise<void> {
    const now = new Date();
    await this.repo.withServiceTx(async (tx) => {
      await this.repo.acquireUserLock(userId, tx);
      const expired = await this.repo.listExpiredCreated(userId, now, tx);
      for (const session of expired) {
        await this.economy.releaseCoinGrantInServiceTx(
          userId,
          { source: ADS_REWARD_SOURCE, refId: session.id },
          tx,
        );
        await this.repo.setStatus(session.id, "CREATED", "EXPIRED", tx, "SESSION_EXPIRED");
      }
    });
  }

  async createRewardSession(
    placementId: AdPlacementId,
    user: { id: string; roles: string[]; orgId: string | null },
    countryCode: string | null,
    idempotencyKey?: string,
    platform?: AdClientPlatform,
  ): Promise<AdRewardSessionView> {
    const requestKey = idempotencyKey ?? randomUUID();
    const existing = await this.repo.findByIdempotencyKey(user.id, requestKey);
    if (existing) return this.toSession(existing);
    const offer = await this.getRewardOffer(
      placementId, user.id, user.roles, countryCode, platform ? "MOBILE" : "WEB",
    );
    if (!offer.eligible) {
      // A concurrent creation can commit between the first lookup and the offer check.
      const replay = await this.repo.findByIdempotencyKey(user.id, requestKey);
      if (replay) return this.toSession(replay);
      throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.UNPROCESSABLE_ENTITY, { reason: offer.reason });
    }
    const ttlSeconds = await this.config.get("ads.rewarded.web.session_ttl_seconds");
    const [dailyLimit, cooldownSeconds] = await Promise.all([
      this.config.get("ads.rewarded.web.daily_limit"),
      this.config.get("ads.rewarded.web.cooldown_seconds"),
    ]);
    const now = new Date();
    const id = randomUUID();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
    const row = await this.repo.withServiceTx(async (tx) => {
      await this.repo.acquireUserLock(user.id, tx);
      const replay = await this.repo.findByIdempotencyKey(user.id, requestKey, tx);
      if (replay) return replay;
      // A node-postgres transaction owns one client; queries on that client must stay sequential.
      const rewardedToday = await this.repo.rewardedCountSince(
        user.id,
        placementId,
        istanbulDayStart(now),
        tx,
      );
      const latest = await this.repo.latestRewarded(user.id, placementId, tx);
      if (rewardedToday >= dailyLimit) {
        throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.CONFLICT, { reason: "DAILY_LIMIT_REACHED" });
      }
      if (latest?.rewardedAt && latest.rewardedAt.getTime() + cooldownSeconds * 1000 > now.getTime()) {
        throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.CONFLICT, { reason: "COOLDOWN_ACTIVE" });
      }
      if (await this.repo.findActive(user.id, placementId, now, tx)) {
        throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.CONFLICT, { reason: "ACTIVE_SESSION_EXISTS" });
      }
      await this.economy.reserveCoinGrantInServiceTx(
        user.id,
        offer.rewardCoin,
        { source: ADS_REWARD_SOURCE, refId: id, expiresAt, orgId: user.orgId },
        tx,
      );
      return this.repo.create({
        id,
        orgId: user.orgId,
        userId: user.id,
        placementId,
        rewardCoin: offer.rewardCoin,
        platform: platform ?? "WEB",
        provider: platform ? "ADMOB" : "GOOGLE_AD_MANAGER",
        proofType: offer.verification,
        idempotencyKey: requestKey,
        expiresAt,
      }, tx);
    });
    return this.toSession(row);
  }

  async completeRewardSession(id: string, userId: string): Promise<AdRewardCompletionView> {
    if (!(await this.config.get("ads.enabled")) || !(await this.config.get("ads.rewarded.enabled"))
      || !(await this.config.get("ads.placement.dashboard_rewarded_coin.enabled"))
      || !(await this.config.get("economy.enabled"))) {
      throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    if (this.isProductionEnv()) {
      throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.UNPROCESSABLE_ENTITY, {
        reason: "SERVER_VERIFICATION_UNAVAILABLE",
      });
    }
    const row = await this.repo.withServiceTx(async (tx) => {
      await this.repo.acquireUserLock(userId, tx);
      const session = await this.repo.findOwned(id, userId, tx);
      if (!session) throw new DomainError(ErrorCode.ADS_SESSION_NOT_FOUND, HttpStatus.NOT_FOUND);
      // AdMob sessions are settled only by Google's signed server callback.
      if (session.proofType === "SSV") {
        throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.CONFLICT);
      }
      if (session.status === "REWARDED") return session;
      if (session.status !== "CREATED") {
        throw new DomainError(ErrorCode.ADS_NOT_ELIGIBLE, HttpStatus.CONFLICT);
      }
      if (session.expiresAt <= new Date()) {
        await this.economy.releaseCoinGrantInServiceTx(userId, { source: ADS_REWARD_SOURCE, refId: id }, tx);
        await this.repo.setStatus(id, "CREATED", "EXPIRED", tx, "SESSION_EXPIRED");
        throw new DomainError(ErrorCode.ADS_SESSION_EXPIRED, HttpStatus.GONE);
      }
      await this.economy.settleCoinGrantInServiceTx(userId, {
        source: ADS_REWARD_SOURCE,
        refId: id,
        reason: ADS_REWARD_REASON,
        ledgerRefType: ADS_REWARD_SOURCE,
        ledgerRefId: id,
      }, tx);
      await this.repo.setStatus(id, "CREATED", "REWARDED", tx);
      return { ...session, status: "REWARDED" as const, rewardedAt: new Date() };
    });
    const balance = await this.economy.getAdminBalance(userId);
    return { ...this.toSession(row), balance: balance.coinConfirmed };
  }

  async getRewardSession(id: string, userId: string): Promise<AdRewardSessionStatusView> {
    const session = await this.repo.findOwned(id, userId);
    if (!session) throw new DomainError(ErrorCode.ADS_SESSION_NOT_FOUND, HttpStatus.NOT_FOUND);
    const balance = session.status === "REWARDED" ? (await this.economy.getAdminBalance(userId)).coinConfirmed : null;
    return { ...this.toSession(session), balance };
  }

  async closeRewardSession(id: string, userId: string): Promise<AdRewardSessionView> {
    const row = await this.repo.withServiceTx(async (tx) => {
      await this.repo.acquireUserLock(userId, tx);
      const session = await this.repo.findOwned(id, userId, tx);
      if (!session) throw new DomainError(ErrorCode.ADS_SESSION_NOT_FOUND, HttpStatus.NOT_FOUND);
      if (session.status !== "CREATED") return session;
      await this.economy.releaseCoinGrantInServiceTx(userId, { source: ADS_REWARD_SOURCE, refId: id }, tx);
      await this.repo.setStatus(id, "CREATED", "CLOSED", tx);
      return { ...session, status: "CLOSED" as const };
    });
    return this.toSession(row);
  }

  async expireDueSessions(limit = 200): Promise<{ expired: number }> {
    const boundedLimit = Math.min(200, Math.max(1, Math.trunc(limit)));
    const now = new Date();
    const candidates = await this.repo.listExpiredCandidates(now, boundedLimit);
    const userIds = [...new Set(candidates.map((candidate) => candidate.userId))];
    let expired = 0;

    for (const userId of userIds) {
      if (expired >= boundedLimit) break;
      expired += await this.repo.withServiceTx(async (tx) => {
        await this.repo.acquireUserLock(userId, tx);
        const sessions = await this.repo.lockExpiredForUser(
          userId,
          now,
          boundedLimit - expired,
          tx,
        );
        let count = 0;
        for (const session of sessions) {
          await this.economy.releaseCoinGrantInServiceTx(
            userId,
            { source: ADS_REWARD_SOURCE, refId: session.id },
            tx,
          );
          if (
            await this.repo.setStatus(
              session.id,
              "CREATED",
              "EXPIRED",
              tx,
              "SESSION_EXPIRED",
            )
          ) {
            count += 1;
          }
        }
        return count;
      });
    }
    return { expired };
  }

  private toSession(row: AdRewardSessionRow): AdRewardSessionView {
    return { id: row.id, status: row.status as AdRewardSessionView["status"], rewardCoin: row.rewardCoin, expiresAt: row.expiresAt.toISOString() };
  }
}
