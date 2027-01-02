export interface GoogleOAuthProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  /** Google itself hosts the mailbox (gmail.com or a Workspace domain). Absent on older attempts. */
  emailAuthoritative?: boolean;
  displayName: string;
}

export type GoogleMobileOutcome =
  | { profile: GoogleOAuthProfile }
  | { cancelled: true }
  | { code: string; httpStatus: number };
