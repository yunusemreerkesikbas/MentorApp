import { randomUUID } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../../config/env.validation";
import type { DatabaseTx } from "../../../database/drizzle";
import { phoneFingerprint } from "../domain/phone";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { IdentityEventTopic } from "../domain/identity.events";
import { HttpStatus, Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { AuthUser, AvatarUploadUrlDto, CareerGroup, ForumPublicPerson } from "@mentor/types";
import { EXAM_TYPES, type ExamType } from "@mentor/types";
import type { AvatarUploadUrlInput, UpdateMeInput } from "@mentor/validation";
import { DomainError, NotFoundError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import { isUniqueViolation, uniqueConstraint } from "../../../common/errors/postgres-error";
import { STORAGE_PORT, type StoragePort } from "../../../shared/ports/storage.port";
import {
  AVATAR_ALLOWED_MIME,
  AVATAR_MAX_BYTES,
  extensionForAvatarMime,
  isValidAvatarStorageKey,
} from "../domain/avatar";
import { UsersRepository } from "../infrastructure/users.repository";
import { AuthService, toAuthUser } from "./auth.service";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";

/** Public display identity for cross-module people lists. Never contains an object-storage key. */
export interface DisplayIdentity {
  userId: string;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  /**
   * A live account: ACTIVE and not mid-erasure. KVKK erasure keeps the row and rewrites it into a
   * "Silinmiş Kullanıcı" shell, so the row alone does not say the person is gone; callers that must
   * not show an erased person (an invite list) skip `active: false`, callers that must keep the row
   * (a coach's roster) ignore it.
   */
  active: boolean;
}

/** Admin metrics: user-base snapshot (W6). */
export interface UserStats {
  total: number;
  new7d: number;
  new30d: number;
  verified: number;
  byStatus: { active: number; suspended: number; banned: number };
  byExamType: Record<Lowercase<ExamType>, number>;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepo: UsersRepository,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly events: EventEmitter2,
    @Optional() private readonly authService?: AuthService,
    @Optional() private readonly phoneEnv?: ConfigService<Env, true>,
    @Optional() private readonly registry?: ConfigRegistryService,
  ) {}

  /** Resolve @mention handles → `lowercase-username → userId` map (used by the forum mention notifier). */
  findIdsByUsernames(usernames: string[]): Promise<Map<string, string>> {
    return this.usersRepo.findIdsByUsernames(usernames);
  }

  /** Resolve a single username → full user row (used by the forum profile page). */
  findByUsername(username: string) {
    return this.usersRepo.findByUsernameService(username);
  }

  /** Minimal public-safe owner identity for cross-module achievement writes. */
  async getAchievementOwner(
    userId: string,
  ): Promise<{ id: string; orgId: string | null; username: string | null } | null> {
    const user = await this.usersRepo.findByIdService(userId);
    if (!user || user.status !== "ACTIVE") return null;
    return { id: user.id, orgId: user.organizationId, username: user.username };
  }

  listAchievementCandidates(afterId: string | null, limit: number) {
    return this.usersRepo.listActiveAchievementCandidates(afterId, limit);
  }

  /** Broadcast recipients for the W5 announcement fan-out (notifications owns the seam). */
  listAnnouncementRecipients(examType: string | null, afterId: string | null, limit: number) {
    return this.usersRepo.listAnnouncementRecipients(examType, afterId, limit);
  }

  /**
   * Cohort peers for follow-suggestion cold-start (forum orchestrates): recent active users in the
   * viewer's exam-type cohort, excluding `excludeIds`. Empty when the viewer is unknown.
   */
  async suggestCohortPeers(viewerId: string, excludeIds: string[], limit: number) {
    const me = await this.usersRepo.findByIdService(viewerId);
    if (!me) return [];
    return this.usersRepo.suggestCohortPeers(me.examType, excludeIds, limit);
  }

  /** Forum discovery cohort input without exposing the identity row to another module. */
  async getDiscoveryProfile(userId: string): Promise<{ examType: string | null }> {
    const user = await this.usersRepo.findByIdService(userId);
    return { examType: user?.examType ?? null };
  }

  /** Public-safe forum search port. Email and all other PII stay inside identity. */
  async searchPublicUsers(q: string, limit = 5): Promise<ForumPublicPerson[]> {
    const rows = await this.usersRepo.searchPublicUsers(q, limit);
    return rows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      username: row.username,
      avatarUrl: row.avatarStorageKey ? this.storage.getPublicUrl(row.avatarStorageKey) : null,
    }));
  }

  /**
   * Display identity for a set of ids, keyed by id (mentorship roster, W8).
   *
   * The public seam W8 uses instead of reading `users` — display name + handle, nothing else.
   * Ids with no row are simply absent from the map; callers decide how to render a gap.
   */
  async listDisplayIdentities(userIds: string[]): Promise<Map<string, DisplayIdentity>> {
    const rows = await this.usersRepo.listDisplayByIds(userIds);
    return new Map(
      rows.map((row) => [
        row.userId,
        {
          userId: row.userId,
          displayName: row.displayName,
          username: row.username,
          avatarUrl: row.avatarStorageKey
            ? this.storage.getPublicUrl(row.avatarStorageKey)
            : null,
          active: row.status === "ACTIVE" && !row.erasureStartedAt,
        },
      ]),
    );
  }

  /**
   * Whether this account's email is verified (W8 seam, APP-089).
   *
   * The coach invite code is gated on it. Verification used to gate almost nothing, which was
   * survivable while COACH was granted by hand; self-service registration makes a reachable inbox
   * the one thing standing between a stranger and an invite code, so the read has to leave identity.
   */
  async isEmailVerified(userId: string, tx?: DatabaseTx): Promise<boolean> {
    if (tx) return this.usersRepo.hasActiveVerifiedEmail(userId, tx);
    const user = await this.usersRepo.findByIdService(userId);
    return user?.status === "ACTIVE" && !user.erasureStartedAt && user.emailVerifiedAt != null;
  }

  async isPhoneVerified(userId: string, tx?: DatabaseTx): Promise<boolean> {
    return (await this.usersRepo.findActiveVerifiedPhone(userId, tx)) !== null;
  }

  /** Public transaction seam: payments never reads identity tables or raw phone numbers. */
  lockActiveAccount(userId: string, tx: DatabaseTx): Promise<boolean> {
    return this.usersRepo.lockActiveAccount(userId, tx);
  }

  async beginAccountErasure(userId: string, sessionId?: string): Promise<Date> {
    const recentAuth = sessionId !== undefined ? {
      sessionId, seconds: await this.registry!.get("identity.auth.reauthentication_seconds"),
    } : undefined;
    const startedAt = await this.usersRepo.beginAccountErasure(userId, recentAuth);
    if (!startedAt) throw new NotFoundError();
    if (startedAt === "conflict") throw new DomainError(ErrorCode.CONFLICT, HttpStatus.CONFLICT);
    return startedAt;
  }

  releaseAccountErasure(userId: string, startedAt: Date): Promise<void> {
    return this.usersRepo.releaseAccountErasure(userId, startedAt);
  }

  /** The only trial seam exposed to payments. Raw phones remain inside identity. */
  async getVerifiedPhoneFingerprint(userId: string, tx?: DatabaseTx): Promise<string | null> {
    const secret = this.phoneEnv?.get("PHONE_FINGERPRINT_SECRET", { infer: true });
    if (!secret) return null;
    const phone = await this.usersRepo.findActiveVerifiedPhone(userId, tx);
    return phone ? phoneFingerprint(secret, phone) : null;
  }

  /**
   * Read-modify-write the role array under a row lock, returning before/after for the caller's
   * audit trail. Undefined when there is no such user — callers decide whether that is a 404.
   *
   * Identity owns `users.roles`, so every writer comes through here: W6's admin grants and W8's
   * coach registration alike. {@link addRole} / {@link removeRole} are the two shapes anyone has
   * needed so far; this stays exposed for admin, which computes before/after in one pass.
   *
   * NOTE: no allowlist here on purpose. "Which roles may be assigned over the API" is a policy
   * question, and it lives with the endpoint that answers it (`AdminUsersService.assertAssignable`)
   * rather than in the column's owner, which also has to serve the signup path.
   */
  async setRoles(
    userId: string,
    compute: (roles: string[]) => string[],
  ): Promise<{ before: string[]; after: string[] } | undefined> {
    return this.usersRepo.setRoles(userId, compute);
  }

  /** Whether the account currently holds `role` (read from the row, not a session claim). */
  async hasRole(userId: string, role: string): Promise<boolean> {
    const user = await this.usersRepo.findByIdService(userId);
    return user?.roles.includes(role) ?? false;
  }

  /** Active accounts that hold any of `roles`, for alerts to staff. */
  listIdsWithAnyRole(roles: readonly string[]): Promise<string[]> {
    return this.usersRepo.listIdsWithAnyRole(roles);
  }

  /** Idempotent. Takes effect on the caller's very next request — the guard re-reads the DB. */
  async addRole(userId: string, role: string): Promise<void> {
    await this.setRoles(userId, (roles) => (roles.includes(role) ? roles : [...roles, role]));
  }

  /** Idempotent. Removing COACH is what closes every `@Roles(COACH)` endpoint at once. */
  async removeRole(userId: string, role: string): Promise<void> {
    await this.setRoles(userId, (roles) => roles.filter((r) => r !== role));
  }

  /** Admin metrics dashboard (W6) — read-only user-base aggregate. */
  async getUserStats(): Promise<UserStats> {
    const s = await this.usersRepo.statsSnapshot();
    return {
      total: s.total,
      new7d: s.new7d,
      new30d: s.new30d,
      verified: s.verified,
      byStatus: { active: s.active, suspended: s.suspended, banned: s.banned },
      byExamType: Object.fromEntries(EXAM_TYPES.map((family) => {
        const key = family.toLowerCase() as Lowercase<ExamType>;
        return [key, s[key]];
      })) as UserStats["byExamType"],
    };
  }

  /**
   * KVKK erasure of the identity row. Called by the account-erasure orchestrator (self-service
   * `DELETE /v1/account` and the admin anonymize) — identity owns the `users` table, so nobody
   * writes it from the outside. `status` is DELETED for self-service, BANNED for an admin action.
   * Returns before/after PII for the audit trail + the avatar key for storage cleanup.
   */
  async anonymizeAccount(userId: string, status: string) {
    const change = await this.usersRepo.anonymizeAccount(userId, status);
    if (!change) throw new NotFoundError();
    return change;
  }

  /** Minimal contact fields for async notification jobs (W5 — no table access outside identity). */
  async getNotificationContact(
    userId: string,
  ): Promise<{ email: string; displayName: string } | null> {
    const user = await this.usersRepo.findByIdService(userId);
    if (!user || user.erasureStartedAt) return null;
    return { email: user.email, displayName: user.displayName };
  }

  /** One verified snapshot prevents digest delivery to an email changed between separate reads. */
  async getVerifiedNotificationContact(userId: string, requirePhone = true): Promise<{ email: string; displayName: string } | null> {
    const user = await this.usersRepo.findByIdService(userId);
    if (!user || user.status !== "ACTIVE" || user.erasureStartedAt || !user.emailVerifiedAt ||
        (requirePhone && (!user.phoneVerifiedAt || !user.phoneNumber))) return null;
    return { email: user.email, displayName: user.displayName };
  }

  /** Private identity binding used by the production Cloudflare Access admin gate. */
  async getAdminAccessIdentity(userId: string): Promise<{ email: string } | null> {
    const user = await this.usersRepo.findByIdService(userId);
    return user ? { email: user.email } : null;
  }

  /**
   * Coaching's goal upsert mirrors the picked field here so the session user carries it (sector
   * mascot on web + mobile). Coaching owns the value; this is the only writer of the column.
   */
  async setCareerGroup(userId: string, careerGroup: CareerGroup | null): Promise<void> {
    await this.usersRepo.updateSelf(userId, { careerGroup });
  }

  async getMe(userId: string): Promise<AuthUser> {
    const user = await this.usersRepo.findSelf(userId);
    if (!user) throw new NotFoundError();
    return toAuthUser(user, this.storage);
  }

  async createAvatarUploadUrl(
    userId: string,
    sessionId: string,
    input: AvatarUploadUrlInput,
  ): Promise<AvatarUploadUrlDto> {
    if (!AVATAR_ALLOWED_MIME.has(input.contentType)) {
      throw new DomainError(ErrorCode.AUTH_AVATAR_INVALID_IMAGE, HttpStatus.BAD_REQUEST);
    }

    const ext = extensionForAvatarMime(input.contentType);
    const result = await this.storage.createUploadUrl({
      key: `avatars/${userId}/${randomUUID()}.${ext}`,
      contentType: input.contentType,
      ownerId: userId,
      sessionId,
    });
    return {
      uploadUrl: result.url,
      key: result.key,
      expiresAt: result.expiresAt,
      maxBytes: AVATAR_MAX_BYTES,
    };
  }

  /** Minimal onboarding profile (display name + exam selection); deep diagnosis is W2. */
  async updateMe(userId: string, patch: UpdateMeInput, sessionId?: string): Promise<AuthUser> {
    // The variant only makes sense next to a family, so a lone variant change needs the stored
    // one to decide. Everything else keeps the single-write path it had.
    const needsCurrent =
      patch.email !== undefined ||
      patch.avatarStorageKey !== undefined ||
      (patch.examVariant !== undefined && patch.examType === undefined);
    const current = needsCurrent ? await this.usersRepo.findSelf(userId) : undefined;
    if (needsCurrent && !current) throw new NotFoundError();

    const emailChanged =
      patch.email !== undefined &&
      current !== undefined &&
      patch.email.trim().toLowerCase() !== current.email.toLowerCase();

    if (emailChanged) {
      const existing = await this.usersRepo.findByEmailService(patch.email!.trim());
      if (existing && existing.id !== userId) {
        throw new DomainError(ErrorCode.AUTH_EMAIL_IN_USE, HttpStatus.CONFLICT);
      }
    }

    if (typeof patch.avatarStorageKey === "string") {
      await this.assertValidAvatar(userId, patch.avatarStorageKey);
    }

    const examVariantPatch = resolveExamVariantPatch(patch, current?.examType);

    let user: Awaited<ReturnType<UsersRepository["updateSelf"]>>;
    try {
      user = await this.usersRepo.updateSelf(userId, {
        ...(patch.displayName !== undefined && { displayName: patch.displayName }),
        ...(patch.username !== undefined && { username: patch.username }),
        ...(patch.avatarStorageKey !== undefined && {
          avatarStorageKey: patch.avatarStorageKey,
        }),
        ...(patch.bio !== undefined && { bio: patch.bio }),
        ...(patch.website !== undefined && { website: patch.website }),
        ...(patch.email !== undefined && { email: patch.email.trim().toLowerCase() }),
        ...(patch.examType !== undefined && { examType: patch.examType }),
        ...examVariantPatch,
        ...(patch.examDate !== undefined && { examDate: patch.examDate }),
        ...(patch.dailyFocusGoalMinutes !== undefined && {
          dailyFocusGoalMinutes: patch.dailyFocusGoalMinutes,
        }),
      }, ...(patch.email !== undefined ? [{ sessionId: sessionId ?? "",
        seconds: await this.registry!.get("identity.auth.reauthentication_seconds") }] as const : [] as const));
    } catch (err) {
      if (isUniqueViolation(err)) {
        const constraint = uniqueConstraint(err);
        if (constraint?.includes("email")) {
          throw new DomainError(ErrorCode.AUTH_EMAIL_IN_USE, HttpStatus.CONFLICT);
        } else if (constraint?.includes("username") || !emailChanged) {
          throw new DomainError(ErrorCode.AUTH_USERNAME_IN_USE, HttpStatus.CONFLICT);
        }
        throw new DomainError(ErrorCode.AUTH_EMAIL_IN_USE, HttpStatus.CONFLICT);
      }
      throw err;
    }
    if (!user) throw new NotFoundError();
    if (emailChanged && this.authService) {
      const auth = this.authService;
      // Quota applies, and the old link dies even when the new send is refused.
      void auth.resendVerificationEmail(userId)
        .catch((err) => this.logger.warn(`verification email failed for ${user.id}: ${String(err)}`));
    }
    const oldKey = current?.avatarStorageKey;
    await this.events.emitAsync(IdentityEventTopic.PROFILE_UPDATED, { userId, date: new Date().toISOString().slice(0, 10) });
    if (patch.avatarStorageKey !== undefined && oldKey && oldKey !== user.avatarStorageKey) {
      void this.storage
        .deleteObject(oldKey)
        .catch((err) => this.logger.warn(`avatar cleanup failed for ${oldKey}: ${String(err)}`));
    }
    return toAuthUser(user, this.storage);
  }

  private async assertValidAvatar(userId: string, key: string): Promise<void> {
    if (!isValidAvatarStorageKey(userId, key)) {
      throw new DomainError(ErrorCode.AUTH_AVATAR_INVALID_IMAGE, HttpStatus.BAD_REQUEST);
    }
    const bytes = await this.storage.readObject(key, AVATAR_MAX_BYTES);
    if (!bytes || bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES) {
      throw new DomainError(ErrorCode.AUTH_AVATAR_INVALID_IMAGE, HttpStatus.BAD_REQUEST);
    }
  }
}

/**
 * Keeps `examType` and `examVariant` consistent server-side.
 *
 * Only KPSS splits into guide levels, so any other family stores `null` — and it does so even when
 * the client sent nothing, because switching YKS→KPSS→YKS would otherwise leave an ORTAOGRETIM
 * marker behind that silently narrows the countdown and the vacancy map later on.
 *
 * Returns a spread-ready patch: an empty object means "leave the column alone".
 */
export function resolveExamVariantPatch(
  patch: Pick<UpdateMeInput, "examType" | "examVariant">,
  currentExamType: string | null | undefined,
): { examVariant?: string | null } {
  const family = patch.examType ?? currentExamType ?? null;

  if (family !== "KPSS") {
    // Nothing to clear if the family is not changing and no variant was sent.
    if (patch.examType === undefined && patch.examVariant === undefined) return {};
    return { examVariant: null };
  }
  if (patch.examVariant === undefined) return {};
  return { examVariant: patch.examVariant };
}
