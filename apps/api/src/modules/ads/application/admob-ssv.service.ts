import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import { EconomyService } from "../../economy/application/economy.service";
import { parseAdmobSsv, parseAllowedRewardedUnits, verifyAdmobSignature } from "../domain/admob-ssv";
import { ADS_REWARD_REASON, ADS_REWARD_SOURCE } from "../domain/ads.constants";
import { AdmobSsvKeys } from "../infrastructure/admob-ssv-keys";
import { AdRewardSessionRepository } from "../infrastructure/ad-reward-session.repository";

export type AdmobSsvRefusal =
  | "MALFORMED"
  | "UNKNOWN_KEY"
  | "BAD_SIGNATURE"
  | "UNIT_NOT_ALLOWED"
  | "SESSION_NOT_FOUND"
  | "NOT_SSV"
  | "SESSION_NOT_OPEN"
  | "SESSION_EXPIRED"
  | "TRANSACTION_MISMATCH";

type SettleOutcome = "SETTLED" | "ALREADY_SETTLED" | AdmobSsvRefusal;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Turns Google's signed rewarded-ad callback into one settled Coin grant on the student's open session. */
@Injectable()
export class AdmobSsvService {
  private readonly logger = new Logger(AdmobSsvService.name);

  constructor(
    private readonly repo: AdRewardSessionRepository,
    private readonly keys: AdmobSsvKeys,
    private readonly economy: EconomyService,
    private readonly env: ConfigService<Env, true>,
  ) {}

  async settle(rawQuery: string): Promise<"SETTLED" | "ALREADY_SETTLED" | "IGNORED"> {
    const callback = parseAdmobSsv(rawQuery);
    if (!callback) return this.refuse("MALFORMED");
    const pem = await this.keys.publicKeyPem(callback.keyId);
    if (!pem) return this.refuse("UNKNOWN_KEY");
    if (!verifyAdmobSignature(callback.message, callback.signature, pem)) return this.refuse("BAD_SIGNATURE");
    // Google signed it, but no session of ours can match: AdMob's "Verify URL" probe, which needs a 200
    // before the URL can be saved. Nothing is granted, and a retry could not settle it either.
    if (!UUID.test(callback.customData) || !UUID.test(callback.userId)) {
      this.logger.log({ event: "ads.ssv.ignored_foreign" });
      return "IGNORED";
    }
    // Ads flags are not re-checked here (the student already watched); this allow-list is the hard stop.
    const allowed = parseAllowedRewardedUnits(this.env.get("ADMOB_REWARDED_AD_UNIT_IDS", { infer: true }));
    if (!allowed.includes(callback.adUnit)) return this.refuse("UNIT_NOT_ALLOWED");

    const { userId, customData: sessionId, transactionId } = callback;
    // The transaction returns its outcome and we throw after commit, so an expiry release survives.
    const outcome = await this.repo.withServiceTx(async (tx): Promise<SettleOutcome> => {
      await this.repo.acquireUserLock(userId, tx);
      const session = await this.repo.findOwned(sessionId, userId, tx);
      if (!session) return "SESSION_NOT_FOUND";
      if (session.proofType !== "SSV") return "NOT_SSV";
      if (session.status === "REWARDED") {
        return session.providerTransactionId === transactionId ? "ALREADY_SETTLED" : "TRANSACTION_MISMATCH";
      }
      if (session.status !== "CREATED") return "SESSION_NOT_OPEN";
      if (session.expiresAt <= new Date()) {
        await this.economy.releaseCoinGrantInServiceTx(userId, { source: ADS_REWARD_SOURCE, refId: sessionId }, tx);
        await this.repo.setStatus(sessionId, "CREATED", "EXPIRED", tx, "SESSION_EXPIRED");
        return "SESSION_EXPIRED";
      }
      // The amount is the reservation's, never the callback's reward_amount.
      try {
        await this.economy.settleCoinGrantInServiceTx(userId, {
          source: ADS_REWARD_SOURCE,
          refId: sessionId,
          reason: ADS_REWARD_REASON,
          ledgerRefType: ADS_REWARD_SOURCE,
          ledgerRefId: sessionId,
        }, tx);
      } catch (error) {
        // The reservation ran out between the check above and its own; it is already released in this tx.
        if (!(error instanceof DomainError) || error.httpStatus !== HttpStatus.GONE) throw error;
        await this.repo.setStatus(sessionId, "CREATED", "EXPIRED", tx, "SESSION_EXPIRED");
        return "SESSION_EXPIRED";
      }
      if (!(await this.repo.markRewarded(sessionId, transactionId, tx))) {
        throw new Error("Ad reward session changed during settlement");
      }
      return "SETTLED";
    });
    if (outcome === "SETTLED" || outcome === "ALREADY_SETTLED") return outcome;
    return this.refuse(outcome);
  }

  /** One reason in the log; the response says only that the callback was rejected. */
  private refuse(reason: AdmobSsvRefusal): never {
    // Logs keep only allow-listed fields, so the reason travels as the event name.
    this.logger.warn({ event: `ads.ssv.refused.${reason.toLowerCase()}` });
    throw new DomainError(ErrorCode.ADS_SSV_REJECTED, HttpStatus.BAD_REQUEST);
  }
}
