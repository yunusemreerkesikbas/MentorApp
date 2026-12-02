import { PaymentRewardEventsService } from "./application/payment-reward-events.service";
import { PaymentEvidenceService } from "./application/payment-evidence.service";
import { InviteSignalRegistry } from "./application/invite-signal.registry";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../config/env.validation";
import { INVOICE_PORT } from "../../shared/ports/invoice.port";
import { PAYMENTS_PORT } from "../../shared/ports/payments.port";
import { CoachingModule } from "../coaching/coaching.module";
import { IdentityModule } from "../identity/identity.module";
import { PromotionsModule } from "../promotions/promotions.module";
import { EntitlementService } from "./application/entitlement.service";
import { SponsoredSeatListener } from "./application/sponsored-seat.listener";
import { SponsoredSeatService } from "./application/sponsored-seat.service";
import { FeaturePolicyService } from "./application/feature-policy.service";
import { PhoneTrialService } from "./application/phone-trial.service";
import { CheckoutService } from "./application/checkout.service";
import { PhoneTrialsRepository } from "./infrastructure/phone-trials.repository";
import { SubscriptionMaintenanceService } from "./application/subscription-maintenance.service";
import { SubscriptionsService } from "./application/subscriptions.service";
import { WebhookService } from "./application/webhook.service";
import { StoreSubscriptionsService } from "./application/store-subscriptions.service";
import { RevenueCatClient } from "./infrastructure/revenuecat.client";
import { StoreWebhookController } from "./presentation/store-webhook.controller";
import { DisabledPaymentsAdapter } from "./infrastructure/adapters/disabled-payments.adapter";
import { FakePaymentsAdapter } from "./infrastructure/adapters/fake-payments.adapter";
import { IyzicoPaymentsAdapter } from "./infrastructure/adapters/iyzico-payments.adapter";
import { LoggerInvoiceAdapter } from "./infrastructure/adapters/logger-invoice.adapter";
import {
  PaymentEventsRepository,
  PlansRepository,
  SubscriptionsRepository,
} from "./infrastructure/payments.repositories";
import { PaymentsInternalController } from "./presentation/payments-internal.controller";
import { PaymentsWebhookController } from "./presentation/payments-webhook.controller";
import { PremiumGuard } from "./presentation/premium.guard";
import { SubscriptionsController } from "./presentation/subscriptions.controller";

/**
 * W4 — payments bounded context (§7): subscription billing behind PaymentsPort.
 * Provider selected by env (fake = dev/test; iyzico = production, Phase-0 pending).
 * Exports the premium gate consumed by W3/W6 (EntitlementService + PremiumGuard).
 */
@Module({
  imports: [IdentityModule, PromotionsModule, CoachingModule],
  controllers: [
    SubscriptionsController,
    PaymentsWebhookController,
    StoreWebhookController,
    PaymentsInternalController,
  ],
  providers: [
    PlansRepository,
    SubscriptionsRepository,
    PaymentEventsRepository,
    PhoneTrialsRepository,
    PhoneTrialService,
    CheckoutService,
    PaymentRewardEventsService,
    PaymentEvidenceService,
    InviteSignalRegistry,
    SubscriptionsService,
    SubscriptionMaintenanceService,
    FeaturePolicyService,
    EntitlementService,
    SponsoredSeatService,
    SponsoredSeatListener,
    WebhookService,
    RevenueCatClient,
    StoreSubscriptionsService,
    PremiumGuard,
    DisabledPaymentsAdapter,
    FakePaymentsAdapter,
    IyzicoPaymentsAdapter,
    {
      provide: PAYMENTS_PORT,
      inject: [ConfigService, DisabledPaymentsAdapter, FakePaymentsAdapter, IyzicoPaymentsAdapter],
      useFactory: (
        config: ConfigService<Env, true>,
        disabled: DisabledPaymentsAdapter,
        fake: FakePaymentsAdapter,
        iyzico: IyzicoPaymentsAdapter,
      ) => {
        const provider = config.get("PAYMENTS_PROVIDER", { infer: true });
        if (provider === "disabled") return disabled;
        return provider === "iyzico" ? iyzico : fake;
      },
    },
    { provide: INVOICE_PORT, useClass: LoggerInvoiceAdapter },
  ],
  // SponsoredSeatService is exported for the admin metrics surface, which is the one place
  // allowed to hold both "who has a seat" and "what AI cost" at the same time.
  // InviteSignalRegistry is exported so economy can register its invite signal (see the class).
  exports: [PaymentEvidenceService, InviteSignalRegistry, EntitlementService, PremiumGuard, SubscriptionsService, SponsoredSeatService, PhoneTrialService],
})
export class PaymentsModule {}
