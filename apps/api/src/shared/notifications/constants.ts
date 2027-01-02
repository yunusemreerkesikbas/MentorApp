/** Job row status values (jobs.status). */
export const JobStatus = {
  PENDING: "PENDING",
  RUNNING: "RUNNING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  DEAD: "DEAD",
} as const;
export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

/** Queue job names (code-style §4: module.action). */
export const JobName = {
  SEND_EMAIL: "notifications.send-email",
  SEND_PUSH: "notifications.send-push",
  /** Reads Expo receipts for native pushes and drops tokens of uninstalled apps. */
  CHECK_PUSH_RECEIPTS: "notifications.check-push-receipts",
  DISPATCH_DAILY_REMINDERS: "notifications.dispatch-daily-reminders",
  SESSION_RETURN_REMINDER: "notifications.session-return-reminder",
  PLAN_EVENT_REMINDER: "notifications.plan-event-reminder",
  DISPATCH_ANNOUNCEMENT: "notifications.dispatch-announcement",
} as const;
export type JobName = (typeof JobName)[keyof typeof JobName];

/** Transactional email template ids (internal template key). */
export const EmailTemplate = {
  VERIFY_EMAIL: "identity.verify-email",
  RESET_PASSWORD: "identity.reset-password",
  SIGNUP_INVITATION: "identity.signup-invitation",
  PAYMENT_DUNNING: "payments.dunning",
  SUBSCRIPTION_WELCOME: "payments.subscription-welcome",
  DAILY_REMINDER: "coaching.daily-reminder",
  MENTORSHIP_RISK_DIGEST: "mentorship.risk-digest",
  MENTORSHIP_FOLLOWUP_DUE: "mentorship.followup-due",
} as const;
export type EmailTemplate = (typeof EmailTemplate)[keyof typeof EmailTemplate];

/** Maps `EmailTemplate` ids to `notifications.email.*` i18n keys. */
export const EMAIL_COPY_KEY: Record<string, string> = {
  "identity.verify-email": "identityVerifyEmail",
  "identity.reset-password": "identityResetPassword",
  "identity.signup-invitation": "identitySignupInvitation",
  "payments.dunning": "paymentsDunning",
  "payments.subscription-welcome": "paymentsWelcome",
  "coaching.daily-reminder": "dailyReminder",
  "mentorship.risk-digest": "mentorshipRiskDigest",
  "mentorship.followup-due": "mentorshipFollowupDue",
};

/** Delivery / schedule template ids (notification_deliveries.template — not only email). */
export const DeliveryTemplate = {
  SESSION_RETURN: "coaching.session-return",
  NOTEBOOK_REVIEW: "coaching.notebook-review",
  PLAN_EVENT_REMINDER: "coaching.plan-event-reminder",
  /** New and changed coach assignments share it, so one daily key caps the student at one push. */
  MENTORSHIP_PLAN: "mentorship.plan",
  MENTORSHIP_FOLLOWUP_SHARED: "mentorship.followup-shared",
  PLAN_EVENT_CHANGE: "coaching.plan-event-change",
  FORUM_REPORT: "forum.report",
} as const;
export type DeliveryTemplate = (typeof DeliveryTemplate)[keyof typeof DeliveryTemplate];
