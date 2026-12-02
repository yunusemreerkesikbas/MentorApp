import { createHash, randomBytes } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT, type JWTVerifyGetKey } from "jose";
import { UserRole } from "@mentor/types";
import { emailSchema, type AppleMobileSignInInput } from "@mentor/validation";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { isUniqueViolation } from "../../../common/errors/postgres-error";
import type { Env } from "../../../config/env.validation";
import { STORAGE_PORT, type StoragePort } from "../../../shared/ports/storage.port";
import { AuthProvider, CURRENT_TERMS_VERSION, UserStatus } from "../domain/identity.constants";
import { AuthAccountRepository, type AuthAccountRow } from "../infrastructure/auth-account.repository";
import { SignupInvitationRepository } from "../infrastructure/signup-invitation.repository";
import { UsersRepository, type UserRow } from "../infrastructure/users.repository";
import { toAuthUser, type AuthResult } from "./auth.service";
import { assertSignupAdmission } from "./signup-admission";
import { TokenService } from "./token.service";

export const APPLE_ISSUER = "https://appleid.apple.com";
// jose caches the key set (10 min) and refetches when Apple rotates to an unknown `kid`.
const appleKeys = createRemoteJWKSet(new URL(`${APPLE_ISSUER}/auth/keys`));

export interface AppleIdentity {
  sub: string;
  /** Only needed to link or create; a linked Apple ID signs in on `sub` alone. */
  email?: string;
  emailVerified: boolean;
  /** "Hide My Email" relay address: deliverable, but never matches an invite or another account. */
  privateRelay: boolean;
  /** Bundle id the token was issued to; the code exchange and revoke must use the same one. */
  clientId: string;
}

/** Checks signature (Apple JWKS), iss, aud, exp and the SHA-256 nonce the app put in the request. */
export async function verifyAppleIdentityToken(
  token: string,
  options: { keys: JWTVerifyGetKey; clientIds: string[]; nonce: string },
): Promise<AppleIdentity> {
  try {
    const { payload } = await jwtVerify(token, options.keys, {
      issuer: APPLE_ISSUER,
      audience: options.clientIds,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string"
      ? emailSchema.safeParse(payload.email.trim().toLowerCase())
      : undefined;
    const nonce = createHash("sha256").update(options.nonce).digest("hex");
    if (payload.nonce !== nonce || !payload.sub || payload.sub.length > 255 || email?.success === false ||
        typeof payload.aud !== "string") {
      throw invalidToken();
    }
    return {
      sub: payload.sub,
      ...(email?.success ? { email: email.data } : {}),
      emailVerified: claimTrue(payload.email_verified),
      privateRelay: claimTrue(payload.is_private_email),
      clientId: payload.aud,
    };
  } catch (err) {
    if (err instanceof DomainError) throw err;
    throw invalidToken();
  }
}

@Injectable()
export class AppleAuthService {
  private readonly logger = new Logger(AppleAuthService.name);
  /** Apple's public keys; tests swap in a local key set. */
  keys: JWTVerifyGetKey = appleKeys;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly configRegistry: ConfigRegistryService,
    private readonly usersRepo: UsersRepository,
    private readonly authAccounts: AuthAccountRepository,
    private readonly tokenService: TokenService,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly invitations: SignupInvitationRepository,
  ) {}

  status(): { enabled: boolean } {
    return { enabled: this.clientIds().length > 0 };
  }

  async signIn(input: AppleMobileSignInInput): Promise<AuthResult> {
    const clientIds = this.clientIds();
    if (clientIds.length === 0) {
      throw new DomainError(ErrorCode.AUTH_APPLE_UNAVAILABLE, HttpStatus.SERVICE_UNAVAILABLE);
    }
    const identity = await verifyAppleIdentityToken(input.identityToken, {
      keys: this.keys, clientIds, nonce: input.nonce,
    });
    const { user, account } = await this.resolveUser(identity, input);
    await this.keepRefreshToken(account, identity.clientId, input.authorizationCode);
    return this.issue(user);
  }

  /** Account deletion: tells Apple to drop this app's grant (App Store rule 5.1.1(v)). */
  async revoke(refreshToken: string, clientId: string): Promise<void> {
    const res = await fetch(`${APPLE_ISSUER}/auth/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: await this.clientSecret(clientId),
        token: refreshToken,
        token_type_hint: "refresh_token",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Apple revoke failed with HTTP ${res.status}`);
  }

  private async resolveUser(
    identity: AppleIdentity,
    input: AppleMobileSignInInput,
  ): Promise<{ user: UserRow; account: AuthAccountRow }> {
    const linked = await this.authAccounts.findByProviderSubject(AuthProvider.APPLE, identity.sub);
    if (linked) return { user: await this.requireActiveUser(linked.userId), account: linked };

    const email = identity.email;
    if (!email) throw invalidToken();
    const existing = await this.usersRepo.findByEmailService(email);
    if (existing) {
      // Link only when both sides proved the mailbox; an unverified row may be someone's pre-claim.
      if (!existing.emailVerifiedAt || !identity.emailVerified) throw linkRequired();
      const user = await this.requireActiveUser(existing.id);
      return { user, account: await this.linkApple(user.id, identity, email) };
    }

    if (input.mode !== "signup" || !input.kvkkAccepted || !input.termsAccepted || !input.ageEligibilityConfirmed) {
      throw new DomainError(ErrorCode.AUTH_APPLE_ACCOUNT_NOT_FOUND, HttpStatus.UNAUTHORIZED);
    }
    const admission = await assertSignupAdmission(
      this.configRegistry, this.invitations, email, identity.emailVerified,
    );
    let user: UserRow;
    try {
      const acceptedAt = new Date();
      user = await this.usersRepo.createService({
        email,
        passwordHash: await argon2.hash(randomBytes(32).toString("base64url")),
        displayName: appleDisplayName(input.fullName, email, identity.privateRelay),
        emailVerifiedAt: acceptedAt,
        kvkkAcceptedAt: acceptedAt,
        termsAcceptedAt: acceptedAt,
        termsVersion: CURRENT_TERMS_VERSION,
        ageEligibilityConfirmedAt: acceptedAt,
        // Like Google: only an invited coach row makes a coach.
        ...(admission.mode === "invited" && admission.role === "coach"
          ? { roles: [UserRole.STUDENT, UserRole.COACH] }
          : {}),
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      throw linkRequired();
    }
    // ponytail: outside the transaction like Google; a leftover invite row expires in 6 months
    await this.invitations.deleteByEmail(email).catch((err: unknown) => {
      this.logger.warn(`signup invitation cleanup failed: ${err instanceof Error ? err.message : String(err)}`);
    });
    return { user, account: await this.linkApple(user.id, identity, email) };
  }

  private async linkApple(userId: string, identity: AppleIdentity, email: string): Promise<AuthAccountRow> {
    try {
      return await this.authAccounts.create({
        userId,
        provider: AuthProvider.APPLE,
        providerSubject: identity.sub,
        providerEmail: email,
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const same = await this.authAccounts.findByProviderSubject(AuthProvider.APPLE, identity.sub);
      if (same?.userId === userId) return same;
      // This account already has a different Apple ID.
      throw linkRequired();
    }
  }

  /** Best effort: login must not fail on Apple's token endpoint; only revoke depends on it. */
  private async keepRefreshToken(account: AuthAccountRow, clientId: string, code?: string): Promise<void> {
    if (account.refreshToken || !code || !this.keyConfigured()) return;
    try {
      const res = await fetch(`${APPLE_ISSUER}/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: await this.clientSecret(clientId),
          code,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { refresh_token?: unknown };
      if (typeof body.refresh_token !== "string") throw new Error("no refresh_token");
      await this.authAccounts.saveRefreshToken(account.id, body.refresh_token, clientId);
    } catch (err) {
      this.logger.warn(`Apple code exchange failed for user ${account.userId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private async clientSecret(clientId: string): Promise<string> {
    const teamId = this.config.get("APPLE_TEAM_ID", { infer: true });
    const keyId = this.config.get("APPLE_SIGN_IN_KEY_ID", { infer: true });
    const pem = this.config.get("APPLE_SIGN_IN_PRIVATE_KEY", { infer: true });
    if (!teamId || !keyId || !pem) throw new Error("Sign in with Apple key is not configured");
    const key = await importPKCS8(pem.replace(/\\n/g, "\n"), "ES256");
    return new SignJWT({})
      .setProtectedHeader({ alg: "ES256", kid: keyId })
      .setIssuer(teamId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .setAudience(APPLE_ISSUER)
      .setSubject(clientId)
      .sign(key);
  }

  private keyConfigured(): boolean {
    return Boolean(
      this.config.get("APPLE_TEAM_ID", { infer: true }) &&
        this.config.get("APPLE_SIGN_IN_KEY_ID", { infer: true }) &&
        this.config.get("APPLE_SIGN_IN_PRIVATE_KEY", { infer: true }),
    );
  }

  private clientIds(): string[] {
    return (this.config.get("APPLE_SIGN_IN_CLIENT_IDS", { infer: true }) ?? "")
      .split(",").map((id) => id.trim()).filter(Boolean);
  }

  private async requireActiveUser(userId: string): Promise<UserRow> {
    const user = await this.usersRepo.findByIdService(userId);
    if (!user) throw new DomainError(ErrorCode.AUTH_APPLE_ACCOUNT_NOT_FOUND, HttpStatus.UNAUTHORIZED);
    if (user.status !== UserStatus.ACTIVE) {
      throw new DomainError(ErrorCode.AUTH_ACCOUNT_SUSPENDED, HttpStatus.FORBIDDEN);
    }
    return user;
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

function claimTrue(value: unknown): boolean {
  return value === true || value === "true";
}

function appleDisplayName(fullName: string | undefined, email: string, privateRelay: boolean): string {
  // A relay address's local part is random letters, never a name.
  const fallback = privateRelay ? "" : email.split("@")[0] ?? "";
  const value = (fullName?.trim() || fallback).slice(0, 64).trim();
  return value.length >= 2 ? value : "Yoldaş";
}

function invalidToken(): DomainError {
  return new DomainError(ErrorCode.AUTH_APPLE_TOKEN_INVALID, HttpStatus.UNAUTHORIZED);
}

function linkRequired(): DomainError {
  return new DomainError(ErrorCode.AUTH_APPLE_LINK_REQUIRED, HttpStatus.CONFLICT);
}
