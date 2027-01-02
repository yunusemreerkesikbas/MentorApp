import { randomBytes } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { OAuth2Client } from "google-auth-library";
import { UserRole } from "@mentor/types";
import { googleOAuthReturnToSchema } from "@mentor/validation";
import type { AuthResult } from "./auth.service";
import { toAuthUser } from "./auth.service";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { FeatureFlag } from "../../../common/config/config.catalog";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { isUniqueViolation } from "../../../common/errors/postgres-error";
import type { Env } from "../../../config/env.validation";
import { STORAGE_PORT, type StoragePort } from "../../../shared/ports/storage.port";
import {
  AuthProvider,
  CURRENT_TERMS_VERSION,
  GOOGLE_OAUTH_STATE_TTL_MS,
  UserStatus,
} from "../domain/identity.constants";
import type { GoogleOAuthProfile } from "../domain/google-oauth";
import { AuthAccountRepository } from "../infrastructure/auth-account.repository";
import { UsersRepository, type UserRow } from "../infrastructure/users.repository";
import { TokenService } from "./token.service";
import { GoogleLinkingService } from "./google-linking.service";
import { assertSignupAdmission } from "./signup-admission";
import { SignupInvitationRepository } from "../infrastructure/signup-invitation.repository";
import { signGoogleOAuthState, verifyGoogleOAuthState, type GoogleOAuthState, type GoogleLinkState, type GoogleSignInState } from "./google-oauth-state";
export { signGoogleOAuthState, verifyGoogleOAuthState, type GoogleOAuthState } from "./google-oauth-state";
export type { GoogleOAuthProfile } from "../domain/google-oauth";

export interface GoogleOAuthStatus {
  enabled: boolean;
  mobileEnabled: boolean;
  flagEnabled: boolean;
  configured: boolean;
}

@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly configRegistry: ConfigRegistryService,
    private readonly usersRepo: UsersRepository,
    private readonly authAccounts: AuthAccountRepository,
    private readonly tokenService: TokenService,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly linking: GoogleLinkingService,
    private readonly invitations: SignupInvitationRepository,
  ) {}

  async createStartFor(input: {
    mode: "login" | "signup";
    locale: "tr" | "en";
    returnTo: string;
    kvkkAccepted: boolean;
    termsAccepted: boolean;
    ageEligibilityConfirmed: boolean;
    mobileAttemptId?: string;
  }): Promise<{ state: GoogleSignInState; cookieValue: string; url: string }> {
    await this.assertEnabled();
    const state: GoogleSignInState = {
      nonce: randomBytes(32).toString("base64url"),
      mode: input.mode,
      locale: input.locale,
      returnTo: sanitizeReturnTo(input.returnTo),
      kvkkAccepted: input.kvkkAccepted,
      termsAccepted: input.termsAccepted,
      ageEligibilityConfirmed: input.ageEligibilityConfirmed,
      mobileAttemptId: input.mobileAttemptId,
      expiresAt: Date.now() + GOOGLE_OAUTH_STATE_TTL_MS,
    };
    return this.createLinkStartFor(state);
  }

  async createLinkStartFor<T extends GoogleOAuthState>(state: T): Promise<{ state: T; cookieValue: string; url: string }> {
    await this.assertEnabled();
    const client = this.client();
    return {
      state,
      cookieValue: signGoogleOAuthState(state, this.stateSecret()),
      url: client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        state: state.nonce,
        prompt: "select_account",
        include_granted_scopes: false,
      }),
    };
  }

  async status(): Promise<GoogleOAuthStatus> {
    const flagEnabled = await this.configRegistry.get(FeatureFlag.GOOGLE_OAUTH_ENABLED);
    const configured = this.hasCredentials();
    const enabled = flagEnabled && configured;
    return { enabled, mobileEnabled: enabled, flagEnabled, configured };
  }

  verifyState(cookieValue: string | undefined, stateNonce: string): GoogleOAuthState {
    const state = verifyGoogleOAuthState(cookieValue, this.stateSecret());
    if (!state || state.nonce !== stateNonce || state.expiresAt <= Date.now()) {
      throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, HttpStatus.BAD_REQUEST);
    }
    return state;
  }

  async callback(code: string, state: GoogleOAuthState): Promise<AuthResult> {
    if (state.mode === "link" || state.mobileAttemptId) {
      throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, HttpStatus.BAD_REQUEST);
    }
    return this.authenticate(await this.verifiedProfile(code), state);
  }

  async verifiedProfile(code: string): Promise<GoogleOAuthProfile> {
    await this.assertEnabled();
    const profile = await this.exchangeCode(code);
    if (!profile.emailVerified) {
      throw new DomainError(ErrorCode.AUTH_GOOGLE_EMAIL_UNVERIFIED, HttpStatus.FORBIDDEN);
    }
    return profile;
  }

  async authenticate(profile: GoogleOAuthProfile, state: GoogleSignInState): Promise<AuthResult> {
    await this.assertEnabled();
    const linked = await this.authAccounts.findByProviderSubject(
      AuthProvider.GOOGLE,
      profile.sub,
    );
    if (linked) {
      const user = await this.requireActiveUser(linked.userId);
      return this.issue(user);
    }

    const existing = await this.usersRepo.findByEmailService(profile.email);
    if (existing) {
      // Link only when both sides proved the mailbox: an unverified row may be someone's pre-claim, and
      // Google asks for another proof when it does not host the address (its owner may have changed).
      if (!existing.emailVerifiedAt || !profile.emailVerified || !profile.emailAuthoritative) {
        throw new DomainError(ErrorCode.AUTH_GOOGLE_LINK_REQUIRED, HttpStatus.CONFLICT);
      }
      const user = await this.requireActiveUser(existing.id);
      await this.linkGoogle(user.id, profile);
      return this.issue(user);
    }

    if (
      state.mode !== "signup" ||
      !state.kvkkAccepted ||
      !state.termsAccepted ||
      !state.ageEligibilityConfirmed
    ) {
      throw new DomainError(ErrorCode.AUTH_GOOGLE_ACCOUNT_NOT_FOUND, HttpStatus.UNAUTHORIZED);
    }

    const admission = await assertSignupAdmission(this.configRegistry, this.invitations, profile.email, profile.emailVerified);
    const passwordHash = await argon2.hash(randomBytes(32).toString("base64url"));
    let user: UserRow;
    try {
      const acceptedAt = new Date();
      user = await this.usersRepo.createService({
        email: profile.email,
        passwordHash,
        displayName: profile.displayName,
        emailVerifiedAt: new Date(),
        kvkkAcceptedAt: acceptedAt,
        termsAcceptedAt: acceptedAt,
        termsVersion: CURRENT_TERMS_VERSION,
        ageEligibilityConfirmedAt: acceptedAt,
        // Google has no client intent: only an invited coach row makes a coach.
        ...(admission.mode === "invited" && admission.role === "coach"
          ? { roles: [UserRole.STUDENT, UserRole.COACH] }
          : {}),
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const raced = await this.usersRepo.findByEmailService(profile.email);
      if (!raced) throw err;
      throw new DomainError(ErrorCode.AUTH_GOOGLE_LINK_REQUIRED, HttpStatus.CONFLICT);
    }
    // ponytail: transaction dışı; silinemezse satır 6 ayda düşer
    await this.invitations.deleteByEmail(profile.email).catch((err: unknown) => {
      this.logger.warn(`signup invitation cleanup failed: ${err instanceof Error ? err.message : String(err)}`);
    });
    await this.linkGoogle(user.id, profile);
    return this.issue(user);
  }

  async linkCallback(code: string, state: GoogleLinkState): Promise<void> {
    await this.assertEnabled();
    await this.linking.complete(state, () => this.exchangeCode(code));
  }

  redirectUrl(state: GoogleOAuthState, user: UserRow | AuthResult["user"]): string {
    const appUrl = this.config.get("APP_URL", { infer: true }).replace(/\/$/, "");
    const destination =
      user.username && user.examType
        ? sanitizeReturnTo(state.returnTo)
        : state.locale === "tr"
          ? "/baslangic"
          : "/en/onboarding";
    return `${appUrl}${destination}`;
  }

  private async exchangeCode(code: string): Promise<GoogleOAuthProfile> {
    const credentials = this.credentials();
    const client = this.client(credentials);
    try {
      const { tokens } = await client.getToken(code);
      if (!tokens.id_token) {
        throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, HttpStatus.BAD_REQUEST);
      }
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: credentials.clientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) {
        throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, HttpStatus.BAD_REQUEST);
      }
      const email = payload.email.trim().toLowerCase();
      return {
        sub: payload.sub,
        email,
        emailVerified: payload.email_verified === true,
        emailAuthoritative: email.endsWith("@gmail.com") || Boolean(payload.hd),
        displayName: displayNameFromGoogle(payload.name, payload.email),
      };
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, HttpStatus.BAD_REQUEST);
    }
  }

  private client(credentials = this.credentials()): OAuth2Client {
    return new OAuth2Client(
      credentials.clientId,
      credentials.clientSecret,
      credentials.redirectUri,
    );
  }

  private credentials(): {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  } {
    const clientId = this.config.get("GOOGLE_OAUTH_CLIENT_ID", { infer: true });
    const clientSecret = this.config.get("GOOGLE_OAUTH_CLIENT_SECRET", { infer: true });
    const redirectUri = this.config.get("GOOGLE_OAUTH_REDIRECT_URI", { infer: true });
    if (!clientId || !clientSecret || !redirectUri) {
      throw new DomainError(
        ErrorCode.AUTH_GOOGLE_UNAVAILABLE,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return { clientId, clientSecret, redirectUri };
  }

  private hasCredentials(): boolean {
    return Boolean(
      this.config.get("GOOGLE_OAUTH_CLIENT_ID", { infer: true }) &&
        this.config.get("GOOGLE_OAUTH_CLIENT_SECRET", { infer: true }) &&
        this.config.get("GOOGLE_OAUTH_REDIRECT_URI", { infer: true }),
    );
  }

  async assertEnabled(): Promise<void> {
    if (!(await this.configRegistry.get(FeatureFlag.GOOGLE_OAUTH_ENABLED))) {
      throw new DomainError(
        ErrorCode.AUTH_GOOGLE_UNAVAILABLE,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  private stateSecret(): string {
    return this.config.get("JWT_ACCESS_SECRET", { infer: true });
  }

  private async requireActiveUser(userId: string): Promise<UserRow> {
    const user = await this.usersRepo.findByIdService(userId);
    if (!user) throw new DomainError(ErrorCode.AUTH_GOOGLE_ACCOUNT_NOT_FOUND, HttpStatus.UNAUTHORIZED);
    if (user.status !== UserStatus.ACTIVE) {
      throw new DomainError(ErrorCode.AUTH_ACCOUNT_SUSPENDED, HttpStatus.FORBIDDEN);
    }
    return user;
  }

  private async linkGoogle(userId: string, profile: GoogleOAuthProfile): Promise<void> {
    try {
      await this.authAccounts.create({
        userId,
        provider: AuthProvider.GOOGLE,
        providerSubject: profile.sub,
        providerEmail: profile.email,
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const [sameSubject, sameUser] = await Promise.all([
        this.authAccounts.findByProviderSubject(AuthProvider.GOOGLE, profile.sub),
        this.authAccounts.findByUserProvider(userId, AuthProvider.GOOGLE),
      ]);
      if (
        sameSubject?.userId === userId &&
        sameUser?.providerSubject === profile.sub
      ) {
        return;
      }
      throw new DomainError(ErrorCode.AUTH_GOOGLE_LINK_CONFLICT, HttpStatus.CONFLICT);
    }
  }

  private async issue(user: UserRow): Promise<AuthResult> {
    const tokens = await this.tokenService.issue({
      id: user.id,
      roles: user.roles,
      organizationId: user.organizationId,
    });
    return { user: toAuthUser(user, this.storage), tokens };
  }
}

function sanitizeReturnTo(value: string): string {
  return googleOAuthReturnToSchema.safeParse(value).success ? value : "/dashboard";
}

function displayNameFromGoogle(name: string | undefined, email: string): string {
  const value = (name ?? email.split("@")[0] ?? "Yoldaş").trim().slice(0, 64);
  return value.length >= 2 ? value : "Yoldaş";
}
