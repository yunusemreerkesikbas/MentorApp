import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { ConfigRegistryService } from "../../../../common/config/config-registry.service";
import { FeatureFlag } from "../../../../common/config/config.catalog";
import { DRIZZLE } from "../../../../database/database.constants";
import type { Database } from "../../../../database/drizzle";
import { withServiceContext } from "../../../../database/rls";
import { EMAIL_PORT, EmailQuotaExhaustedError, type EmailPort } from "../../../../shared/ports/email.port";
import { UsersService } from "../../../identity/application/users.service";
import { AuthService } from "../../../identity/application/auth.service";
import { MentorshipFollowupService } from "../../../mentorship/application/mentorship-followup.service";
import { followupToday } from "../../../mentorship/domain/mentorship-followup";
import { RetryLaterError } from "../../domain/job-handler";
import { EmailTemplate } from "../../domain/notifications.constants";
import { NotificationDeliveryRepository } from "../../infrastructure/notification-delivery.repository";
import { NotificationPreferencesRepository } from "../../infrastructure/notification-preferences.repository";

/**
 * Mail that is still worth sending the next day. A sign-in link has expired by then, and reminders and
 * summaries belong to their own day.
 */
const NEXT_DAY_TEMPLATES: ReadonlySet<string> = new Set([
  EmailTemplate.SIGNUP_INVITATION,
  EmailTemplate.PAYMENT_DUNNING,
  EmailTemplate.SUBSCRIPTION_WELCOME,
]);
/** The quota resets at 03:00 in Turkey; hold the mail until 09:00 so that no phone rings at night. */
const MORNING_AFTER_RESET_MS = 6 * 60 * 60 * 1000;

const sendEmailPayloadSchema = z.object({
  userId: z.string().uuid().optional(),
  to: z.string().email(),
  template: z.string().min(1),
  variables: z.record(z.string(), z.unknown()).optional(),
  executionGuard: z.object({ type: z.literal("identity-email-token"), tokenHash: z.string().regex(/^[a-f0-9]{64}$/) }).optional(),
});

const followupDuePayloadSchema = z.object({
  template: z.literal(EmailTemplate.MENTORSHIP_FOLLOWUP_DUE),
  variables: z.record(z.string(), z.unknown()).optional(),
  executionGuard: z.object({
    type: z.literal("mentorship-followup-due"),
    coachId: z.string().uuid(),
    dedupeKey: z.string().min(1),
  }),
});

/** Handles `notifications.send-email` jobs. */
@Injectable()
export class SendEmailHandler {
  constructor(
    @Inject(EMAIL_PORT) private readonly email: EmailPort,
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly followups: MentorshipFollowupService,
    private readonly preferences: NotificationPreferencesRepository,
    private readonly deliveries: NotificationDeliveryRepository,
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly config: ConfigRegistryService,
  ) {}

  async handle(payload: unknown, now = new Date()): Promise<void> {
    const guarded = followupDuePayloadSchema.safeParse(payload);
    if (guarded.success) {
      await this.sendFollowupDue(guarded.data, now);
      return;
    }
    const data = sendEmailPayloadSchema.parse(payload);
    if (data.template === EmailTemplate.DAILY_REMINDER) {
      if (!data.userId || await this.config.get(FeatureFlag.DAILY_REMINDER_EMAIL_ENABLED) !== true) return;
      const userId = data.userId;
      const contact = await this.users.getVerifiedNotificationContact(userId, false);
      if (!contact || contact.email !== data.to) return;
      const limit = await this.config.get("notifications.email.optional_daily_limit");
      const admitted = await withServiceContext(this.db, async (tx) => {
        const prefs = await this.preferences.findByUserIdService(tx, userId);
        return prefs?.emailEnabled === true && this.deliveries.reserveReminderAttempt(tx, limit);
      });
      if (!admitted) return;
    }
    // This template must never fall through to delivery without its access guard.
    if (data.template === EmailTemplate.MENTORSHIP_FOLLOWUP_DUE) {
      followupDuePayloadSchema.parse(payload);
      return;
    }
    const graceUntil = data.template === EmailTemplate.PAYMENT_DUNNING ? new Date(String(data.variables?.graceUntil)) : null;
    // A failed-payment mail names the last day to pay, so it is wrong once that day has passed.
    if (graceUntil && graceUntil <= now) return;
    const deliver = () => this.email.sendTransactional({
      to: data.to,
      template: data.template as EmailTemplate,
      variables: data.variables,
    });
    if (data.executionGuard) {
      await this.auth.deliverCurrentEmailToken(data.executionGuard.tokenHash, data.to, async () => { await deliver(); });
    } else {
      await deliver().catch((error: unknown) => {
        if (!(error instanceof EmailQuotaExhaustedError) || !NEXT_DAY_TEMPLATES.has(data.template)) throw error;
        const retryAt = new Date(error.resetsAt.getTime() + MORNING_AFTER_RESET_MS);
        if (graceUntil && graceUntil <= retryAt) throw error;
        throw new RetryLaterError(error.message, retryAt);
      });
    }
  }

  private async sendFollowupDue(
    payload: z.infer<typeof followupDuePayloadSchema>,
    now: Date,
  ): Promise<void> {
    const { coachId, dedupeKey } = payload.executionGuard;
    if (dedupeKey !== `mentorship-followup-due:${followupToday(now)}`) return;
    const count = await this.followups.getDueCount(coachId, now);
    if (count === 0) return;

    const prefs = await withServiceContext(this.db, (tx) =>
      this.preferences.findByUserIdService(tx, coachId),
    );
    if (!(prefs?.emailEnabled ?? true)) return;

    const requirePhone = Boolean(await this.config.get("mentorship.phone_verification_required"));
    const contact = await this.users.getVerifiedNotificationContact(coachId, requirePhone);
    if (!contact) return;

    const delivery = {
      userId: coachId,
      channel: "EMAIL",
      template: EmailTemplate.MENTORSHIP_FOLLOWUP_DUE,
      dedupeKey,
    };
    const claimed = await withServiceContext(this.db, (tx) => this.deliveries.tryRecord(tx, delivery));
    if (!claimed) return;

    try {
      await this.email.sendTransactional({
        to: contact.email,
        template: EmailTemplate.MENTORSHIP_FOLLOWUP_DUE,
        variables: { ...payload.variables, count, displayName: contact.displayName },
      });
    } catch (error) {
      await withServiceContext(this.db, (tx) => this.deliveries.release(tx, delivery));
      throw error;
    }
  }
}
