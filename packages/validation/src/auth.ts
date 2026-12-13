/**
 * Auth schemas — shared FE+BE (§8 single validation source).
 * Field copy is NOT here: messages are localized by the backend (error pipeline).
 */
import { z } from "zod";
import { EXAM_TYPES, EXAM_VARIANTS } from "@mentor/types";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** Min 8 chars; at least one letter and one digit (pragmatic MVP policy). */
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/[a-zA-Z]/)
  .regex(/[0-9]/);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9_]+$/);

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(64),
  /** Optional at API level for /v1 backward compatibility; web signup requires it. */
  username: usernameSchema.optional(),
  /** KVKK consent is mandatory at signup (roadmap §7/§9). */
  kvkkAccepted: z.literal(true),
  /** Binding terms acceptance, kept separate from the KVKK notice. */
  termsAccepted: z.literal(true),
  /** Self-declared minimum age; no birth date is collected. */
  ageEligibilityConfirmed: z.literal(true),
  /** Cloudflare Turnstile token (enforced when the secret is configured). */
  turnstileToken: z.string().max(2048).optional(),
  /**
   * Who is signing up (APP-089). This is the ONE field a client may use to influence its own roles,
   * and it is safe for a specific reason: COACH on its own opens nothing.
   *
   * Every road to a student's data runs through an invite code, and the code is gated on a verified
   * email plus an ACTIVE registry row that only `POST /v1/mentorship/coach-registration` can write.
   * So this grants a shape, not a power: the coach-shaped onboarding, nav and home surface, which
   * is exactly what a coach forced through the student wizard could not have.
   *
   * Do NOT extend this enum to any role that authorizes something by itself.
   */
  intent: z.enum(["STUDENT", "COACH"]).optional(),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  turnstileToken: z.string().max(2048).optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const studyRoomInviteReturnPathSchema = z
  .string()
  .regex(/^\/(?:masaya-katil|en\/join-room)\?kod=MASA-[0-9A-F]{6}$/);

export const googleOAuthReturnToSchema = z.union([
  z.string().regex(/^\/(?!\/)[a-z0-9/_-]*(?:\?section=phone)?$/i),
  studyRoomInviteReturnPathSchema,
]);

export const googleOAuthStartQuerySchema = z
  .object({
    mode: z.enum(["login", "signup"]).default("login"),
    locale: z.enum(["tr", "en"]).default("tr"),
    returnTo: googleOAuthReturnToSchema.default("/panel"),
    kvkkAccepted: z.enum(["true"]).optional(),
    termsAccepted: z.enum(["true"]).optional(),
    ageEligibilityConfirmed: z.enum(["true"]).optional(),
  })
  .superRefine((value, context) => {
    if (value.mode !== "signup") return;
    for (const field of [
      "kvkkAccepted",
      "termsAccepted",
      "ageEligibilityConfirmed",
    ] as const) {
      if (value[field] !== "true") {
        context.addIssue({ code: "custom", path: [field], message: "required" });
      }
    }
  });
export type GoogleOAuthStartQuery = z.infer<typeof googleOAuthStartQuerySchema>;

const googleMobileLocale = z.enum(["tr", "en"]);

const mobileProviderSignIn = z.object({
  mode: z.enum(["login", "signup"]),
  locale: googleMobileLocale,
  kvkkAccepted: z.boolean().optional(),
  termsAccepted: z.boolean().optional(),
  ageEligibilityConfirmed: z.boolean().optional(),
});

function requireSignupConsents(
  value: z.infer<typeof mobileProviderSignIn>,
  context: z.RefinementCtx,
): void {
  if (value.mode !== "signup") return;
  for (const field of ["kvkkAccepted", "termsAccepted", "ageEligibilityConfirmed"] as const) {
    if (value[field] !== true) context.addIssue({ code: "custom", path: [field], message: "required" });
  }
}

export const googleMobileStartSchema = mobileProviderSignIn.superRefine(requireSignupConsents);
export type GoogleMobileStartInput = z.infer<typeof googleMobileStartSchema>;

/** Native Sign in with Apple (iOS). `nonce` is the raw value; the token carries its SHA-256 hex. */
export const appleMobileSignInSchema = mobileProviderSignIn.extend({
  identityToken: z.string().min(1).max(8192),
  authorizationCode: z.string().min(1).max(1024).optional(),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),
  /** Apple sends the name only on the first authorization. */
  fullName: z.string().trim().max(128).optional(),
}).superRefine(requireSignupConsents);
export type AppleMobileSignInInput = z.infer<typeof appleMobileSignInSchema>;

export const googleMobileBrowserSchema = z.object({ id: z.string().uuid() });
export const googleMobileRedeemSchema = googleMobileBrowserSchema.extend({
  verifier: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export const googleOAuthCallbackQuerySchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(16),
  error: z.string().min(1).max(128).optional(),
});
export type GoogleOAuthCallbackQuery = z.infer<typeof googleOAuthCallbackQuerySchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema, turnstileToken: z.string().max(2048).optional() });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const joinWaitlistSchema = z.object({
  email: emailSchema,
  role: z.enum(["student", "coach"]),
  locale: z.enum(["tr", "en"]),
  turnstileToken: z.string().max(2048).optional(),
});
export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(16),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({ token: z.string().min(16) });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

/** Empty / whitespace-only strings clear the field (→ null); real values are validated. */
const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const updateMeSchema = z
  .object({
    email: emailSchema.optional(),
    displayName: z.string().trim().min(2).max(64).optional(),
    username: usernameSchema.optional(),
    avatarStorageKey: z.string().trim().min(1).max(512).nullable().optional(),
    /** Public profile self-description (community surface); empty clears it. */
    bio: z.preprocess(emptyToNull, z.string().trim().max(200).nullable()).optional(),
    /** Public personal link (http/https); empty clears it. */
    website: z.preprocess(emptyToNull, z.string().trim().url().max(200).nullable()).optional(),
    examType: z.enum(EXAM_TYPES).optional(),
    /**
     * KPSS guide level. Only meaningful with `examType: "KPSS"`; the service clears it for any
     * other family rather than trusting the client to keep the pair consistent.
     */
    examVariant: z
      .enum(EXAM_VARIANTS)
      .nullable()
      .optional(),
    /** ISO date (yyyy-mm-dd) of the target exam — must be a real calendar date. */
    examDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((s) => !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime()) && s === new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10))
      .optional(),
    /** Daily focus goal in whole minutes; null clears the goal. */
    dailyFocusGoalMinutes: z
      .number()
      .int()
      .min(10)
      .max(600)
      .nullable()
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "empty" });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export const avatarUploadUrlSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png"]),
});
export type AvatarUploadUrlInput = z.infer<typeof avatarUploadUrlSchema>;
