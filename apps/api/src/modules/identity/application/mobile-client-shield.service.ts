import { HttpStatus, Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { isStrictMobileRequest } from "../../../common/auth/mobile-request";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import { AuthRateLimitService, type AuthRateBucket } from "./auth-rate-limit.service";
import type { TurnstileService } from "./turnstile.service";

export const MOBILE_ATTESTATION_VERIFIER = Symbol("MOBILE_ATTESTATION_VERIFIER");

export interface MobileAttestationVerifier {
  verify(req: Request, action: string): Promise<boolean>;
}

/**
 * Protects Turnstile-exempt native mobile endpoints (`login`, `signup`, `forgot-password`,
 * `waitlist`, `phone/verifications`) with mobile-scoped IP rate limiting and an optional
 * App Attest / Play Integrity verifier seam.
 */
@Injectable()
export class MobileClientShieldService {
  private readonly logger = new Logger(MobileClientShieldService.name);

  constructor(
    private readonly rates: AuthRateLimitService,
    private readonly config: ConfigService<Env, true>,
    @Optional() @Inject(MOBILE_ATTESTATION_VERIFIER) private readonly verifier?: MobileAttestationVerifier,
  ) {}

  async verifyForTurnstileBypass(req: Request | undefined, bucket: AuthRateBucket): Promise<boolean> {
    if (!isStrictMobileRequest(req) || !req) return false;

    const clientIp = req.ip ?? req.socket?.remoteAddress ?? "unknown";
    const quota = await this.rates.consumeIp(bucket, clientIp, `mobile:${bucket}`);
    if (!quota.allowed) {
      throw new DomainError(ErrorCode.TOO_MANY_REQUESTS, HttpStatus.TOO_MANY_REQUESTS, {
        retryAfter: quota.retryAfter,
      });
    }

    const mode = this.config.get("MOBILE_ATTESTATION_MODE", { infer: true });
    if (mode === "enforced") {
      const token = req.headers["x-firebase-appcheck"];
      if (!token) this.logger.warn({ event: "app_check.refused.missing" });
      if (typeof token !== "string" || !token || token.length > 8192 || !this.verifier || !(await this.verifier.verify(req, bucket))) {
        throw new DomainError(ErrorCode.AUTH_TURNSTILE_FAILED, HttpStatus.BAD_REQUEST);
      }
      // After verification, so junk never fills the table.
      if (!(await this.rates.consumeProof(token)).allowed) {
        this.logger.warn({ event: "app_check.refused.replayed" });
        throw new DomainError(ErrorCode.AUTH_TURNSTILE_FAILED, HttpStatus.BAD_REQUEST);
      }
    }

    if (bucket === "signup" || bucket === "waitlist" || bucket === "forgot") {
      const intake = await this.rates.consumeMobileIntake(bucket);
      if (!intake.allowed) {
        throw new DomainError(ErrorCode.TOO_MANY_REQUESTS, HttpStatus.TOO_MANY_REQUESTS, {
          retryAfter: intake.retryAfter,
        });
      }
    }

    return true;
  }
}

/**
 * Shared challenge gate for Turnstile-protected services: uses mobile shield when `req` is a
 * strict mobile request, otherwise enforces browser Turnstile with its exact `(token, action)` args.
 */
export async function verifyHumanChallenge(
  turnstile: TurnstileService,
  mobileShield: MobileClientShieldService | undefined,
  token: string | undefined,
  expectedAction: string | undefined,
  bucket: AuthRateBucket,
  req?: Request,
): Promise<void> {
  const mobileBypass = (await mobileShield?.verifyForTurnstileBypass(req, bucket)) ?? false;
  if (mobileBypass) {
    await turnstile.assertValid(token, expectedAction, { mobileBypass: true });
    return;
  }
  if (expectedAction !== undefined) {
    await turnstile.assertValid(token, expectedAction);
  } else {
    await turnstile.assertValid(token);
  }
}
