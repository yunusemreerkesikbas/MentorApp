/** Public capabilities only; per-user authorization and entitlement remain server-side. */
export const APP_AVAILABILITY_KEYS = [
  "aiCoach", "coachPurchases", "coachRegistration", "coachSignup", "economy", "forum", "humanCoaching", "invites", "social",
  "signupWaitlist", "studentPurchases", "studentSignup", "studyRooms",
] as const;

export type AppAvailabilityDto = Record<(typeof APP_AVAILABILITY_KEYS)[number], boolean>;

/** Oldest store build number each platform still supports; 0 supports all. Only the mobile app reads it. */
export interface MinimumBuildDto {
  ios: number;
  android: number;
}

/** `GET /v1/app/availability`. The web reads only the capabilities above. */
export type PublicAppAvailabilityDto = AppAvailabilityDto & { minimumBuild: MinimumBuildDto };
