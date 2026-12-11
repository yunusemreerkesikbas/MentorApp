import { sql } from "drizzle-orm";
import { index, jsonb, pgPolicy, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GoogleMobileOutcome } from "../modules/identity/domain/google-oauth";

/** Short-lived transfer from the OAuth browser to the app that initiated the attempt. */
export const googleMobileAttempts = pgTable("google_mobile_attempts", {
  id: uuid("id").primaryKey(),
  verifierHash: text("verifier_hash").notNull(),
  nonce: text("nonce").notNull(),
  signedState: text("signed_state").notNull(),
  outcome: jsonb("outcome").$type<GoogleMobileOutcome>(),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  callbackClaimedAt: timestamp("callback_claimed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [
  index("google_mobile_attempts_expiry_idx").on(table.expiresAt),
  pgPolicy("google_mobile_attempts_service", {
    for: "all",
    using: sql`current_setting('app.role', true) = 'SERVICE'`,
    withCheck: sql`current_setting('app.role', true) = 'SERVICE'`,
  }),
]).enableRLS();
