import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import { users } from "../../../database/schema";
import { userBlocks } from "../../../database/schema-user-blocks";

export interface BlockedUserRow {
  userId: string;
  displayName: string;
  username: string | null;
  avatarStorageKey: string | null;
}

/** The viewer's own block list. SERVICE context like bookmarks: every query is scoped to `blockerId` (the caller), and the join reads other members' public names. */
@Injectable()
export class ForumBlockRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Idempotent. Throws the FK violation (23503) when `blockedId` is not a user. */
  async add(blockerId: string, blockedId: string): Promise<void> {
    await withServiceContext(this.db, (tx) =>
      tx.insert(userBlocks).values({ blockerId, blockedId }).onConflictDoNothing(),
    );
  }

  async remove(blockerId: string, blockedId: string): Promise<void> {
    await withServiceContext(this.db, (tx) =>
      tx.delete(userBlocks).where(and(eq(userBlocks.blockerId, blockerId), eq(userBlocks.blockedId, blockedId))),
    );
  }

  /** Newest block first. ponytail: no paging; a member blocks a handful of people, add a cursor if lists grow. */
  async list(blockerId: string): Promise<BlockedUserRow[]> {
    return withServiceContext(this.db, (tx) =>
      tx
        .select({
          userId: users.id,
          displayName: sql<string>`coalesce(${users.displayName}, '')`,
          username: users.username,
          avatarStorageKey: users.avatarStorageKey,
        })
        .from(userBlocks)
        .innerJoin(users, eq(users.id, userBlocks.blockedId))
        .where(eq(userBlocks.blockerId, blockerId))
        .orderBy(desc(userBlocks.createdAt))
        .limit(200),
    );
  }
}
