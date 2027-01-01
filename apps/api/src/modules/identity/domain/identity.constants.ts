import { ADMIN_PANEL_ROLES, UserRole } from "@mentor/types";

/** Identity domain constants (tunables come from env config; these are invariants). */

export const EmailTokenType = {
  VERIFY_EMAIL: "VERIFY_EMAIL",
  RESET_PASSWORD: "RESET_PASSWORD",
} as const;
export type EmailTokenType = (typeof EmailTokenType)[keyof typeof EmailTokenType];

export const UserStatus = {
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  BANNED: "BANNED",
  /** Self-service KVKK erasure ("hesabımı sil"). Login is blocked by the `status !== ACTIVE` gate. */
  DELETED: "DELETED",
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

/** Password reset TTL is intentionally not admin-tunable. */
export const RESET_PASSWORD_TTL_MS = 60 * 60 * 1000; // 1h

/**
 * How long a rotated refresh token still works when its answer was lost. It stops working at once
 * when a successor is used, so this only bounds how long an abandoned token can be tried.
 */
export const LOST_REFRESH_RECOVERY_MS = 24 * 60 * 60 * 1000; // 24h

/** Admin panel and STAFF accounts get no recovery: any second use of a token ends the session. */
export function canRecoverLostRefresh(roles: readonly string[]): boolean {
  return !roles.some((role) => role === UserRole.STAFF || ADMIN_PANEL_ROLES.some((admin) => admin === role));
}

/** Name of the httpOnly refresh cookie. */
export const REFRESH_COOKIE = "mentor_web_refresh";
/** Cookie path: only the auth endpoints ever receive the refresh token. */
export const REFRESH_COOKIE_PATH = "/v1/auth";
export const ADMIN_REFRESH_COOKIE = "mentor_admin_refresh";
export const ADMIN_REFRESH_COOKIE_PATH = "/v1/auth/admin";
export const LEGACY_REFRESH_COOKIE = "mentor_refresh";

export const GOOGLE_OAUTH_STATE_COOKIE = "mentor_google_oauth";
export const GOOGLE_OAUTH_COOKIE_PATH = "/v1/auth/google";
export const GOOGLE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

/**
 * Published terms revision recorded with every new account: the `updatedAt` of
 * `kullanim-kosullari` in `apps/web/src/lib/legal.ts`. Change both together.
 */
export const CURRENT_TERMS_VERSION = "2027-01-01";

export const AuthProvider = {
  GOOGLE: "google",
  APPLE: "apple",
} as const;
export type AuthProvider = (typeof AuthProvider)[keyof typeof AuthProvider];

/** JWT payload shape (access token). */
export interface AccessTokenPayload {
  sid: string;
  sub: string;
  roles: string[];
  orgId: string | null;
}
