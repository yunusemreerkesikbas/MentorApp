import { z } from "zod";
import { googleAdUnitPathSchema } from "@mentor/validation";

/**
 * Config registry catalog (§9, engineering-principles §2/§8).
 *
 * The catalog is the single source of truth for tunable, admin-editable values + feature flags.
 * Each key declares its Zod schema (validation + bounds), default, category, UI type, sensitivity,
 * and description. The DB (`config_overrides`) only stores admin overrides; the effective value is
 * `override ?? default`. Admins cannot invent keys — only keys defined here are editable.
 *
 * YAGNI: seed only keys with a real purpose now. Other modules (economy, moderation, …) append
 * their own keys here when their slice lands.
 *
 * GUARDRAIL: NEVER put secrets here (API keys, tokens, passwords). Config values are stored in
 * plaintext in `config_overrides` AND written to the admin audit trail (before/after). Secrets live
 * only in env (`config/env.validation.ts`). This registry is for non-secret business config + flags.
 *
 * SCOPE: this is GLOBAL platform config (by design). Per-org/B2B overrides belong in
 * `organizations.settings` (already org-ready, §4 #7) — not here; `config_overrides` has no org_id.
 */
export const ConfigCategory = {
  FEATURE_FLAGS: "feature-flags",
  ECONOMY: "economy",
  AI: "ai",
  COACHING: "coaching",
  IDENTITY: "identity",
  NOTIFICATIONS: "notifications",
  FORUM: "forum",
  ADS: "ads",
  PROMOTIONS: "promotions",
  MENTORSHIP: "mentorship",
  DEV: "dev",
} as const;

export const ConfigValueType = {
  BOOLEAN: "boolean",
  NUMBER: "number",
  STRING: "string",
} as const;
export type ConfigValueType =
  (typeof ConfigValueType)[keyof typeof ConfigValueType];

/** `T` is the schema output, so `config.get()` stays typed for helper-built entries. */
export interface ConfigEntryDef<T = unknown> {
  category: string;
  /** UI hint so the admin panel renders the right control. */
  type: ConfigValueType;
  schema: z.ZodType<T>;
  default: unknown;
  /** Sensitive (money/coin/commission) → bounds + extra confirmation in the UI. */
  sensitive: boolean;
  description: string;
  /**
   * Dev tooling switch, boolean only. Outside dev tooling (`isDevToolingAllowed`, i.e. production)
   * the registry leaves it out of the admin list, refuses writes and reads it as false, whatever
   * `config_overrides` holds.
   */
  devOnly?: true;
}

const flag = (def: boolean, description: string): ConfigEntryDef<boolean> => ({
  category: ConfigCategory.FEATURE_FLAGS,
  type: ConfigValueType.BOOLEAN,
  schema: z.boolean(),
  default: def,
  sensitive: false,
  description,
});

const economyCount = (
  def: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.ECONOMY,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(0).max(max),
  default: def,
  sensitive: true, // economy values (caps/thresholds) → bounds + audit (§9)
  description,
});

/** Like economyCount but min 1 — quest targets of 0 would auto-complete. */
const economyTarget = (
  def: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.ECONOMY,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(1).max(max),
  default: def,
  sensitive: true,
  description,
});

const aiCount = (
  def: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.AI,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(0).max(max),
  default: def,
  sensitive: true, // cost-bearing AI limits → bounds + audit (§7)
  description,
});

const aiPositiveCount = (
  def: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.AI,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(1).max(max),
  default: def,
  sensitive: true,
  description,
});

const identityCount = (
  def: number,
  max: number,
  description: string,
  sensitive = false,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.IDENTITY,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(0).max(max),
  default: def,
  sensitive,
  description,
});

const authCount = (def: number, max: number, description: string): ConfigEntryDef<number> => ({
  ...identityCount(def, max, description, true), schema: z.number().int().min(1).max(max),
});

const notificationCount = (
  def: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.NOTIFICATIONS,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(1).max(max),
  default: def,
  sensitive: false,
  description,
});

const coachingCount = (
  def: number,
  min: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.COACHING,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: false,
  description,
});

const coachingFlag = (def: boolean, description: string): ConfigEntryDef<boolean> => ({
  category: ConfigCategory.COACHING,
  type: ConfigValueType.BOOLEAN,
  schema: z.boolean(),
  default: def,
  sensitive: false,
  description,
});

const mentorshipFlag = (def: boolean, description: string): ConfigEntryDef<boolean> => ({
  category: ConfigCategory.MENTORSHIP,
  type: ConfigValueType.BOOLEAN,
  schema: z.boolean(),
  default: def,
  sensitive: false,
  description,
});

const mentorshipRatio = (def: number, description: string): ConfigEntryDef<number> => ({
  category: ConfigCategory.MENTORSHIP,
  type: ConfigValueType.NUMBER,
  schema: z.number().min(0).max(1),
  default: def,
  sensitive: false,
  description,
});

/**
 * Like {@link mentorshipCount} but flagged sensitive: bounds + audit (§7, backend.md).
 *
 * For the mentorship knobs that spend money rather than shape behaviour — a seat is real LLM
 * budget handed to somebody who is not paying for it, so raising it should read as a financial
 * change in the admin UI, not a preference.
 */
const mentorshipCostCount = (
  def: number,
  min: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.MENTORSHIP,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: true,
  description,
});

const mentorshipCount = (
  def: number,
  min: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.MENTORSHIP,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: false,
  description,
});

const forumCount = (def: number, min: number, max: number, description: string): ConfigEntryDef<number> => ({
  category: ConfigCategory.FORUM,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: false,
  description,
});

const adsFlag = (def: boolean, description: string): ConfigEntryDef<boolean> => ({
  category: ConfigCategory.ADS,
  type: ConfigValueType.BOOLEAN,
  schema: z.boolean(),
  default: def,
  sensitive: false,
  description,
});

const adsUnit = (description: string): ConfigEntryDef<string> => ({
  category: ConfigCategory.ADS,
  type: ConfigValueType.STRING,
  schema: googleAdUnitPathSchema,
  default: "",
  sensitive: true,
  description,
});

const adsCount = (def: number, min: number, max: number, description: string): ConfigEntryDef<number> => ({
  category: ConfigCategory.ADS,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: true,
  description,
});

const promotionsFlag = (def: boolean, description: string): ConfigEntryDef<boolean> => ({
  category: ConfigCategory.PROMOTIONS,
  type: ConfigValueType.BOOLEAN,
  schema: z.boolean(),
  default: def,
  sensitive: true,
  description,
});

const promotionsCount = (
  def: number,
  min: number,
  max: number,
  description: string,
): ConfigEntryDef<number> => ({
  category: ConfigCategory.PROMOTIONS,
  type: ConfigValueType.NUMBER,
  schema: z.number().int().min(min).max(max),
  default: def,
  sensitive: true,
  description,
});

export const CONFIG_CATALOG = {
  // First, so staging/dev admins meet it at the top of /config. Production never lists it.
  "dev.email.console_enabled": {
    category: ConfigCategory.DEV,
    type: ConfigValueType.BOOLEAN,
    schema: z.boolean(),
    default: true,
    // Off means real mail to whatever addresses stage holds: the admin UI confirms first.
    sensitive: true,
    devOnly: true,
    description:
      "Staging/dev only: print every email (verification and reset links included) to the API stdout instead of sending it. Off = deliver through Resend like production. Hidden and always off in production.",
  },
  "storage.upload.active_per_user": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1).max(4), default: 1, sensitive: false, description: "Maximum simultaneous upload tickets/streams per user." },
  "storage.upload.daily_bytes": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1048576).max(1073741824), default: 104857600, sensitive: false, description: "Daily UTC upload byte budget per user; failed uploads consume the reserved cap." },
  "storage.upload.ticket_seconds": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(30).max(300), default: 300, sensitive: false, description: "Single-use upload ticket lifetime in seconds." },
  "storage.upload.stream_seconds": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(10).max(120), default: 60, sensitive: false, description: "Maximum duration for an authorized upload stream." },
  "storage.budget.max_stored_bytes": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1).max(524288000), default: 524288000, sensitive: true, description: "Trial-wide stored bytes including unresolved writes; changing the limit never resets usage." },
  "storage.budget.max_class_a": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1).max(10000), default: 10000, sensitive: true, description: "Trial-lifetime Class A allowance across all users; no automatic refill." },
  "storage.budget.max_class_b": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1).max(100000), default: 100000, sensitive: true, description: "Trial-lifetime Class B allowance across all users; no automatic refill." },
  "storage.budget.max_transfer_bytes": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(1).max(1073741824), default: 1073741824, sensitive: true, description: "Trial-lifetime media payload transfer bytes across writes and reads; never refilled or refunded by deletion." },
  "storage.media.read_seconds": { category: "storage", type: ConfigValueType.NUMBER, schema: z.number().int().min(30).max(300), default: 300, sensitive: false, description: "Owner/session-bound media grant lifetime in seconds." },
  // Purchase channels (APP-096) for student plans. Coach seat plans have their own pair under
  // mentorship.seats.*; both resolve per plan in payments/domain/purchase-channel.ts.
  "payments.web.enabled": flag(
    true,
    "Student plans: new web checkouts. Off refuses checkout and hides the web buy button; open subscriptions, renewals, cancel and refunds are untouched.",
  ),
  "payments.mobile.enabled": flag(
    false,
    "Student plans are sold through App Store / Google Play. Keep plans.priceMinor equal to the store price: the web shows the catalog price when it sends buyers to a store. Until the mobile app ships, its only effect is arming payments.web.redirect_to_mobile.",
  ),
  "payments.web.redirect_to_mobile": flag(
    false,
    "While an audience's web checkout is off, show App Store / Google Play buttons on the web instead of 'coming soon'. Only for audiences whose store channel is on (payments.mobile.enabled, mentorship.seats.mobile_billing_enabled).",
  ),
  "promotions.enabled": promotionsFlag(
    false,
    "Global promotions kill-switch — off means every checkout pays the list price.",
  ),
  "promotions.max_percent": promotionsCount(
    50,
    1,
    90,
    "Ceiling on any single discount, percent of list price. Caps FIXED discounts too.",
  ),
  "promotions.max_discount_periods": promotionsCount(
    1,
    1,
    24,
    "How many charges a discount may cover. Keep at 1 until the payment adapter can honour a multi-period intro price; raising it needs no code change.",
  ),
  "ads.enabled": adsFlag(false, "Global advertising kill-switch."),
  "ads.display.enabled": adsFlag(false, "Enable contextual display inventory."),
  "ads.display.allowed_countries": {
    category: ConfigCategory.ADS,
    type: ConfigValueType.STRING,
    schema: z.string().max(256).regex(/^(?:[A-Z]{2}(?:,[A-Z]{2})*)?$/),
    default: "TR",
    sensitive: true,
    description: "Display country allowlist (uppercase comma-separated codes). Empty blocks all display ads; unknown country is always blocked. CMP-required countries remain blocked.",
  },
  "ads.rewarded.enabled": adsFlag(false, "Enable voluntary rewarded advertising."),
  "ads.placement.knowledge_article_end.enabled": adsFlag(
    false,
    "Enable the single contextual slot at the end of a knowledge article.",
  ),
  "ads.placement.dashboard_rewarded_coin.enabled": adsFlag(
    false,
    "Enable the voluntary dashboard Coin reward offer.",
  ),
  "ads.placement.knowledge_article_end.ad_unit_path": adsUnit(
    "Google unit for article-end display. Empty uses GAM_KNOWLEDGE_ARTICLE_END_AD_UNIT; disable the placement to stop serving.",
  ),
  "ads.placement.notebooks_overview.enabled": adsFlag(false, "Enable notebook overview display after inventory and private-page policy review."),
  "ads.placement.notebooks_overview.ad_unit_path": adsUnit("Google unit for notebook overview display. Empty disables delivery."),
  "ads.placement.vision_overview.enabled": adsFlag(false, "Enable vision discovery display after inventory and private-page policy review."),
  "ads.placement.vision_overview.ad_unit_path": adsUnit("Google unit for vision discovery display. Empty disables delivery."),
  "ads.placement.knowledge_index.enabled": adsFlag(false, "Enable one non-sticky ad on a nonempty public blog listing after inventory/content/privacy review."),
  "ads.placement.knowledge_index.ad_unit_path": adsUnit("Google unit for the public blog listing. Empty disables delivery; no environment fallback."),
  "ads.placement.forum_question_end.enabled": adsFlag(false, "Enable reviewed public QA inventory only after Google/content/privacy review."),
  "ads.placement.forum_question_end.ad_unit_path": adsUnit("Google unit for reviewed public QA. Empty disables delivery; no environment fallback."),
  "ads.placement.community_question_end.enabled": adsFlag(false, "Enable one reviewed community question ad after full rendered-context and private-page policy review."),
  "ads.placement.community_announcement_end.enabled": adsFlag(false, "Enable one reviewed public-room announcement detail ad after Google/content/crawling/privacy review."),
  "ads.placement.community_announcement_end.ad_unit_path": adsUnit("Google unit for reviewed announcement details. Empty disables delivery; no environment fallback."),
  "ads.placement.community_overview.enabled": adsFlag(false, "Prepare one non-sticky discovery-home slot. Separate review approval and public context are also required."),
  "ads.placement.community_overview.review_approved": adsFlag(false, "Operational approval after Google inventory/content, authenticated crawling, moderation, privacy and disclosure review. Not automatic policy certification."),
  "ads.placement.community_overview.ad_unit_path": adsUnit("Google unit for discovery home. Empty disables delivery; no environment fallback."),
  "ads.placement.community_question_end.ad_unit_path": adsUnit("Google unit for reviewed authenticated community questions. Empty disables delivery."),
  "ads.rewarded.web.reward_coin": adsCount(25, 1, 500, "Coin for one rewarded ad, all platforms. Outside the global Coin cap; daily_limit is its ceiling."),
  "ads.rewarded.web.daily_limit": adsCount(4, 0, 10, "Rewarded ads per user per Istanbul day, shared across platforms."),
  "ads.rewarded.require_active_day": adsFlag(true, "Rewarded ads open only on a day the user completed a focus session or plan task (the daily +10 Coin rule)."),
  "ads.rewarded.tester_user_ids": {
    category: ConfigCategory.ADS,
    type: ConfigValueType.STRING,
    schema: z.string().max(2000).regex(/^(?:[0-9a-f-]{36}(?:,[0-9a-f-]{36})*)?$/),
    default: "",
    sensitive: true,
    description: "Comma-separated user ids that skip rollout only. Use plain Free test accounts.",
  },
  "ads.rewarded.web.cooldown_seconds": adsCount(0, 0, 86400, "Delay between rewarded ads."),
  "ads.rewarded.web.session_ttl_seconds": adsCount(900, 30, 900, "Reward session lifetime."),
  "ads.rewarded.web.rollout_percent": adsCount(0, 0, 100, "Stable Free-user rollout percentage."),
  "ai.enabled": flag(
    true,
    "Global AI kill-switch (§4/§8) — turn off all AI features.",
  ),
  "economy.enabled": flag(
    false,
    "Gate for the light-economy module (user-facing balance/earning).",
  ),
  "economy.streak_rescue.enabled": flag(false, "Allow Coin purchases of streak freezes."),
  "community.social.enabled": flag(true, "Expose user relations, other-user profiles and social activity signals; personal progress remains available."),
  "community.leaderboard.enabled": flag(false, "Expose XP rankings; personal XP remains available."),
  "forum.enabled": flag(
    false,
    "Gate for the forum/community module (zones, threads, moderation).",
  ),
  "forum.discovery_question_ids": {
    category: ConfigCategory.FORUM,
    type: ConfigValueType.STRING,
    schema: z.string().max(2000).refine((value) => {
      const ids = value.trim() ? value.split(",").map((id) => id.trim()) : [];
      return ids.length <= 50 && ids.every((id) => z.string().uuid().safeParse(id).success);
    }, "Enter up to 50 comma-separated question UUIDs"),
    default: "",
    sensitive: false,
    description: "Moderator-selected question IDs for the public directory and indexing, separated by commas.",
  },
  "community.achievements.enabled": flag(
    false,
    "Expose permanent achievements, celebrations, and achievement notifications.",
  ),
  "forum.coach_bridge.enabled": flag(
    false,
    "Gate for the public-safe community thread to personal AI coach pilot.",
  ),
  "identity.google_oauth.enabled": flag(
    false,
    "Gate for Google sign-in on the public auth screens. Requires GOOGLE_OAUTH_* env vars.",
  ),
  "signup.enabled": flag(
    true,
    "Registration kill-switch — disable new sign-ups.",
  ),
  "signup.pilot.enabled": flag(
    false,
    "Invite-only signup: only verified Google emails with an invited row may register. Password signup stays closed.",
  ),
  "signup.pilot.max_invited_emails": identityCount(
    50,
    1000,
    "Maximum outstanding invitations (invited, not yet registered). Only blocks new invites; never closes signup for people already invited.",
    true,
  ),
  "coaching.preference_simulation.enabled": flag(
    false,
    "Runtime gate for the free YKS 3D campus and preference comparison beta.",
  ),
  "coaching.study_rooms.enabled": flag(
    false,
    "Gate for themed invite-code study rooms (masa) on the session screen.",
  ),
  "mentorship.enabled": mentorshipFlag(
    false,
    "Gate for the human coach surface (coach roster, invite codes, assignments). Off = W8 endpoints 403.",
  ),
  "mentorship.followups.enabled": mentorshipFlag(false, "Gate for coach follow-up records and shared decisions."),
  "mentorship.weekly_reports.enabled": mentorshipFlag(
    false,
    "Gate for completed-week coach reports, AI findings, archive and printable student views.",
  ),
  "mentorship.coach.max_active_students": mentorshipCount(
    // 25: the largest seat tier (+20) plus the 3 free seats has to fit, or a coach pays for seats
    // the roster ceiling will never let them use.
    25,
    1,
    500,
    "Hard roster ceiling per coach, and the invite-code abuse bound (no separate use counter). Distinct from mentorship.coach.free_seats, which decides how many of those students are free.",
  ),
  "mentorship.phone_verification_required": mentorshipFlag(false,
    "Require verified coach phones for invitations, student access and notifications. Independent of SMS availability; sponsorship always requires verified phones."),
  "mentorship.seats.sponsorship_enabled": mentorshipFlag(
    false,
    "Whether a coach's seat also opens the student's Premium. Seats let a coach follow students either way. Off ends live sponsorships at once. Keep off until SMS OTP ships (AGENTS.md §4 #4): coach registration is self-service.",
  ),
  "mentorship.seats.billing_enabled": mentorshipFlag(
    false,
    "Coach seat plans: new web checkouts. Off refuses checkout on them and, unless mentorship.seats.mobile_billing_enabled is on, keeps them out of the catalog, so no paywall promises a purchase flow nobody can complete.",
  ),
  "mentorship.seats.mobile_billing_enabled": mentorshipFlag(
    false,
    "Coach seat plans are sold through App Store / Google Play. Lists them even with web billing off, so the web can send coaches to a store (with payments.web.redirect_to_mobile). Keep plans.priceMinor equal to the store price.",
  ),
  "mentorship.coach.free_seats": mentorshipCostCount(
    3,
    0,
    50,
    "How many students a coach follows for free. While mentorship.seats.sponsorship_enabled is on, each of them also gets sponsored Premium: coaches x this = free Premium seats, each one real LLM spend. Lowering it keeps existing seats. 0 = every student needs a paid seat.",
  ),
  "mentorship.invite_code.ttl_days": mentorshipCount(
    14,
    1,
    365,
    "How long a coach's invite code stays redeemable before it must be rotated.",
  ),
  "mentorship.risk.inactive_days": mentorshipCount(
    3,
    1,
    60,
    "Days without a completed session or a done task before a student is flagged INACTIVE.",
  ),
  "mentorship.risk.plan_completion_floor": mentorshipRatio(
    0.5,
    "Share (0-1) of the last week's planned tasks below which a student is flagged PLAN_SLIPPING.",
  ),
  "mentorship.risk.low_mood_ceiling": mentorshipCount(
    2,
    1,
    5,
    "Weekly mean mood check-in (1-5) at or below which a student is flagged LOW_MOOD.",
  ),
  "mentorship.risk_digest.enabled": mentorshipFlag(
    false,
    "Gate for the coach's daily risk digest (in-app + email). Separate from mentorship.enabled so the coach surface can open before anyone gets bulk mail.",
  ),
  "mentorship.risk_digest.repeat_after_days": mentorshipCount(
    7,
    1,
    90,
    "How long a already-reported risk stays quiet before it is worth repeating. Lowering it makes every stale baseline expire at once, so the next run mails everybody.",
  ),
  "mentorship.applications.open": mentorshipFlag(
    false,
    "Whether self-service coach registration accepts anyone. Key name predates APP-089, which replaced the application queue with direct registration; the job is unchanged, so renaming it would cost a registry migration for nothing. Deliberately separate from mentorship.enabled: coaches have to be registerable before the coach surface opens, and this is the tap you close the day it does.",
  ),
  "mentorship.brief.history_limit": mentorshipCount(
    20,
    1,
    100,
    "How many AI briefs are kept per coach-student relationship period. The stored briefs are what a new one measures change against, so this bounds both the storage and how far back the panel can read. 1 keeps only the latest, which is the pre-APP-093 behaviour: no brief ever has a previous one to compare itself to.",
  ),
  "mentorship.attention.ttl_days": mentorshipCount(
    7,
    1,
    90,
    "How long a coach's 'I dealt with this student' mark keeps them out of the needs-attention count and the daily digest. A flag the mark never covered comes back immediately regardless. Same default as risk_digest.repeat_after_days so the panel and the email breathe at one rhythm, but its own key: the digest can be off while the roster is on.",
  ),
  "identity.verification_email.resend_limit": identityCount(
    1,
    100,
    "Max verification email resend attempts per user within the resend window.",
  ),
  "identity.verification_email.resend_window_seconds": identityCount(
    180,
    86400,
    "Verification email resend rate-limit window in seconds.",
  ),
  "identity.verification_email.token_ttl_seconds": identityCount(
    180,
    86400,
    "Verification email link expiration time in seconds.",
  ),
  "notifications.stream.max_per_session": notificationCount(3, 20, "Concurrent notification streams per login session on this API instance."),
  "notifications.stream.max_per_user": notificationCount(6, 50, "Concurrent notification streams per account on this API instance."),
  "notifications.stream.max_per_instance": notificationCount(256, 4096, "Total concurrent notification streams on this API instance."),
  "notifications.email.resend_daily_limit": {
    ...notificationCount(100, 50000, "Maximum Resend attempts per UTC day across all templates and instances. Zero pauses delivery."),
    schema: z.number().int().min(0).max(50000),
  },
  "notifications.email.recovery_daily_reserve": {
    ...notificationCount(20, 50000, "Daily Resend capacity reserved for password reset. Clamped to the daily limit."),
    schema: z.number().int().min(0).max(50000),
  },
  "notifications.email.optional_daily_limit": notificationCount(50, 50000, "Daily UTC send attempts for optional reminder emails, shared across instances."),
  "notifications.jobs.poll_interval_seconds": notificationCount(
    21600,
    86400,
    "Longest gap between checks of the jobs table when nothing is due. New, scheduled and retried jobs run on time regardless; a short gap keeps the database awake and uses up its quota.",
  ),
  "notifications.jobs.running_timeout_seconds": {
    ...notificationCount(900, 86400, "Quarantine interrupted jobs after this many seconds without a heartbeat. Outcomes require manual review; never automatically replay."),
    schema: z.number().int().min(60).max(86400),
  },
  "notifications.daily_reminder.email_enabled": flag(
    false,
    "Send student daily-reminder emails. Disable for the pilot to preserve the transactional email quota; inbox and opted-in push remain enabled.",
  ),
  "notifications.push.max_subscriptions": notificationCount(
    5,
    20,
    "Maximum stored browser push subscriptions per user.",
  ),
  "notifications.push.request_timeout_ms": notificationCount(
    10000,
    30000,
    "Maximum time in milliseconds for push DNS resolution or provider delivery.",
  ),
  "economy.coin.daily_cap": economyCount(
    500,
    100000,
    "Max coin a user can earn per day (abuse shield).",
  ),
  "economy.coin.weekly_cap": economyCount(
    2000,
    1000000,
    "Max coin a user can earn per week (abuse shield).",
  ),
  "economy.coin.min_xp_for_coin": economyCount(
    0,
    1000000,
    "Min XP required before a user can earn coin (anti-Sybil).",
  ),
  "economy.invite.reward_coin": economyCount(
    200,
    100000,
    "Coin granted to the inviter when an invited user converts.",
  ),
  "economy.invite.redeem_window_days": economyTarget(
    7,
    90,
    "Days after signup (users.created_at) during which an invite code can be redeemed.",
  ),
  "economy.quest.onboarding_reward_coin": economyCount(
    100,
    100000,
    "Coin granted per completed onboarding quest.",
  ),
  "economy.quest.daily_ritual_reward_xp": economyCount(
    50,
    100000,
    "XP granted per completed daily ritual quest.",
  ),
  "economy.quest.streak_milestone_reward_xp": economyCount(
    250,
    100000,
    "XP granted per completed streak milestone quest.",
  ),
  "economy.quest.effort_milestone_reward_xp": economyCount(
    250,
    100000,
    "XP granted per completed effort milestone quest.",
  ),
  "economy.quest.weekly_ritual_reward_xp": economyCount(
    200,
    100000,
    "XP granted per completed weekly ritual quest.",
  ),
  "economy.quest.weekly_allowance_reward_coin": economyCount(
    100,
    100000,
    "Coin bonus for reaching the weekly active-day target (the weekly chest). Daily Coin comes from daily_active_reward_coin. Free users only; Premium gets weekly_ritual_reward_xp instead.",
  ),
  "economy.quest.daily_active_reward_coin": economyCount(
    10,
    100000,
    "Coin granted for each active day (at least one completed focus session or done plan task). Free users only; Premium earns no Coin.",
  ),
  "economy.quest.weekly_allowance_active_days_target": economyTarget(
    5,
    7,
    "Active days in the ISO week required for the weekly effort allowance quest (coin faucet).",
  ),
  "economy.quest.weekly_focus_sessions_target": economyTarget(
    5,
    100,
    "Completed focus sessions required for the weekly focus quest.",
  ),
  "economy.quest.weekly_plan_tasks_target": economyTarget(
    10,
    500,
    "Done plan tasks required for the weekly plan quest.",
  ),
  "economy.quest.disabled_ids": {
    category: ConfigCategory.ECONOMY,
    type: ConfigValueType.STRING,
    schema: z.string().max(2000),
    default: "onboarding.first-subscription,onboarding.invite-redeemed",
    sensitive: false,
    description:
      "Comma-separated quest ids to disable (kill-switch): hidden from all views, never granted. Deploy-free rollback for a misbehaving quest.",
  },
  "economy.coin.ai_chat_cost": economyCount(
    50,
    100000,
    "Coin debited per AI coach chat message (free earned-right path).",
  ),
  "economy.coin.plan_preview_cost": economyTarget(200, 100000, "Coin cost of one successfully saved plan-page AI preview."),
  "ai.plan.coin_daily_limit": aiCount(1, 100000, "Max Coin-funded plan previews per user per rolling 24 hours, including pending requests."),
  "ai.plan.coin_enabled": flag(false, "Allow explicit Coin-funded plan-page previews. Does not unlock mood/session adaptation."),
  "economy.coin.streak_freeze_cost": economyCount(
    200,
    100000,
    "Coin debited to rescue a broken streak by freezing the single missed day it broke on.",
  ),
  "economy.coin.deep_analysis_cost": economyCount(
    250,
    100000,
    "Coin debited to unlock one week's deep-analysis AI narration (premium users are included free).",
  ),
  "coaching.weekly_recap.access_enabled": flag(true, "Enforce owned Wrapped reports with earned/Premium/Coin access by default. Apply the report migration before deployment; admin may disable access enforcement."),
  "coaching.weekly_recap.free_enabled": flag(true, "Allow a verified user to earn their first READY Wrapped report; no recurring Free AI."),
  "coaching.weekly_recap.free_limit": economyCount(1, 100, "Lifetime earned Wrapped reports per user, separate from Coin and Premium."),
  "coaching.weekly_recap.coin_enabled": flag(true, "Allow explicit Coin purchases of new Wrapped reports. Existing owned reports are preserved."),
  "coaching.weekly_recap.coin_limit": economyCount(2, 100, "Successful Coin report acquisitions per user across all exams in the rolling window; 0 disables new acquisitions."),
  "coaching.weekly_recap.coin_window_days": economyTarget(30, 365, "Rolling duration in days for the Wrapped Coin allowance; not a calendar-month reset."),
  "coaching.weekly_recap.ai_enabled": flag(true, "Allow new Wrapped AI generation within global AI/budget controls. Saved reports remain readable."),
  "economy.coin.notebook_slot_cost": economyTarget(
    200,
    100000,
    "Coin cost of permanent +1 custom notebook capacity for Free users. Does not raise page, entry or photo quotas.",
  ),
  "economy.notebook_slots.max_per_user": economyCount(
    2,
    50,
    "Maximum purchased extra notebook slots per user (0 disables new sales). Lowering this never revokes purchased capacity.",
  ),
  "forum.xp.accepted_answer": economyCount(
    250,
    1000,
    "XP granted to a user when their forum answer is accepted (slice 3).",
  ),
  "forum.xp.thread_posted": economyCount(
    20,
    1000,
    "XP granted for posting a forum thread/message (feeds the effort leaderboard; capped per day).",
  ),
  "forum.xp.thread_posted_daily_cap": economyCount(
    10,
    1000,
    "Max posts per day that earn XP (anti-farm shield for the leaderboard).",
  ),
  "forum.discovery.trending_window_hours": forumCount(
    72,
    1,
    720,
    "Rolling activity window used by the trending discovery feed.",
  ),
  "forum.discovery.top_window_days": forumCount(
    30,
    1,
    365,
    "Rolling activity window used by the top discovery feed.",
  ),
  "forum.discovery.edit_window_minutes": forumCount(
    30,
    1,
    1440,
    "Owner edit window before an untouched forum thread or post becomes immutable.",
  ),
  "forum.discovery.featured_default_days": forumCount(
    7,
    1,
    90,
    "Default lifetime for a manually featured thread.",
  ),
  "forum.discovery.score.participant_weight": forumCount(
    3,
    0,
    100,
    "Trending/top score weight for each unique participant.",
  ),
  "forum.discovery.score.reaction_weight": forumCount(
    1,
    0,
    100,
    "Trending/top score weight for each positive reaction.",
  ),
  "forum.discovery.score.bookmark_weight": forumCount(
    2,
    0,
    100,
    "Trending/top score weight for each bookmark.",
  ),
  "forum.discovery.score.helpful_weight": forumCount(
    2,
    0,
    100,
    "Trending/top score weight for each helpful vote.",
  ),
  "forum.discovery.score.accepted_answer_bonus": forumCount(
    5,
    0,
    100,
    "Trending/top score bonus for a question with an accepted answer.",
  ),
  "forum.discovery.score.unanswered_question_bonus": forumCount(
    2,
    0,
    100,
    "Small trending/top score bonus for a QA question that has no answers yet.",
  ),
  "ai.chat.daily_limit": aiCount(
    20,
    100000,
    "Max Premium AI coach generations in the last 24 hours (0 blocks generation).",
  ),
  "ai.chat.monthly_limit": aiPositiveCount(
    100,
    100000,
    "Max Premium AI coach generations in the last 30 days.",
  ),
  "ai.plan_draft.daily_limit": aiCount(
    5,
    100000,
    "Max AI weekly plan drafts a premium user may generate per day (cost cap §7).",
  ),
  "ai.chat.free_coin_daily_limit": aiCount(
    5,
    100000,
    "Max AI coach chat messages a free user may send per day via coin (abuse shield; premium limit is separate).",
  ),
  "ai.coach.history_max_messages": aiPositiveCount(
    10,
    40,
    "Maximum persisted messages from the active coach thread replayed into a prompt.",
  ),
  "ai.coach.history_max_characters": aiPositiveCount(
    6_000,
    40_000,
    "Maximum combined characters from active-thread history replayed into a coach prompt.",
  ),
  "ai.coach.memory.transient_ttl_days": aiPositiveCount(
    30,
    365,
    "Expiry window for transient challenge and priority-subject mentor memories.",
  ),
  "ai.photo.monthly_limit": aiCount(
    30,
    100000,
    "Max photo→subject categorizations a premium user may run per rolling 30-day window.",
  ),
  "ai.budget.monthly_cap_usd_cents": aiCount(
    1_000,
    100_000_000,
    "Monthly AI spend cap in US cents (0 = no cap; e.g. 5000 = $50). Over cap → all AI blocked until next month (§7).",
  ),
  "ai.budget.reservation_usd_cents": aiPositiveCount(
    5,
    1_000,
    "Conservative per-provider-call budget hold in US cents; tune above the largest allowed call cost.",
  ),
  "coaching.session.min_focus_seconds": coachingCount(
    300,
    60,
    3600,
    "Min actual focus seconds for a session to count toward streak, XP quests, and effort milestones.",
  ),
  "coaching.public_pulse.min_people": coachingCount(
    100,
    1,
    1_000_000,
    "Landing counter: below this many people studying in the last 24h the line is hidden (small numbers read as empty).",
  ),
  "coaching.weekly_recap.ready_mock_exam_count": coachingCount(
    1,
    1,
    20,
    "Mock exams in the completed week required to make the weekly recap ready.",
  ),
  "coaching.weekly_recap.ready_session_count": coachingCount(
    2,
    1,
    50,
    "Qualifying focus sessions in the completed week required to make the weekly recap ready.",
  ),
  "coaching.weekly_recap.ready_plan_task_count": coachingCount(
    3,
    1,
    100,
    "Completed plan tasks in the completed week required to make the weekly recap ready.",
  ),
  "coaching.weekly_recap.comparison_min_focus_minutes_delta": coachingCount(
    15,
    1,
    600,
    "Minimum positive focus-minute change required for a weekly recap comparison highlight.",
  ),
  "coaching.weekly_recap.comparison_min_longest_session_minutes_delta":
    coachingCount(
      5,
      1,
      180,
      "Minimum positive longest-session change required for a weekly recap comparison highlight.",
    ),
  "coaching.weekly_recap.comparison_min_active_days_delta": coachingCount(
    1,
    1,
    7,
    "Minimum positive active-day change required for a weekly recap comparison highlight.",
  ),
  "coaching.weekly_recap.comparison_min_plan_tasks_delta": coachingCount(
    1,
    1,
    100,
    "Minimum positive completed-task change required for a weekly recap comparison highlight.",
  ),
  "coaching.weekly_recap.title_rhythm_run_days": coachingCount(
    4,
    1,
    7,
    "Consecutive active days required for the weekly Streak Monster title.",
  ),
  "coaching.weekly_recap.title_deep_focus_minutes": coachingCount(
    50,
    1,
    240,
    "Longest qualifying focus session required for the weekly Focus Machine title.",
  ),
  "coaching.weekly_recap.title_plan_task_count": coachingCount(
    3,
    1,
    100,
    "Completed plan tasks required for the weekly Task Hunter title.",
  ),
  "coaching.weekly_recap.title_focused_subject_count": coachingCount(
    3,
    1,
    30,
    "Taxonomy-verified focused subjects required for the weekly Subject Hunter title.",
  ),
  "coaching.weekly_recap.title_mock_exam_count": coachingCount(
    1,
    1,
    20,
    "Mock exams required for the weekly Fearless Test-Taker title.",
  ),
  "coaching.weekly_recap.title_balanced_channel_count": coachingCount(
    2,
    2,
    3,
    "Evidence channels required for the weekly Swiss Army Knife title.",
  ),
  "coaching.notebook.photo.free_enabled": coachingFlag(
    true,
    "Allow free users to upload question and solution photos in the Mistake Notebook up to the free photo limit.",
  ),
  "coaching.notebook.photo.free_limit": coachingCount(
    5,
    0,
    500,
    "Maximum total stored photos (question + solution) a free user may keep in the Mistake Notebook (0 = disabled).",
  ),
  "coaching.notebook.custom.free_limit": coachingCount(
    1,
    0,
    50,
    "Included custom notebooks for Free alongside the system Mistake Notebook (0 = none included). Permanent purchased slots are added separately.",
  ),
  "coaching.notebook.pages.free_limit": coachingCount(
    20,
    1,
    200,
    "Maximum pages per notebook for a free user (Premium users may use up to 200 pages).",
  ),
  "coaching.notebook.entries.free_limit": coachingCount(
    50,
    1,
    1000,
    "Maximum total entries a free user may store in the Mistake Notebook.",
  ),
  "ai.features.coach.chat.free_enabled": flag(
    false,
    "Allow free users a capped AI coach chat taste.",
  ),
  "ai.features.coach.chat.free_limit": aiCount(
    1,
    100000,
    "Free-user coach chat messages per day when the taste flag is on.",
  ),
  "ai.features.photo.categorize.free_enabled": flag(
    false,
    "Allow free users a capped photo→topic categorization taste.",
  ),
  "ai.features.photo.categorize.free_limit": aiCount(
    1,
    100000,
    "Free-user photo categorizations per 30-day window when the taste flag is on.",
  ),
  "ai.features.plan.ai.free_enabled": flag(
    false,
    "Allow free users a capped AI plan draft/adaptation taste.",
  ),
  "ai.features.plan.ai.free_limit": aiCount(
    1,
    100000,
    "Free-user plan AI calls per day when the taste flag is on.",
  ),
  "ai.features.mood.reflection.free_enabled": flag(
    false,
    "Allow free users a capped mood AI reflection taste.",
  ),
  "ai.features.mood.reflection.free_limit": aiCount(
    1,
    100000,
    "Free-user mood reflections per day when the taste flag is on.",
  ),
  "ai.features.ghost.narration.free_enabled": flag(
    false,
    "Allow free users a capped ghost AI narration taste.",
  ),
  "ai.features.ghost.narration.free_limit": aiCount(
    1,
    100000,
    "Free-user ghost narrations per day when the taste flag is on.",
  ),
  "ai.features.vision.note.free_enabled": flag(
    false,
    "Allow free users a capped vision-board AI note taste.",
  ),
  "ai.features.vision.note.free_limit": aiCount(
    1,
    100000,
    "Free-user vision notes per day when the taste flag is on.",
  ),
  "ai.features.session.reflection.free_enabled": flag(
    false,
    "Allow free users a capped session AI reflection taste.",
  ),
  "ai.features.session.reflection.free_limit": aiCount(
    1,
    100000,
    "Free-user session reflections per day when the taste flag is on.",
  ),
  "ai.features.weekly.narration.free_enabled": flag(
    false,
    "Allow free users a capped weekly AI narration taste.",
  ),
  "ai.features.weekly.narration.free_limit": aiCount(
    1,
    100000,
    "Free-user weekly narrations per 7-day window when the taste flag is on.",
  ),
  "ai.features.mentorship.brief.free_enabled": flag(
    false,
    "Allow a coach without Pro a capped taste of the AI student brief.",
  ),
  "ai.features.mentorship.brief.free_limit": aiCount(
    1,
    100000,
    "Briefs per day for a coach on the free taste. Charged to the COACH, not the student.",
  ),
  "ai.features.mentorship.cohort_brief.free_enabled": flag(
    false,
    "Allow a coach without Pro a capped taste of the cohort brief. Off by default: this is the concrete thing a Koc Pro seat buys.",
  ),
  "ai.features.mentorship.cohort_brief.free_limit": aiCount(
    1,
    100000,
    "Cohort briefs per day for a coach on the free taste. One call covers the whole roster, so this number is small on purpose.",
  ),
  "ai.features.mentorship.suggestions.free_enabled": flag(
    false,
    "Allow a coach without Pro a capped taste of AI-proposed homework. Off by default: the coach still submits every task themselves, but drafting it costs an LLM call.",
  ),
  "ai.features.mentorship.suggestions.free_limit": aiCount(
    1,
    100000,
    "Suggestion sets per day for a coach on the free taste. Uncached on purpose, so this number is the only bound on re-rolling.",
  ),
  "ai.features.daily.greeting.free_enabled": flag(
    false,
    "Allow free users a capped daily AI greeting taste.",
  ),
  "ai.features.daily.greeting.free_limit": aiCount(
    1,
    100000,
    "Free-user daily greetings per day when the taste flag is on.",
  ),
  "ai.features.deep.analysis.free_enabled": flag(
    false,
    "Deprecated, has no effect. Use ai.features.weekly.narration.free_enabled for weekly analysis access.",
  ),
  "ai.features.deep.analysis.free_limit": aiCount(
    1,
    100000,
    "Deprecated, has no effect. Use ai.features.weekly.narration.free_limit for the capped weekly allowance.",
  ),
  "identity.auth.reauthentication_seconds": authCount(600, 600, "Fresh login window for email changes and self deletion."),
  "identity.auth_rate.ip_window_seconds": authCount(60, 3600, "Authentication IP fixed window in seconds."),
  "identity.auth_rate.account_window_seconds": authCount(900, 86400, "Authentication account fixed window in seconds."),
  "identity.auth_rate.login_account_limit": authCount(10, 100, "Password attempts per account window, across web and admin."),
  "identity.auth_rate.forgot_account_limit": authCount(3, 20, "Password reset emails per account window."),
  "identity.auth_rate.forgot_send_gap_seconds": authCount(60, 3600, "Minimum gap between reset emails."),
  "identity.auth_rate.login_ip_limit": authCount(10, 1000, "Authentication login IP limit."),
  "identity.auth_rate.mobile_signup_hourly_limit": authCount(50, 5000, "Shared hourly admission ceiling for mobile password signup attempts."),
  "identity.auth_rate.mobile_waitlist_hourly_limit": authCount(100, 10000, "Shared hourly admission ceiling for mobile waitlist attempts."),
  "identity.auth_rate.mobile_forgot_hourly_limit": authCount(50, 5000, "Shared hourly admission ceiling for mobile password recovery attempts."),
  "identity.auth_rate.signup_ip_limit": authCount(5, 1000, "Authentication signup IP limit."),
  "identity.auth_rate.forgot_ip_limit": authCount(5, 1000, "Authentication forgot IP limit."),
  "identity.auth_rate.reset_ip_limit": authCount(10, 1000, "Authentication reset IP limit."),
  "identity.auth_rate.verify_ip_limit": authCount(20, 1000, "Authentication verify IP limit."),
  "identity.auth_rate.refresh_ip_limit": authCount(30, 1000, "Authentication refresh IP limit."),
  "identity.auth_rate.oauth_ip_limit": authCount(20, 1000, "Authentication oauth IP limit."),
  "identity.auth_rate.waitlist_ip_limit": authCount(5, 1000, "Waitlist joins per IP window."),
  "identity.auth_rate.other_ip_limit": authCount(300, 1000, "Authentication other IP limit."),
  "payments.trial.phone_verification_required": { ...flag(false,
    "Require a verified phone for new carded trials. Off uses account-only eligibility; existing claims retain their original requirement."), sensitive: true },
  "identity.phone.enabled": flag(false, "Enable self-service phone verification. Does not bypass entitlement gates when off."),
  "identity.phone.code_ttl_seconds": identityCount(300, 600, "Phone verification code lifetime in seconds."),
  "identity.phone.resend_seconds": identityCount(60, 3600, "Minimum delay between phone code sends."),
  "identity.phone.challenge_attempts": identityCount(5, 10, "Maximum wrong codes per challenge."),
  "identity.phone.failed_daily_limit": identityCount(20, 100, "Wrong codes per account per rolling 24 hours."),
  "identity.phone.send_daily_limit": identityCount(10, 100, "SMS sends per account and number per rolling 24 hours."),
  "identity.phone.global_daily_limit": identityCount(100, 10000, "Global SMS sends per rolling 24 hours.", true),
  "identity.phone.global_monthly_limit": identityCount(1000, 100000, "Global SMS sends per UTC calendar month.", true),
  "identity.phone.provider_timeout_ms": identityCount(5000, 15000, "Netgsm request timeout. Ambiguous requests are never retried automatically."),
  "identity.phone.reauthentication_seconds": identityCount(600, 600, "Fresh login required to change a verified phone; refresh does not count."),
  "mobile.min_build.ios": identityCount(0, 100_000, "Oldest iPhone build number still supported. Older builds show the update screen: no way around it signed out, closable signed in. 0 = off. Raise it only after the newer build reaches everyone in the App Store.", true),
  "mobile.min_build.android": identityCount(0, 100_000, "Oldest Android build number (version code) still supported. Same behaviour as mobile.min_build.ios. 0 = off. Raise it only after the newer build reaches everyone on Google Play.", true),
} as const satisfies Record<string, ConfigEntryDef>;

export type ConfigKey = keyof typeof CONFIG_CATALOG;

/** Stable flag key constants for consumers (e.g. `configRegistry.get(FeatureFlag.AI_ENABLED)`). */
export const FeatureFlag = {
  AI_ENABLED: "ai.enabled",
  ECONOMY_ENABLED: "economy.enabled",
  FORUM_ENABLED: "forum.enabled",
  COMMUNITY_ACHIEVEMENTS_ENABLED: "community.achievements.enabled",
  FORUM_COACH_BRIDGE_ENABLED: "forum.coach_bridge.enabled",
  GOOGLE_OAUTH_ENABLED: "identity.google_oauth.enabled",
  SIGNUP_ENABLED: "signup.enabled",
  SIGNUP_PILOT_ENABLED: "signup.pilot.enabled",
  PREFERENCE_SIMULATION_ENABLED: "coaching.preference_simulation.enabled",
  STUDY_ROOMS_ENABLED: "coaching.study_rooms.enabled",
  MENTORSHIP_ENABLED: "mentorship.enabled",
  MENTORSHIP_APPLICATIONS_OPEN: "mentorship.applications.open",
  DAILY_REMINDER_EMAIL_ENABLED: "notifications.daily_reminder.email_enabled",
} as const satisfies Record<string, ConfigKey>;

export function isConfigKey(key: string): key is ConfigKey {
  return Object.prototype.hasOwnProperty.call(CONFIG_CATALOG, key);
}
