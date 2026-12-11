import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import { googleMobileAttempts as attempts } from "../../../database/schema-google-mobile";
import type { GoogleMobileOutcome } from "../domain/google-oauth";

@Injectable()
export class GoogleMobileRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(input: typeof attempts.$inferInsert): Promise<void> {
    await withServiceContext(this.db, async (tx) => {
      await tx.insert(attempts).values(input);
    });
  }

  async open(id: string) {
    return withServiceContext(this.db, async (tx) => {
      const [row] = await tx.update(attempts).set({ openedAt: sql`now()` }).where(and(
        eq(attempts.id, id), isNull(attempts.openedAt), gt(attempts.expiresAt, sql`now()`),
      )).returning({ signedState: attempts.signedState, nonce: attempts.nonce });
      return row;
    });
  }

  async claimCallback(id: string, nonce: string): Promise<boolean> {
    return withServiceContext(this.db, async (tx) => {
      const rows = await tx.update(attempts).set({ callbackClaimedAt: sql`now()` }).where(and(
        eq(attempts.id, id), eq(attempts.nonce, nonce), isNotNull(attempts.openedAt),
        isNull(attempts.callbackClaimedAt), gt(attempts.expiresAt, sql`now()`),
      )).returning({ id: attempts.id });
      return rows.length === 1;
    });
  }

  async complete(id: string, outcome: GoogleMobileOutcome): Promise<void> {
    await withServiceContext(this.db, async (tx) => {
      await tx.update(attempts).set({ outcome }).where(and(
        eq(attempts.id, id), isNotNull(attempts.callbackClaimedAt),
        isNull(attempts.outcome), gt(attempts.expiresAt, sql`now()`),
      ));
    });
  }

  async redeem(id: string, verifierHash: string) {
    return withServiceContext(this.db, async (tx) => {
      const [row] = await tx.delete(attempts).where(and(
        eq(attempts.id, id), eq(attempts.verifierHash, verifierHash),
        isNotNull(attempts.outcome), gt(attempts.expiresAt, sql`now()`),
      )).returning({ outcome: attempts.outcome, signedState: attempts.signedState, nonce: attempts.nonce });
      return row;
    });
  }

  async purgeExpired(): Promise<void> {
    await withServiceContext(this.db, async (tx) => {
      await tx.delete(attempts).where(lte(attempts.expiresAt, sql`now()`));
    });
  }
}
