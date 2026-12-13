import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../src/database/drizzle";
import { withServiceContext } from "../src/database/rls";
import { refreshTokens, users } from "../src/database/schema";
import { AuthSessionRepository } from "../src/modules/identity/infrastructure/auth-session.repository";
import { hashToken } from "../src/modules/identity/application/token.service";

describe("refresh after a lost rotation answer (Postgres)", () => {
  let pool: Pool;
  let db: Database;
  let sessions: AuthSessionRepository;
  const userIds: string[] = [];

  beforeAll(() => {
    pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test", max: 5 });
    db = createDatabase(pool);
    sessions = new AuthSessionRepository(db);
  });

  afterAll(async () => {
    await withServiceContext(db, async (tx) => {
      for (const id of userIds) await tx.delete(users).where(eq(users.id, id));
    });
    await pool.end();
  });

  const newRefresh = () => ({ tokenHash: hashToken(randomUUID()), expiresAt: new Date(Date.now() + 86400_000) });

  async function signIn(roles = ["STUDENT"]) {
    const id = randomUUID(); userIds.push(id);
    await withServiceContext(db, (tx) => tx.insert(users).values({
      id, roles, email: `recovery-${id}@test.local`, passwordHash: "hash", displayName: "Recovery fixture", kvkkAcceptedAt: new Date(),
    }));
    const sid = randomUUID();
    const stored = newRefresh();
    await sessions.create(id, sid, stored);
    return { id, sid, stored };
  }

  it("keeps the session when the rotated token never reached the client", async () => {
    const { sid, stored } = await signIn();
    // The server rotated, but the answer was lost: the client still holds `stored`.
    expect(await sessions.rotate(stored.tokenHash, newRefresh())).not.toBeNull();

    const retried = newRefresh();
    expect(await sessions.rotate(stored.tokenHash, retried)).toMatchObject({ sessionId: sid });
    expect(await sessions.rotate(retried.tokenHash, newRefresh())).toMatchObject({ sessionId: sid });
  });

  const rotatedAgo = (tokenHash: string, ms: number) => withServiceContext(db, (tx) => tx.update(refreshTokens)
    .set({ revokedAt: new Date(Date.now() - ms) }).where(eq(refreshTokens.tokenHash, tokenHash)));

  async function expectFamilyDead(sid: string, liveTokenHash: string) {
    expect(await sessions.findActive(sid)).toBeNull();
    expect(await sessions.rotate(liveTokenHash, newRefresh())).toBeNull();
  }

  it("survives several lost answers in a row", async () => {
    const { sid, stored } = await signIn();
    for (let lost = 0; lost < 4; lost++) {
      expect(await sessions.rotate(stored.tokenHash, newRefresh())).toMatchObject({ sessionId: sid });
    }
    expect(await sessions.findActive(sid)).not.toBeNull();
  });

  it("revokes the family when the old token returns after its successor was used", async () => {
    const { sid, stored } = await signIn();
    const second = newRefresh(); const third = newRefresh();
    await sessions.rotate(stored.tokenHash, second);
    await sessions.rotate(second.tokenHash, third);
    expect(await sessions.rotate(stored.tokenHash, newRefresh())).toBeNull();
    await expectFamilyDead(sid, third.tokenHash);
  });

  it("revokes the family once both holders of a recovered token have used it", async () => {
    const { sid, stored } = await signIn();
    const owner = newRefresh(); const thief = newRefresh(); const thiefNext = newRefresh();
    await sessions.rotate(stored.tokenHash, owner);
    expect(await sessions.rotate(stored.tokenHash, thief)).not.toBeNull();
    expect(await sessions.rotate(thief.tokenHash, thiefNext)).not.toBeNull();
    expect(await sessions.rotate(owner.tokenHash, newRefresh())).toBeNull();
    await expectFamilyDead(sid, thiefNext.tokenHash);
  });

  it("recovers for 24 hours after the rotation and treats a later return as reuse", async () => {
    const inside = await signIn();
    await sessions.rotate(inside.stored.tokenHash, newRefresh());
    await rotatedAgo(inside.stored.tokenHash, 24 * 3600_000 - 60_000);
    expect(await sessions.rotate(inside.stored.tokenHash, newRefresh())).not.toBeNull();

    const outside = await signIn();
    const successor = newRefresh();
    await sessions.rotate(outside.stored.tokenHash, successor);
    await rotatedAgo(outside.stored.tokenHash, 24 * 3600_000 + 60_000);
    expect(await sessions.rotate(outside.stored.tokenHash, newRefresh())).toBeNull();
    await expectFamilyDead(outside.sid, successor.tokenHash);
  });

  it.each(["SUPER_ADMIN", "STAFF"])("keeps the strict rule for admin panel accounts (%s)", async (role) => {
    const { sid, stored } = await signIn(["STUDENT", role]);
    const successor = newRefresh();
    expect(await sessions.rotate(stored.tokenHash, successor)).not.toBeNull();
    expect(await sessions.rotate(stored.tokenHash, newRefresh())).toBeNull();
    await expectFamilyDead(sid, successor.tokenHash);
  });

  it("never recovers a signed-out session", async () => {
    const { sid, stored } = await signIn();
    await sessions.rotate(stored.tokenHash, newRefresh());
    await sessions.revokeByTokenHash(stored.tokenHash);
    expect(await sessions.rotate(stored.tokenHash, newRefresh())).toBeNull();
    expect(await sessions.findActive(sid)).toBeNull();
  });

  it("lets concurrent refreshes all succeed, and whichever answer the client kept continues the session", async () => {
    for (const kept of [0, 1, 2]) {
      const { sid, stored } = await signIn();
      const answers = [newRefresh(), newRefresh(), newRefresh()];
      const results = await Promise.all(answers.map((next) => sessions.rotate(stored.tokenHash, next)));
      expect(results.every(Boolean)).toBe(true);
      const next = newRefresh();
      expect(await sessions.rotate(answers[kept]!.tokenHash, next)).toMatchObject({ sessionId: sid });
      expect(await sessions.rotate(next.tokenHash, newRefresh())).toMatchObject({ sessionId: sid });
    }
  });

  it("lets only one of two answers win when both are used at the same time", async () => {
    const { sid, stored } = await signIn();
    const a = newRefresh(); const b = newRefresh();
    await sessions.rotate(stored.tokenHash, a);
    await sessions.rotate(stored.tokenHash, b);
    const results = await Promise.all([a, b].map((token) => sessions.rotate(token.tokenHash, newRefresh())));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await sessions.findActive(sid)).toBeNull();
  });
});
