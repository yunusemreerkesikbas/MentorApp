import { Global, Module } from "@nestjs/common";
import { LoggerEmailAdapter } from "../../shared/adapters/email/logger-email.adapter";
import { ResendBudgetService } from "../../shared/adapters/email/resend-budget.service";
import { ResendEmailAdapter } from "../../shared/adapters/email/resend-email.adapter";
import { RoutingEmailAdapter } from "../../shared/adapters/email/routing-email.adapter";
import { ExpoPushAdapter } from "../../shared/adapters/push/expo-push.adapter";
import { PushEndpointPolicy } from "../../shared/adapters/push/push-endpoint-policy";
import { WebPushAdapter } from "../../shared/adapters/push/web-push.adapter";
import { EMAIL_PORT } from "../../shared/ports/email.port";
import { JOB_QUEUE_PORT } from "../../shared/ports/job-queue.port";
import { MOBILE_PUSH_PORT } from "../../shared/ports/mobile-push.port";
import { PUSH_PORT } from "../../shared/ports/push.port";
import { CoachingModule } from "../coaching/coaching.module";
import { PaymentsModule } from "../payments/payments.module";
import { IdentityModule } from "../identity/identity.module";
import { MentorshipModule } from "../mentorship/mentorship.module";
import { DailyReminderService } from "./application/daily-reminder.service";
import { NotebookReviewReminderService } from "./application/notebook-review-reminder.service";
import { MentorshipRiskDigestService } from "./application/mentorship-risk-digest.service";
import { MentorshipFollowupDueService } from "./application/mentorship-followup-due.service";
import { AnnouncementDispatchHandler } from "./application/handlers/announcement-dispatch.handler";
import { PlanEventReminderHandler } from "./application/handlers/plan-event-reminder.handler";
import { SendEmailHandler } from "./application/handlers/send-email.handler";
import { SendPushHandler } from "./application/handlers/send-push.handler";
import { CheckPushReceiptsHandler } from "./application/handlers/check-push-receipts.handler";
import { SessionReturnReminderHandler } from "./application/handlers/session-return-reminder.handler";
import { JobHandlersRegistrar } from "./application/job-handlers.registrar";
import { JobRunnerService } from "./application/job-runner.service";
import { BuddyActivityListener } from "./application/listeners/buddy-activity.listener";
import { StudyRoomActivityListener } from "./application/listeners/study-room-activity.listener";
import { CoachingEventsListener } from "./application/listeners/coaching-events.listener";
import { PlanEventNotificationsListener } from "./application/listeners/plan-event-notifications.listener";
import { ForumEventsListener } from "./application/listeners/forum-events.listener";
import { IdentityEventsListener } from "./application/listeners/identity-events.listener";
import { InviteEventsListener } from "./application/listeners/invite-events.listener";
import { MentorshipEventsListener } from "./application/listeners/mentorship-events.listener";
import { JourneyLevelEventsListener } from "./application/listeners/journey-level-events.listener";
import { AchievementEventsListener } from "./application/listeners/achievement-events.listener";
import { PaymentsEventsListener } from "./application/listeners/payments-events.listener";
import { PromotionEventsListener } from "./application/listeners/promotion-events.listener";
import { AnnouncementService } from "./application/announcement.service";
import { NotificationsCopyService } from "./application/notifications-copy.service";
import { NotificationsService } from "./application/notifications.service";
import { NotificationStreamService } from "./application/notification-stream.service";
import { NotificationsErasureService } from "./application/notifications-erasure.service";
import { SessionReturnReminderService } from "./application/session-return-reminder.service";
import { AnnouncementRepository } from "./infrastructure/announcement.repository";
import { JobRepository } from "./infrastructure/job.repository";
import { NotificationDeliveryRepository } from "./infrastructure/notification-delivery.repository";
import { NotificationPreferencesRepository } from "./infrastructure/notification-preferences.repository";
import { MobilePushTokenRepository } from "./infrastructure/mobile-push-token.repository";
import { PostgresJobQueueAdapter } from "./infrastructure/postgres-job-queue.adapter";
import { PushSubscriptionRepository } from "./infrastructure/push-subscription.repository";
import { PushDeliveryRepository } from "./infrastructure/push-delivery.repository";
import { UserNotificationRepository } from "./infrastructure/user-notification.repository";
import { CronSecretGuard } from "../../common/auth/cron-secret.guard";
import { CronController } from "./presentation/cron.controller";
import { NotificationsController } from "./presentation/notifications.controller";

/**
 * W5 — notifications + JobQueuePort runner (§8).
 * Global exports: JOB_QUEUE_PORT, EMAIL_PORT (identity enqueues auth mail).
 */
@Global()
@Module({
  // MentorshipModule for MENTORSHIP_QUERY_PORT. No cycle: mentorship imports identity +
  // coaching, neither of which imports this module (it is @Global).
  imports: [IdentityModule, CoachingModule, PaymentsModule, MentorshipModule],
  controllers: [CronController, NotificationsController],
  providers: [
    JobRepository,
    PostgresJobQueueAdapter,
    JobRunnerService,
    JobHandlersRegistrar,
    SendEmailHandler,
    SendPushHandler,
    CheckPushReceiptsHandler,
    PlanEventReminderHandler,
    SessionReturnReminderHandler,
    AnnouncementDispatchHandler,
    NotificationsService,
    NotificationStreamService,
    NotificationsCopyService,
    AnnouncementService,
    NotificationsErasureService,
    DailyReminderService,
    NotebookReviewReminderService,
    MentorshipRiskDigestService,
    MentorshipFollowupDueService,
    SessionReturnReminderService,
    PaymentsEventsListener,
    PromotionEventsListener,
    CoachingEventsListener,
    PlanEventNotificationsListener,
    MentorshipEventsListener,
    BuddyActivityListener,
    StudyRoomActivityListener,
    ForumEventsListener,
    IdentityEventsListener,
    InviteEventsListener,
    JourneyLevelEventsListener,
    AchievementEventsListener,
    NotificationPreferencesRepository,
    MobilePushTokenRepository,
    PushSubscriptionRepository,
    PushDeliveryRepository,
    PushEndpointPolicy,
    NotificationDeliveryRepository,
    UserNotificationRepository,
    AnnouncementRepository,
    CronSecretGuard,
    LoggerEmailAdapter,
    ResendBudgetService,
    ResendEmailAdapter,
    RoutingEmailAdapter,
    ExpoPushAdapter,
    WebPushAdapter,
    {
      provide: JOB_QUEUE_PORT,
      useExisting: PostgresJobQueueAdapter,
    },
    // Per-message choice between console and Resend (admin switch dev.email.console_enabled).
    { provide: EMAIL_PORT, useExisting: RoutingEmailAdapter },
    { provide: PUSH_PORT, useExisting: WebPushAdapter },
    { provide: MOBILE_PUSH_PORT, useExisting: ExpoPushAdapter },
  ],
  exports: [
    JOB_QUEUE_PORT,
    EMAIL_PORT,
    JobRunnerService,
    NotificationsErasureService,
    // Consumed by AdminAnnouncementsController (module is @Global — no import needed there).
    AnnouncementService,
  ],
})
export class NotificationsModule {}
