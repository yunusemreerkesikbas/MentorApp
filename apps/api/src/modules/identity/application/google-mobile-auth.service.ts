import { randomBytes, randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { GoogleMobileStartResponse } from "@mentor/types";
import { emailSchema, type GoogleMobileStartInput } from "@mentor/validation";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import type { GoogleMobileOutcome } from "../domain/google-oauth";
import { GoogleMobileRepository } from "../infrastructure/google-mobile.repository";
import type { AuthResult } from "./auth.service";
import { GoogleAuthService } from "./google-auth.service";
import type { GoogleSignInState } from "./google-oauth-state";
import { hashToken } from "./token.service";

@Injectable()
export class GoogleMobileAuthService {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly google: GoogleAuthService,
    private readonly attempts: GoogleMobileRepository,
  ) {}

  async start(input: GoogleMobileStartInput): Promise<GoogleMobileStartResponse> {
    const id = randomUUID();
    const verifier = randomBytes(32).toString("base64url");
    const { state, cookieValue } = await this.google.createStartFor({
      ...input,
      returnTo: "/panel",
      kvkkAccepted: input.mode === "signup" && input.kvkkAccepted === true,
      termsAccepted: input.mode === "signup" && input.termsAccepted === true,
      ageEligibilityConfirmed: input.mode === "signup" && input.ageEligibilityConfirmed === true,
      mobileAttemptId: id,
    });
    const callback = this.config.getOrThrow("GOOGLE_OAUTH_REDIRECT_URI", { infer: true });
    const browserUrl = new URL("./mobile/browser", callback);
    browserUrl.searchParams.set("id", id);
    await this.attempts.create({
      id,
      verifierHash: hashToken(verifier),
      signedState: cookieValue,
      nonce: state.nonce,
      expiresAt: new Date(state.expiresAt),
    });
    return { browserUrl: browserUrl.toString(), id, verifier };
  }

  async open(id: string) {
    await this.google.assertEnabled();
    const attempt = await this.attempts.open(id);
    if (!attempt) throw invalidState();
    return this.google.createLinkStartFor(this.verifyMobileState(attempt, id));
  }

  async callback(state: GoogleSignInState, code?: string, error?: string): Promise<void> {
    const id = state.mobileAttemptId;
    if (!id || !await this.attempts.claimCallback(id, state.nonce)) throw invalidState();

    let outcome: GoogleMobileOutcome;
    try {
      await this.google.assertEnabled();
      if (error === "access_denied") {
        outcome = { cancelled: true };
      } else {
        if (!code || error) throw invalidState();
        const profile = await this.google.verifiedProfile(code);
        const email = emailSchema.safeParse(profile.email);
        if (!email.success || profile.sub.length > 255) throw invalidState();
        outcome = { profile: { ...profile, email: email.data } };
      }
    } catch (err) {
      if (!(err instanceof DomainError)) throw err;
      outcome = { code: err.code, httpStatus: err.httpStatus };
    }
    await this.attempts.complete(id, outcome);
  }

  async redeem(id: string, verifier: string): Promise<AuthResult | null> {
    await this.google.assertEnabled();
    const attempt = await this.attempts.redeem(id, hashToken(verifier));
    if (!attempt?.outcome) throw invalidState();
    const state = this.verifyMobileState(attempt, id);
    const outcome = attempt.outcome;
    if ("cancelled" in outcome) return null;
    if ("code" in outcome) throw new DomainError(outcome.code, outcome.httpStatus);
    return this.google.authenticate(outcome.profile, state);
  }

  purgeExpired(): Promise<void> {
    return this.attempts.purgeExpired();
  }

  private verifyMobileState(attempt: { signedState: string; nonce: string }, id: string): GoogleSignInState {
    const state = this.google.verifyState(attempt.signedState, attempt.nonce);
    if (state.mode === "link" || state.mobileAttemptId !== id) throw invalidState();
    return state;
  }
}

function invalidState(): DomainError {
  return new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID);
}
