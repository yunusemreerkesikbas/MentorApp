import { MODEL_PRICING_MICROS_PER_TOKEN } from "./ai-model-pricing";
import { z } from "zod";
import { googleAdUnitPathSchema } from "@mentor/validation";
import { validateProductionSecurity } from "./env-production-locks";
import { isLocalDisplayTestAllowed } from "./local-display-test";
import { validateStorageAccess } from "./env-storage-locks";

/**
 * Environment variable schema (§8/§10).
 *
 * `DATABASE_URL` is REQUIRED (fail-fast — the app cannot function without it). Other external
 * service keys stay optional until the relevant module is built; each adapter enforces its own
 * at runtime. All keys: .env.example + docs/integrations.md.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /**
   * Which deployment this is. Staging runs NODE_ENV=production like prod, so this is the only
   * thing that tells them apart. Unset, it follows NODE_ENV (see isDevToolingAllowed).
   */
  APP_ENV: z.enum(["development", "staging", "production"]).optional(),
  PORT: z.coerce.number().int().positive().default(3001),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_APP_URL: z.string().url().default("http://localhost:3002"),
  /** disabled closes all admin HTTP access; it never permits admin without Access. */
  ADMIN_ACCESS_MODE: z.enum(["cloudflare", "disabled"]).default("cloudflare"),

  // Comma-separated allowed CORS origins. Required HTTPS origins in production.
  CORS_ORIGINS: z.string().optional(),

  // DB — Postgres (local docker / Neon). Required: the app cannot function without it (fail-fast).
  DATABASE_URL: z.string().url(),
  /** Optional legacy deployment value; required/validated by migration tooling, not runtime. */
  DATABASE_MIGRATION_URL: z.string().url().optional(),

  // Auth — own JWT (§8). Required since W0 identity (fail-fast).
  JWT_ACCESS_SECRET: z.string().min(32),
  /** Independent HMAC key for durable auth counters; never reuse a JWT or edge secret. */
  AUTH_RATE_LIMIT_SECRET: z.string().min(32),
  /** Cloudflare overwrites x-mentor-origin-secret on requests to the API. */
  EDGE_ORIGIN_SECRET: z.string().min(32).optional(),
  /** Access token TTL in seconds (short-lived; client silently refreshes). */
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  /** Refresh token TTL in seconds (opaque token, httpOnly cookie). */
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(2_592_000),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().url().optional(),
  /** Comma-separated iOS bundle ids accepted as Sign in with Apple token audiences. Empty = off. */
  APPLE_SIGN_IN_CLIENT_IDS: z.string().optional(),
  /** Sign in with Apple key (.p8) for the code exchange + token revoke on account deletion. */
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_SIGN_IN_KEY_ID: z.string().optional(),
  APPLE_SIGN_IN_PRIVATE_KEY: z.string().optional(),

  // AI (§8): real providers need their keys; paired `disabled` requires none and rejects all calls.
  // `fake` is the dev/test default. Gotcha: switching AI_PROVIDER changes
  // the embedding model too → run POST /v1/admin/ai/reembed once (query/article vectors must match).
  AI_PROVIDER: z.enum(["disabled", "fake", "openai", "gemini"]).default("fake"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  EDITORIAL_EMBEDDINGS_ENABLED: z.enum(["true", "false"]).default("false"),
  OPENAI_EMBED_MODEL: z.string().default("text-embedding-3-small"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  /** Must support outputDimensionality=1536 (pgvector column size). */
  GEMINI_EMBED_MODEL: z.string().default("gemini-embedding-001"),
  VISION_PROVIDER: z.enum(["disabled", "fake", "gemini", "openai"]).default("fake"),
  STORAGE_PROVIDER: z.enum(["fake", "r2"]).default("fake"),
  STORAGE_ACCESS_MODE: z.enum(["direct", "bounded"]).default("direct"),
  MEDIA_READ_SECRET: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().url().optional(),

  // Payments (§7) — disabled is the safe pre-iyzico production mode; fake stays dev/test-only.
  PAYMENTS_PROVIDER: z.enum(["disabled", "fake", "iyzico"]).default("fake"),
  /**
   * HMAC secret for the fake provider's webhook signature (dev/test simulation). Required
   * only when PAYMENTS_PROVIDER=fake (enforced in the lock below); iyzico signs with IYZICO_SECRET_KEY.
   */
  PAYMENTS_WEBHOOK_SECRET: z.string().min(16).optional(),
  IYZICO_API_KEY: z.string().optional(),
  IYZICO_SECRET_KEY: z.string().optional(),
  IYZICO_BASE_URL: z.string().url().default("https://sandbox-api.iyzipay.com"),

  // Store purchases through RevenueCat (APP-142 Faz 5). Unset keys = the store sync is off.
  /** RevenueCat secret API key (REST `GET /v1/subscribers`). Server-only, never in the app. */
  REVENUECAT_SECRET_API_KEY: z.string().trim().min(8).optional(),
  /** The exact `Authorization` value set on the RevenueCat webhook integration. */
  REVENUECAT_WEBHOOK_AUTH: z.string().trim().min(16).optional(),
  REVENUECAT_ENTITLEMENT_ID: z.string().trim().min(1).default("premium"),
  REVENUECAT_API_BASE_URL: z.string().url().default("https://api.revenuecat.com"),

  // Cloudflare (§8): R2 + Turnstile
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().optional(),
  R2_PRIVATE_BUCKET: z.string().optional(),
  R2_JURISDICTION: z.enum(["auto", "eu"]).default("auto"),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  TURNSTILE_EXPECTED_HOSTNAME: z.string().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/).optional(),
  TURNSTILE_EXPECTED_ACTION: z.string().regex(/^[A-Za-z0-9_-]{1,32}$/).default("signup"),
  TURNSTILE_VERIFY_TIMEOUT_MS: z.coerce.number().int().min(100).max(15_000).default(5_000),
  /** Native mobile bot-protection mode when bypassing browser Turnstile (rate_limit_only | enforced). */
  FIREBASE_APP_CHECK_PROJECT_ID: z.string().min(1).optional(),
  FIREBASE_APP_CHECK_IOS_APP_ID: z.string().regex(/^1:\d+:ios:[a-f0-9]+$/i).optional(),
  FIREBASE_APP_CHECK_ANDROID_APP_ID: z.string().regex(/^1:\d+:android:[a-f0-9]+$/i).optional(),
  MOBILE_ATTESTATION_MODE: z.enum(["rate_limit_only", "enforced"]).default("rate_limit_only"),
  /** Cloudflare Access issuer and application audience protecting /v1/admin/**. */
  CLOUDFLARE_ACCESS_TEAM_DOMAIN: z.string().url().optional(),
  CLOUDFLARE_ACCESS_AUD: z.string().min(8).max(256).optional(),

  // Email — Resend. Production must use a verified sender and never console delivery.
  RESEND_API_KEY: z.string().trim().optional(),
  RESEND_FROM: z.string().trim().email().optional(),

  // OTP transport is disabled until Netgsm and its IP/sender restrictions are configured.
  SMS_PROVIDER: z.enum(["disabled", "netgsm"]).default("disabled"),
  NETGSM_USERCODE: z.string().optional(),
  NETGSM_API_PASSWORD: z.string().optional(),
  NETGSM_MSGHEADER: z.string().max(11).optional(),
  PHONE_OTP_SECRET: z.string().min(32).optional(),
  /** Keep stable for the 12-month trial retention window; rotation needs a migration. */
  PHONE_FINGERPRINT_SECRET: z.string().min(32).optional(),

  // Internal cron (Render Cron → HTTP)
  CRON_SECRET: z.string().min(32).optional(),

  // Web Push (VAPID)
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),

  // Mobile Native Push (Expo Push Service — optional access token for Enhanced Push Security)
  EXPO_ACCESS_TOKEN: z.string().trim().optional(),

  // Error monitoring — Sentry (§8)
  SENTRY_DSN: z.string().url().optional(),

  // Google Ad Manager — public inventory paths, never credentials.
  GAM_KNOWLEDGE_ARTICLE_END_AD_UNIT: googleAdUnitPathSchema.refine((value) => value.length > 0).optional(),
  GAM_DASHBOARD_REWARDED_COIN_AD_UNIT: googleAdUnitPathSchema.refine((value) => value.length > 0).optional(),
  ADMOB_REWARDED_AD_UNIT_IDS: z.string().regex(/^(?:[^,\s]+(?:,[^,\s]+)*)?$/).optional(),
  ADS_LOCAL_TEST_ENABLED: z.enum(["false", "true"]).default("false"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Whether this deployment may run dev tooling: the admin "dev" switches and console email, which
 * print verification/reset links to stdout. Unset APP_ENV follows NODE_ENV, so a production build
 * that forgets it stays locked (fail-safe); staging opts in with APP_ENV=staging.
 */
export function isDevToolingAllowed(env: Pick<Env, "NODE_ENV" | "APP_ENV">): boolean {
  const appEnv = env.APP_ENV ?? (env.NODE_ENV === "production" ? "production" : "development");
  return appEnv !== "production";
}

/** Cross-field locks that single-field rules can't express. */
const envSchemaWithLocks = envSchema.superRefine((env, ctx) => {
  for (const [provider, key] of [["openai", "OPENAI_MODEL"], ["gemini", "GEMINI_MODEL"]] as const) {
    if (env.AI_PROVIDER !== provider && env.VISION_PROVIDER !== provider) continue;
    const price = Object.hasOwn(MODEL_PRICING_MICROS_PER_TOKEN, env[key]) && MODEL_PRICING_MICROS_PER_TOKEN[env[key]];
    if (!price || price.input <= 0 || price.output <= 0) {
      ctx.addIssue({ code: "custom", path: [key], message: "An active provider requires a model with configured positive pricing." });
    }
  }
  if (env.MOBILE_ATTESTATION_MODE === "enforced" &&
      !(env.FIREBASE_APP_CHECK_PROJECT_ID && env.FIREBASE_APP_CHECK_IOS_APP_ID && env.FIREBASE_APP_CHECK_ANDROID_APP_ID)) {
    ctx.addIssue({ code: "custom", path: ["MOBILE_ATTESTATION_MODE"], message: "Enforcement requires the Firebase project and both registered App Check app IDs." });
  }
  validateProductionSecurity(env, ctx);
  validateStorageAccess(env, ctx);
  if ((env.AI_PROVIDER === "disabled") !== (env.VISION_PROVIDER === "disabled")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["AI_PROVIDER"],
      message: "AI_PROVIDER and VISION_PROVIDER must be disabled together." });
  }
  if (env.ADS_LOCAL_TEST_ENABLED === "true" && !isLocalDisplayTestAllowed(env)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ADS_LOCAL_TEST_ENABLED"],
      message: "ADS_LOCAL_TEST_ENABLED requires development NODE_ENV/APP_ENV and an HTTP loopback APP_URL." });
  }
  if (env.SMS_PROVIDER === "netgsm" &&
      (!env.NETGSM_USERCODE?.trim() || !env.NETGSM_API_PASSWORD?.trim() || !env.NETGSM_MSGHEADER?.trim() ||
       !env.PHONE_OTP_SECRET || !env.PHONE_FINGERPRINT_SECRET)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["SMS_PROVIDER"],
      message: "Netgsm credentials, sender, and both phone secrets are required when SMS_PROVIDER=netgsm." });
  }
  if (env.SMS_PROVIDER === "netgsm" && (env.NETGSM_MSGHEADER?.trim().length ?? 0) < 3) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["NETGSM_MSGHEADER"],
      message: "Netgsm sender header must contain 3 to 11 characters." });
  }
  if (env.PHONE_OTP_SECRET && env.PHONE_OTP_SECRET === env.PHONE_FINGERPRINT_SECRET) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["PHONE_FINGERPRINT_SECRET"],
      message: "Phone OTP and fingerprint secrets must be different." });
  }
  // Production safety lock: the fake payments provider must never reach production.
  if (env.NODE_ENV === "production" && env.PAYMENTS_PROVIDER === "fake") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["PAYMENTS_PROVIDER"],
      message: "PAYMENTS_PROVIDER=fake is forbidden in production — use disabled or iyzico.",
    });
  }
  if (env.PAYMENTS_PROVIDER === "iyzico" && (!env.IYZICO_API_KEY || !env.IYZICO_SECRET_KEY)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["IYZICO_API_KEY"],
      message: "IYZICO_API_KEY/IYZICO_SECRET_KEY are required when PAYMENTS_PROVIDER=iyzico.",
    });
  }
  // The fake provider signs/verifies webhooks with this HMAC secret — required in that mode.
  if (env.PAYMENTS_PROVIDER === "fake" && !env.PAYMENTS_WEBHOOK_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["PAYMENTS_WEBHOOK_SECRET"],
      message: "PAYMENTS_WEBHOOK_SECRET is required when PAYMENTS_PROVIDER=fake.",
    });
  }
  // Fake AI is test/dev infrastructure. Production may select paired disabled adapters instead.
  if (env.NODE_ENV === "production" && env.AI_PROVIDER === "fake") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["AI_PROVIDER"],
      message: "AI_PROVIDER=fake is forbidden in production — configure a real provider.",
    });
  }
  // Real adapters require their key; disabled mode never selects or invokes them.
  if (env.AI_PROVIDER === "openai" && !env.OPENAI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["OPENAI_API_KEY"],
      message: "OPENAI_API_KEY is required when AI_PROVIDER=openai.",
    });
  }
  if (env.AI_PROVIDER === "gemini" && !env.GEMINI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["GEMINI_API_KEY"],
      message: "GEMINI_API_KEY is required when AI_PROVIDER=gemini.",
    });
  }
  const googleVars = [
    env.GOOGLE_OAUTH_CLIENT_ID,
    env.GOOGLE_OAUTH_CLIENT_SECRET,
    env.GOOGLE_OAUTH_REDIRECT_URI,
  ].filter(Boolean);
  if (googleVars.length > 0 && googleVars.length < 3) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["GOOGLE_OAUTH_CLIENT_ID"],
      message:
        "GOOGLE_OAUTH_CLIENT_ID/GOOGLE_OAUTH_CLIENT_SECRET/GOOGLE_OAUTH_REDIRECT_URI must be configured together.",
    });
  }
  const appleKeyVars = [env.APPLE_TEAM_ID, env.APPLE_SIGN_IN_KEY_ID, env.APPLE_SIGN_IN_PRIVATE_KEY].filter(Boolean);
  if (appleKeyVars.length > 0 && appleKeyVars.length < 3) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["APPLE_SIGN_IN_KEY_ID"],
      message: "APPLE_TEAM_ID/APPLE_SIGN_IN_KEY_ID/APPLE_SIGN_IN_PRIVATE_KEY must be configured together.",
    });
  }
  // App Store rule: an Apple sign-in must be revocable when the account is deleted.
  if (env.NODE_ENV === "production" && env.APPLE_SIGN_IN_CLIENT_IDS && appleKeyVars.length < 3) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["APPLE_SIGN_IN_PRIVATE_KEY"],
      message: "Sign in with Apple in production needs APPLE_TEAM_ID/APPLE_SIGN_IN_KEY_ID/APPLE_SIGN_IN_PRIVATE_KEY.",
    });
  }
  if (env.VISION_PROVIDER === "gemini" && !env.GEMINI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["GEMINI_API_KEY"],
      message: "GEMINI_API_KEY is required when VISION_PROVIDER=gemini.",
    });
  }
  if (env.VISION_PROVIDER === "openai" && !env.OPENAI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["OPENAI_API_KEY"],
      message: "OPENAI_API_KEY is required when VISION_PROVIDER=openai.",
    });
  }
  if (env.STORAGE_PROVIDER === "r2") {
    if (
      !env.R2_ACCOUNT_ID ||
      !env.R2_ACCESS_KEY_ID ||
      !env.R2_SECRET_ACCESS_KEY ||
      !env.R2_PUBLIC_BUCKET ||
      !env.R2_PRIVATE_BUCKET ||
      !env.R2_PUBLIC_BASE_URL
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["R2_PUBLIC_BUCKET"],
        message:
          "R2 credentials, public/private buckets, and R2_PUBLIC_BASE_URL are required when STORAGE_PROVIDER=r2.",
      });
    }
  }
  if (env.NODE_ENV === "production" && env.VISION_PROVIDER === "fake") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["VISION_PROVIDER"],
      message: "VISION_PROVIDER=fake is forbidden in production — configure gemini.",
    });
  }
  if (env.NODE_ENV === "production" && env.STORAGE_PROVIDER === "fake") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["STORAGE_PROVIDER"],
      message: "STORAGE_PROVIDER=fake is forbidden in production — configure r2.",
    });
  }
  if (env.NODE_ENV === "production" && !env.CRON_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["CRON_SECRET"],
      message: "CRON_SECRET is required in production (Render Cron auth).",
    });
  }
  if (env.NODE_ENV === "production" && !env.RESEND_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["RESEND_API_KEY"],
      message: "RESEND_API_KEY is required in production.",
    });
  }
  if (env.NODE_ENV === "production" && !env.RESEND_FROM) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["RESEND_FROM"],
      message: "RESEND_FROM must be a verified sender in production.",
    });
  }
});

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchemaWithLocks.safeParse(config);
  if (!parsed.success) {
    // Zod enum diagnostics include the received value, which can itself be a secret.
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.code === "custom" ? issue.message : issue.code}`);
    throw new Error(`Invalid environment variables:\n${issues.join("\n")}`);
  }
  return parsed.data;
}
