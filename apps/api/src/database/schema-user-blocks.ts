import { sql } from "drizzle-orm";
import { check, index, pgPolicy, pgTable, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./schema";

/**
 * One member blocking another in the community (App Store guideline 1.2). The blocker stops seeing
 * the blocked member's threads and replies: the forum read policies (migration 0144) and the
 * service-context feed queries both skip authors the viewer has blocked.
 */
export const userBlocks = pgTable("user_blocks", {
  blockerId: uuid("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.blockerId, t.blockedId] }),
  index("user_blocks_blocked_idx").on(t.blockedId),
  check("user_blocks_not_self", sql`${t.blockerId} <> ${t.blockedId}`),
  pgPolicy("user_blocks_owner", {
    for: "all",
    using: sql`${t.blockerId}::text = current_setting('app.user_id', true) OR current_setting('app.role', true) = 'SERVICE'`,
    withCheck: sql`${t.blockerId}::text = current_setting('app.user_id', true) OR current_setting('app.role', true) = 'SERVICE'`,
  }),
]).enableRLS();
