import { Inject, Injectable } from "@nestjs/common";
import { and, arrayOverlaps, asc, desc, eq, gt, inArray, isNotNull, isNull, notInArray, sql, type SQL } from "drizzle-orm";
import { EXAM_TYPES, type ExamType } from "@mentor/types";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database, DatabaseTx } from "../../../database/drizzle";
import { withServiceContext, withUserContext } from "../../../database/rls";
import { emailTokens, userAuthAccounts, users } from "../../../database/schema";
import { lockUser, revoke } from "./auth-session.repository";
import { requireRecentAuthentication } from "./recent-authentication";
import { phoneVerifications } from "../../../database/schema-phone";
import { signupInvitations } from "../../../database/schema-signup-invitations";

export type UserRow = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

/** Public-safe identity fields for a suggested user (follow discovery cohort fallback). */
export interface CohortPeer {
  userId: string;
  displayName: string;
  username: string;
  avatarStorageKey: string | null;
}

/** Storage-bearing row stays private to identity; UsersService resolves it to a public URL. */
export interface DisplayIdentityRow {
  userId: string;
  displayName: string;
  username: string | null;
  avatarStorageKey: string | null;
  /** Account state, so a caller can tell a live person from an anonymized shell (identity keeps the row). */
  status: string;
  erasureStartedAt: Date | null;
}

export interface PublicUserSearchRow {
  id: string;
  displayName: string;
  username: string;
  avatarStorageKey: string | null;
}

/**
 * All access goes through RLS contexts (double belt):
 *  - service-scoped for pre-auth flows (login/signup — no user identity yet),
 *  - user-scoped for self reads/writes (policy enforces id = app.user_id).
 */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Serialize account lifecycle and payment intent writes without exposing identity rows. */
  async lockActiveAccount(id: string, tx: DatabaseTx): Promise<boolean> {
    const [row] = await tx.select({ status: users.status, erasureStartedAt: users.erasureStartedAt }).from(users)
      .where(eq(users.id, id)).for("no key update");
    return row?.status === "ACTIVE" && row.erasureStartedAt === null;
  }

  /** Durable fence shares checkout's account lock; no provider work runs in this transaction. */
  async beginAccountErasure(id: string, recentAuth?: { sessionId: string; seconds: number }): Promise<Date | "conflict" | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const [row] = await tx.select({ erasureStartedAt: users.erasureStartedAt }).from(users)
        .where(eq(users.id, id)).for("no key update");
      if (!row) return undefined;
      if (recentAuth) await requireRecentAuthentication(tx, id, recentAuth.sessionId, recentAuth.seconds);
      if (row.erasureStartedAt) return "conflict";
      const startedAt = new Date();
      await tx.update(users).set({ erasureStartedAt: startedAt }).where(eq(users.id, id));
      return startedAt;
    });
  }

  async releaseAccountErasure(id: string, startedAt: Date): Promise<void> {
    await withServiceContext(this.db, async (tx) => {
      await tx.update(users).set({ erasureStartedAt: null }).where(and(
        eq(users.id, id), eq(users.erasureStartedAt, startedAt)));
    });
  }

  async hasActiveVerifiedEmail(id: string, tx: DatabaseTx): Promise<boolean> {
    const [row] = await tx.select({ id: users.id }).from(users).where(and(
      eq(users.id, id), eq(users.status, "ACTIVE"), isNull(users.erasureStartedAt), isNotNull(users.emailVerifiedAt),
    ));
    return row !== undefined;
  }

  /** Public-service seam for payments: lock in its transaction, keeping the phone inside identity. */
  async findActiveVerifiedPhone(id: string, tx?: DatabaseTx): Promise<string | null> {
    const read = async (context: DatabaseTx, lock: boolean) => {
      const query = context.select({ phone: users.phoneNumber }).from(users).where(and(
        eq(users.id, id), eq(users.status, "ACTIVE"), isNull(users.erasureStartedAt), isNotNull(users.phoneVerifiedAt), isNotNull(users.phoneNumber)));
      const [row] = await (lock ? query.for("no key update") : query);
      return row?.phone ?? null;
    };
    return tx ? read(tx, true) : withServiceContext(this.db, (context) => read(context, false));
  }

  async findByEmailService(email: string): Promise<UserRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = lower(${email})`)
        .limit(1);
      return rows[0];
    });
  }

  async findByUsernameService(username: string): Promise<UserRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select()
        .from(users)
        .where(sql`lower(${users.username}) = lower(${username})`)
        .limit(1);
      return rows[0];
    });
  }

  async findByIdService(id: string): Promise<UserRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0];
    });
  }

  /**
   * Cohort peers for follow discovery cold-start: recent ACTIVE users with a username, scoped to the
   * given exam-type cohort (any exam type when `examType` is null), excluding `excludeIds`. Newest first.
   */
  async suggestCohortPeers(
    examType: string | null,
    excludeIds: string[],
    limit: number,
  ): Promise<CohortPeer[]> {
    return withServiceContext(this.db, async (tx) => {
      const conds = [
        eq(users.status, "ACTIVE"),
        isNotNull(users.username),
        notInArray(users.id, excludeIds),
      ];
      if (examType) conds.push(eq(users.examType, examType));
      return tx
        .select({
          userId: users.id,
          displayName: sql<string>`coalesce(${users.displayName}, '')`,
          username: sql<string>`${users.username}`,
          avatarStorageKey: sql<string | null>`${users.avatarStorageKey}`,
        })
        .from(users)
        .where(and(...conds))
        .orderBy(desc(users.createdAt))
        .limit(limit);
    });
  }

  async listActiveAchievementCandidates(
    afterId: string | null,
    limit: number,
  ): Promise<Array<{ id: string; orgId: string | null }>> {
    return withServiceContext(this.db, (tx) => tx
      .select({ id: users.id, orgId: users.organizationId })
      .from(users)
      .where(and(eq(users.status, "ACTIVE"), afterId ? gt(users.id, afterId) : undefined))
      .orderBy(asc(users.id))
      .limit(limit));
  }

  /**
   * Keyset page of broadcast recipients (W5 announcements). Same shape as the achievement
   * backfill above: ACTIVE users ordered by id so a fan-out job can resume from a cursor.
   * `examType` null = every exam cohort.
   */
  async listAnnouncementRecipients(
    examType: string | null,
    afterId: string | null,
    limit: number,
  ): Promise<Array<{ id: string }>> {
    return withServiceContext(this.db, (tx) => tx
      .select({ id: users.id })
      .from(users)
      .where(and(
        eq(users.status, "ACTIVE"),
        examType ? eq(users.examType, examType) : undefined,
        afterId ? gt(users.id, afterId) : undefined,
      ))
      .orderBy(asc(users.id))
      .limit(limit));
  }

  /** SERVICE context — active accounts holding any of `roles`. Meant for the few staff roles, so no paging. */
  async listIdsWithAnyRole(roles: readonly string[]): Promise<string[]> {
    const rows = await withServiceContext(this.db, (tx) => tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.status, "ACTIVE"), arrayOverlaps(users.roles, [...roles]))));
    return rows.map((row) => row.id);
  }

  /** Public-safe identity search consumed by forum discovery; never selects email or other PII. */
  async searchPublicUsers(q: string, limit: number): Promise<PublicUserSearchRow[]> {
    return withServiceContext(this.db, async (tx) => {
      const needle = `%${q.toLocaleLowerCase("tr-TR")}%`;
      const rows = await tx
        .select({
          id: users.id,
          displayName: users.displayName,
          username: users.username,
          avatarStorageKey: users.avatarStorageKey,
        })
        .from(users)
        .where(
          and(
            eq(users.status, "ACTIVE"),
            isNotNull(users.username),
            sql`(
              lower(${users.displayName}) like ${needle}
              or lower(${users.username}) like ${needle}
            )`,
          ),
        )
        .orderBy(desc(users.createdAt))
        .limit(limit);
      return rows as PublicUserSearchRow[];
    });
  }

  /** Service-scoped: resolve a set of (lowercase) usernames → `username → id` map. Empty in → empty map. */
  async findIdsByUsernames(usernames: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (usernames.length === 0) return map;
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(inArray(users.username, usernames));
      for (const r of rows) {
        if (r.username) map.set(r.username.toLowerCase(), r.id);
      }
      return map;
    });
  }

  /**
   * Service-scoped: public display fields for a set of ids, BANNED/SUSPENDED users dropped.
   * Result order is not meaningful — callers hold their own ranking and index by id.
   */
  async listPublicByIds(ids: string[]): Promise<CohortPeer[]> {
    if (ids.length === 0) return [];
    return withServiceContext(this.db, (tx) =>
      tx
        .select({
          userId: users.id,
          displayName: sql<string>`coalesce(${users.displayName}, '')`,
          username: sql<string>`${users.username}`,
          avatarStorageKey: sql<string | null>`${users.avatarStorageKey}`,
        })
        .from(users)
        .where(
          and(inArray(users.id, ids), eq(users.status, "ACTIVE"), isNotNull(users.username)),
        ),
    );
  }

  /**
   * Service-scoped display identity for a set of ids (mentorship roster, W8).
   *
   * Unlike {@link listPublicByIds} this keeps SUSPENDED/BANNED users and users without a username:
   * a coach's roster row must not silently vanish because the student was suspended or never
   * picked a handle. Display fields only — email and every other PII stays inside identity.
   */
  async listDisplayByIds(ids: string[]): Promise<DisplayIdentityRow[]> {
    if (ids.length === 0) return [];
    return withServiceContext(this.db, (tx) =>
      tx
        .select({
          userId: users.id,
          displayName: sql<string>`coalesce(${users.displayName}, '')`,
          username: sql<string | null>`${users.username}`,
          avatarStorageKey: sql<string | null>`${users.avatarStorageKey}`,
          status: users.status,
          erasureStartedAt: users.erasureStartedAt,
        })
        .from(users)
        .where(inArray(users.id, ids)),
    );
  }

  async createService(data: NewUser): Promise<UserRow> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.insert(users).values(data).returning();
      await tx
        .delete(signupInvitations)
        .where(sql`lower(${signupInvitations.email}) = lower(${data.email})`);
      return rows[0]!;
    });
  }

  /**
   * Read-modify-write the role array under a row lock. Undefined when there is no such user.
   *
   * `FOR UPDATE` is the whole point: `roles` is an array that callers edit by adding or removing one
   * value, so two concurrent grants that both read `['STUDENT']` would each write a one-element
   * result and silently drop the other's role. Identity owns `users`, so this is the single
   * implementation — W6 (admin grants) and W8 (coach registration) both reach it through
   * `UsersService`, and neither writes the column itself.
   */
  async setRoles(
    id: string,
    compute: (current: string[]) => string[],
  ): Promise<{ before: string[]; after: string[] } | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({ roles: users.roles })
        .from(users)
        .where(eq(users.id, id))
        .for("update")
        .limit(1);
      const current = rows[0]?.roles;
      if (!current) return undefined;
      const after = compute(current);
      await tx.update(users).set({ roles: after }).where(eq(users.id, id));
      return { before: current, after };
    });
  }

  /** Self read — user-scoped RLS (returns nothing if the id doesn't match the context). */
  async findSelf(userId: string): Promise<UserRow | undefined> {
    return withUserContext(this.db, { userId }, async (tx) => {
      const rows = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      return rows[0];
    });
  }

  /** Self update — user-scoped RLS. */
  async updateSelf(userId: string, patch: Partial<NewUser>, recentAuth?: { sessionId: string; seconds: number }): Promise<UserRow | undefined> {
    if (patch.email !== undefined) {
      return withServiceContext(this.db, async (tx) => {
        const current = await lockUser(tx, userId);
        if (!current || current.status !== "ACTIVE" || current.erasureStartedAt) return undefined;
        const changed = patch.email !== current.email;
        if (changed) {
          await requireRecentAuthentication(tx, userId, recentAuth?.sessionId, recentAuth?.seconds ?? 0);
          await tx.update(emailTokens).set({ usedAt: sql`now()` }).where(and(
            eq(emailTokens.userId, userId), isNull(emailTokens.usedAt),
            inArray(emailTokens.type, ["VERIFY_EMAIL", "RESET_PASSWORD"])));
          await revoke(tx, userId);
        }
        const [updated] = await tx.update(users).set({ ...patch,
          emailVerifiedAt: changed ? null : current.emailVerifiedAt,
        }).where(eq(users.id, userId)).returning();
        await tx
          .delete(signupInvitations)
          .where(sql`lower(${signupInvitations.email}) in (lower(${current.email}), lower(${patch.email}))`);
        return updated;
      });
    }
    return withUserContext(this.db, { userId }, async (tx) => {
      const rows = await tx.update(users).set(patch).where(eq(users.id, userId)).returning();
      return rows[0];
    });
  }

  /** Service-scoped update (token flows: verify email, reset password). */
  async updateService(userId: string, patch: Partial<NewUser>): Promise<UserRow | undefined> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.update(users).set(patch).where(eq(users.id, userId)).returning();
      return rows[0];
    });
  }

  /**
   * Admin metrics aggregate (W6) — cross-tenant counts in a single scan (SERVICE context).
   * Read-only; role-gated at the controller.
   */
  async statsSnapshot(): Promise<{
    total: number;
    new7d: number;
    new30d: number;
    verified: number;
    active: number;
    suspended: number;
    banned: number;
  } & Record<Lowercase<ExamType>, number>> {
    const examCounts = Object.fromEntries(EXAM_TYPES.map((family) => [
      family.toLowerCase(),
      sql<number>`count(*) filter (where ${users.examType} = ${family})::int`,
    ])) as Record<Lowercase<ExamType>, SQL<number>>;
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({
          total: sql<number>`count(*)::int`,
          new7d: sql<number>`count(*) filter (where ${users.createdAt} >= now() - interval '7 days')::int`,
          new30d: sql<number>`count(*) filter (where ${users.createdAt} >= now() - interval '30 days')::int`,
          verified: sql<number>`count(*) filter (where ${users.emailVerifiedAt} is not null)::int`,
          active: sql<number>`count(*) filter (where ${users.status} = 'ACTIVE')::int`,
          suspended: sql<number>`count(*) filter (where ${users.status} = 'SUSPENDED')::int`,
          banned: sql<number>`count(*) filter (where ${users.status} = 'BANNED')::int`,
          ...examCounts,
        })
        .from(users);
      return rows[0]!;
    });
  }

  /**
   * KVKK erasure of the identity row (identity owns this table — admin/account orchestrators call
   * through the service, never write `users` directly). Returns the pre-scrub PII for the audit
   * trail plus the avatar key so the caller can drop the object from storage.
   * Idempotent: re-running on an already-scrubbed row just rewrites the same values.
   */
  async anonymizeAccount(
    id: string,
    status: string,
  ): Promise<
    | {
        before: Record<string, unknown>;
        after: Record<string, unknown>;
        avatarStorageKey: string | null;
        /** Apple grant to revoke once the scrub has landed (App Store account-deletion rule). */
        appleGrant: { refreshToken: string; clientId: string } | null;
      }
    | undefined
  > {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx
        .select({
          email: users.email,
          displayName: users.displayName,
          username: users.username,
          status: users.status,
          avatarStorageKey: users.avatarStorageKey,
        })
        .from(users)
        .where(eq(users.id, id))
        .for("update")
        .limit(1);
      const current = rows[0];
      if (!current) return undefined;

      const after = {
        email: `deleted+${id}@anonymized.local`,
        displayName: "Silinmiş Kullanıcı",
        username: null,
        status,
      };
      await tx
        .update(users)
        .set({
          ...after,
          examType: null,
          examDate: null,
          // Public profile PII (KVKK).
          bio: null,
          website: null,
          avatarStorageKey: null,
          phoneNumber: null,
          phoneVerifiedAt: null,
          erasureStartedAt: null,
        })
        .where(eq(users.id, id));

      await tx.delete(phoneVerifications).where(eq(phoneVerifications.userId, id));
      // Provider identities are PII too (subject + provider email); a fresh sign-in starts over.
      const providerRows = await tx
        .delete(userAuthAccounts)
        .where(eq(userAuthAccounts.userId, id))
        .returning({
          provider: userAuthAccounts.provider,
          refreshToken: userAuthAccounts.refreshToken,
          clientId: userAuthAccounts.clientId,
        });
      const apple = providerRows.find((row) => row.provider === "apple");
      await tx
        .delete(signupInvitations)
        .where(sql`lower(${signupInvitations.email}) = lower(${current.email})`);

      const { avatarStorageKey, ...before } = current;
      return {
        before,
        after,
        avatarStorageKey,
        appleGrant: apple?.refreshToken && apple.clientId
          ? { refreshToken: apple.refreshToken, clientId: apple.clientId }
          : null,
      };
    });
  }
}
