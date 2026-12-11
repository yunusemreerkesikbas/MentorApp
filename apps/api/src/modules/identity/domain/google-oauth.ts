export interface GoogleOAuthProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
}

export type GoogleMobileOutcome =
  | { profile: GoogleOAuthProfile }
  | { cancelled: true }
  | { code: string; httpStatus: number };
