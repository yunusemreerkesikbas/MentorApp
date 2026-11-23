import { PaymentRewardEventsService } from "./payment-reward-events.service";
import { randomUUID } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  COACH_SEAT_PLAN_ID,
  PromotionRuleType,
  SUBSCRIPTION_PROVIDER_SPONSOR,
  SubscriptionStatus,
  type CheckoutSession,
  type EntitlementDto,
  type PlanDto,
  type PromotionIneligibleReason,
  type PromotionOfferView,
  type PromotionOffersView,
  type PromotionSummary,
  type SubscriptionDto,
  type SubscriptionView,
} from "@mentor/types";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { DomainError, NotFoundError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { AdminUpdatePlanInput } from "@mentor/validation";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database, DatabaseTx } from "../../../database/drizzle";
import { withServiceContext } from "../../../database/rls";
import type { Env } from "../../../config/env.validation";
import { INVOICE_PORT, type InvoicePort } from "../../../shared/ports/invoice.port";
import {
  PAYMENTS_PORT,
  type PaymentsPort,
  type ProviderEvent,
} from "../../../shared/ports/payments.port";
import { GRACE_PERIOD_DAYS, TxStatus, TxType } from "../domain/payments.constants";
import {
  PaymentFailed,
  PaymentSucceeded,
  PaymentRefunded,
  PaymentsEventTopic,
  SubscriptionActivated,
  SubscriptionCanceled,
  SubscriptionExpired,
} from "../domain/payments.events";
import { resolvePurchaseChannel, type PurchaseChannel } from "../domain/purchase-channel";
import { isStoreProvider, storeProductIdForPlan } from "../domain/store-subscription";
import {
  PaymentEventsRepository,
  PlansRepository,
  SubscriptionsRepository,
  type PlanRow,
  type SubscriptionRow,
} from "../infrastructure/payments.repositories";
import {
  PromotionsService,
  toOfferView,
  type PromotionUserContext,
  type ResolvedOffer,
} from "../../promotions/application/promotions.service";
import { StreakService } from "../../coaching/application/streak.service";
import { UsersService } from "../../identity/application/users.service";
import { computeEntitlement, EntitlementService, hasLostAccess } from "./entitlement.service";
import { FeaturePolicyService } from "./feature-policy.service";
import { InviteSignalRegistry } from "./invite-signal.registry";
import { PhoneTrialService } from "./phone-trial.service";
import { CheckoutService } from "./checkout.service";

/** Identity-owned fields the promotion rules need; the controller crosses that seam, not us. */
export interface CheckoutUser {
  id: string;
  email: string;
  createdAt: Date;
  orgId?: string | null;
}

/** A code the user typed that did not stick must fail loudly, never fall back to the list price. */
const PROMOTION_ERROR_BY_REASON: Partial<Record<PromotionIneligibleReason, ErrorCode>> = {
  DISABLED: ErrorCode.PROMOTION_DISABLED,
  NOT_FOUND: ErrorCode.PROMOTION_NOT_FOUND,
  EXPIRED: ErrorCode.PROMOTION_EXPIRED,
  EXHAUSTED: ErrorCode.PROMOTION_EXHAUSTED,
  // INVITED's phone conditions: the generic "not eligible", the reason travels in `details`.
  PHONE_REQUIRED: ErrorCode.PROMOTION_NOT_ELIGIBLE,
  PHONE_USED: ErrorCode.PROMOTION_NOT_ELIGIBLE,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether this open subscription makes checkout answer PAYMENT_ALREADY_SUBSCRIBED. An unpaid
 * INCOMPLETE checkout is resumed or replaced and a coach-sponsored seat is retired by the user's own
 * purchase, so neither blocks. One definition for checkout AND for every surface that advertises a
 * discount, so none of them can promise a purchase checkout then refuses.
 */
function blocksCheckout(open: SubscriptionRow | undefined): boolean {
  return !!open && open.status !== SubscriptionStatus.INCOMPLETE && open.provider !== SUBSCRIPTION_PROVIDER_SPONSOR;
}

/** A domain event to publish after the webhook transaction commits. */
interface DomainEmit {
  topic: string;
  payload: object;
}

/** Post-commit side-effects of a webhook apply (never run inside the tx → rollback emits nothing). */
export interface WebhookSideEffects {
  emits: DomainEmit[];
  invoice?: {
    sub: SubscriptionRow;
    event: ProviderEvent;
    plan: PlanRow | undefined;
    /** Price agreed at checkout — the invoice must show what was charged, not the list price. */
    expectedMinor: number;
  };
}

/** One billing-ledger row as exposed to the admin (no raw provider payload). */
export interface PaymentTransactionDto {
  id: string;
  type: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface AdminPlanDto {
  id: string;
  name: string;
  periodMonths: number;
  priceMinor: number;
  currency: "TRY";
  trialDays: number;
  /** Sponsored coach seats this plan grants (W8). Read-only: a product shape, not a price. */
  seatCount: number;
  isActive: boolean;
}

/** Admin-facing subscription overview for a user (W6: read state + refund history). */
export interface AdminSubscriptionView {
  subscription: SubscriptionDto | null;
  plan: PlanDto | null;
  entitlement: EntitlementDto;
  transactions: PaymentTransactionDto[];
}

/** Result of an admin refund — the refreshed view + audit-relevant detail (L3). */
export interface RefundResult {
  view: AdminSubscriptionView;
  subscriptionId: string;
  amountMinor: number;
  remainingAfter: number;
}

/** Admin metrics: subscription + revenue snapshot (W6). Money in minor units (kuruş). */
export interface SubscriptionStats {
  byStatus: {
    trialing: number;
    active: number;
    pastDue: number;
    canceled: number;
    expired: number;
    total: number;
  };
  revenueMinor30d: number; // Σ successful renewals, last 30 days (trailing revenue, not normalized MRR)
  refundedMinor: number; // Σ refunds, last 30 days
  payingSubscriptions: number;
  /** payingSubscriptions / total subscriptions (honest "reached paid" ratio, not full trial funnel). */
  conversionRate: number;
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly plansRepo: PlansRepository,
    private readonly subsRepo: SubscriptionsRepository,
    private readonly eventsRepo: PaymentEventsRepository,
    private readonly entitlement: EntitlementService,
    private readonly featurePolicy: FeaturePolicyService,
    private readonly promotions: PromotionsService,
    private readonly streaks: StreakService,
    private readonly events: EventEmitter2,
    private readonly config: ConfigService<Env, true>,
    /** The DB-backed registry (feature flags), distinct from `config` above which is env. */
    private readonly registry: ConfigRegistryService,
    @Inject(PAYMENTS_PORT) private readonly provider: PaymentsPort,
    @Inject(INVOICE_PORT) private readonly invoices: InvoicePort,
    private readonly rewardEvents: PaymentRewardEventsService,
    private readonly phoneTrials: PhoneTrialService,
    private readonly checkoutService: CheckoutService,
    private readonly users: UsersService,
    private readonly inviteSignals: InviteSignalRegistry,
  ) {}

  async listPlans(): Promise<PlanDto[]> {
    const [rows, channelOf] = await Promise.all([
      this.plansRepo.findActive(),
      this.purchaseChannels(),
    ]);
    // A coach plan stays out of the catalog until one of its channels can sell it. Listing a plan
    // nobody can buy anywhere would put a price and a buy button on a promise.
    return rows.flatMap((row) => {
      const channel = channelOf(row);
      return channel.listed ? [toPlanDto(row, channel)] : [];
    });
  }

  /**
   * Reads every channel switch once and returns the per-plan resolver. The catalog, checkout and
   * every promotion surface ask the same question here, so none of them can advertise a purchase
   * another one refuses.
   */
  private async purchaseChannels(): Promise<(plan: Pick<PlanRow, "seatCount">) => PurchaseChannel> {
    const [studentWeb, studentMobile, coachWeb, coachMobile, redirectToMobile] = await Promise.all([
      this.registry.get("payments.web.enabled"),
      this.registry.get("payments.mobile.enabled"),
      this.registry.get("mentorship.seats.billing_enabled"),
      this.registry.get("mentorship.seats.mobile_billing_enabled"),
      this.registry.get("payments.web.redirect_to_mobile"),
    ]);
    const flags = {
      providerEnabled: this.config.get("PAYMENTS_PROVIDER", { infer: true }) !== "disabled",
      studentWeb,
      studentMobile,
      coachWeb,
      coachMobile,
      redirectToMobile,
    };
    return (plan) => resolvePurchaseChannel(plan, flags);
  }

  async listAllPlans(): Promise<AdminPlanDto[]> {
    const rows = await this.plansRepo.findAll();
    return rows.map(toAdminPlanDto);
  }

  async getAdminPlan(id: string): Promise<AdminPlanDto> {
    const row = await this.plansRepo.findById(id);
    if (!row) throw new NotFoundError("Plan");
    return toAdminPlanDto(row);
  }

  async updatePlan(id: string, patch: AdminUpdatePlanInput): Promise<AdminPlanDto> {
    const existing = await this.plansRepo.findById(id);
    if (!existing) throw new NotFoundError("Plan");
    const updated = await this.plansRepo.update(id, patch);
    if (!updated) throw new NotFoundError("Plan");
    return toAdminPlanDto(updated);
  }

  async getView(userId: string, rolesHint?: string[]): Promise<SubscriptionView> {
    const [sub, entitlement, features, trialEligibility, pendingTrialCheckoutUrl] = await Promise.all([
      this.subsRepo.findOpenForUser(userId),
      this.entitlement.getEntitlement(userId, rolesHint),
      this.featurePolicy.listPolicies(),
      this.phoneTrials.eligibility(userId),
      this.phoneTrials.pendingCheckoutUrl(userId),
    ]);
    // Depends on `sub`, so it cannot join the Promise.all above.
    const redemption = sub ? await this.promotions.findActiveForSubscription(sub.id) : undefined;
    return {
      subscription: sub ? toSubscriptionDto(sub) : null,
      entitlement,
      features,
      trialEligibility,
      pendingTrialCheckoutUrl,
      pendingCheckoutUrl: sub?.status === SubscriptionStatus.INCOMPLETE ? sub.checkoutUrl ?? pendingTrialCheckoutUrl : null,
      discount: redemption
        ? {
            listPriceMinor: redemption.listPriceMinor,
            discountMinor: redemption.discountMinor,
            chargedPriceMinor: redemption.chargedPriceMinor,
            periodsRemaining: redemption.periodsRemaining,
          }
        : null,
    };
  }

  /**
   * Admin (W6): a user's subscription + entitlement + recent billing ledger (incl. refunds).
   * Read-only; consumed by the role-gated admin controller.
   */
  async getAdminView(userId: string): Promise<AdminSubscriptionView> {
    const view = await this.getView(userId);
    const plan = view.subscription
      ? await this.plansRepo.findById(view.subscription.planId)
      : undefined;
    const txs = await this.eventsRepo.listForUserAdmin(userId, 50);
    return {
      subscription: view.subscription,
      plan: plan ? toPlanDto(plan, (await this.purchaseChannels())(plan)) : null,
      entitlement: view.entitlement,
      transactions: txs.map(toTxDto),
    };
  }

  /** Admin metrics (W6): subscription counts + 30-day revenue/refunds + conversion. Read-only. */
  /**
   * How many students this user's plan lets them sponsor Premium for (W8 paid seats).
   *
   * Zero unless they hold live paid access: an INCOMPLETE checkout has bought nothing yet, and a
   * SPONSORED row is a seat somebody else is paying for — letting it grant seats of its own would
   * mean a coach could bootstrap a roster out of being coached.
   */
  async paidSeatsFor(userId: string): Promise<number> {
    const sub = await this.subsRepo.findOpenForUser(userId);
    if (!sub || sub.provider === SUBSCRIPTION_PROVIDER_SPONSOR) return 0;
    if (!computeEntitlement(sub, new Date()).isPremium) return 0;
    const plan = await this.plansRepo.findById(sub.planId);
    return plan?.seatCount ?? 0;
  }

  /**
   * Which of these users pay for their own Premium right now (W8's one-payer rule: such a student
   * holds no coach seat). A SPONSOR row is somebody else paying, an INCOMPLETE checkout has bought
   * nothing yet, and a row whose time ran out pays for nothing, so all three are "no". The same
   * `computeEntitlement` the user is shown decides, so the seat and the screen cannot disagree.
   */
  async listSelfPayingUserIds(userIds: readonly string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const now = new Date();
    const open = await this.subsRepo.listOpenForUsers(userIds);
    return new Set(
      open
        .filter(
          (sub) =>
            sub.provider !== SUBSCRIPTION_PROVIDER_SPONSOR &&
            computeEntitlement(sub, now).isPremium,
        )
        .map((sub) => sub.userId),
    );
  }

  async getSubscriptionStats(): Promise<SubscriptionStats> {
    const since30 = new Date(Date.now() - 30 * DAY_MS);
    const [byStatus, revenueMinor30d, refundedMinor, payingSubscriptions] = await Promise.all([
      this.subsRepo.countByStatus(),
      this.eventsRepo.sumRenewalSince(since30),
      this.eventsRepo.sumRefundedSince(since30),
      this.eventsRepo.countPayingSubscriptions(),
    ]);
    const conversionRate = byStatus.total > 0 ? payingSubscriptions / byStatus.total : 0;
    return { byStatus, revenueMinor30d, refundedMinor, payingSubscriptions, conversionRate };
  }

  /**
   * Admin (W6): refund of the user's last successful charge. Calls the provider refund API (fake:
   * deterministic no-op; iyzico: real refund) BEFORE appending a negative-amount REFUND row to the
   * append-only ledger (§3) — a provider failure aborts the record. Never touches the original
   * charge, and does NOT change entitlement (use {@link cancel} to end access). Capped to the
   * remaining refundable amount (last charge − prior refunds).
   */
  async refundLastCharge(
    userId: string,
    amountMinor: number,
    reason: string,
    actorId: string,
  ): Promise<RefundResult> {
    // Stable idempotency key for the whole refund: passed to the provider (dedupes retries) and
    // stored as the ledger providerEventId, so a retried refund maps to one provider operation.
    const idempotencyKey = `admin-refund:${randomUUID()}`;
    // Atomic: read → lock the subscription → re-read cap → provider refund → append, all in ONE
    // service tx. The FOR UPDATE lock serializes concurrent refunds on the same subscription so the
    // cap can't be raced (TOCTOU). The provider call sits inside the tx so its failure rolls back
    // the ledger row (admin-only, single-row lock, rare — an acceptable hold across the call).
    const result = await withServiceContext(this.db, async (tx) => {
      const charges = await this.eventsRepo.listForUserAdmin(userId, 200, tx);
      const lastCharge = charges.find(
        (t) => t.type === TxType.RENEWAL && t.status === TxStatus.SUCCEEDED && t.amountMinor > 0,
      );
      if (!lastCharge) {
        throw new DomainError(ErrorCode.PAYMENT_REFUND_NO_CHARGE, HttpStatus.CONFLICT, { userId });
      }

      const sub = await this.subsRepo.lockById(lastCharge.subscriptionId, tx);
      // Apple and Google refund their own sales; the ledger row arrives with the store's event.
      if (sub && isStoreProvider(sub.provider)) {
        throw new DomainError(ErrorCode.PAYMENT_STORE_MANAGED, HttpStatus.CONFLICT, { userId });
      }

      // Re-read AFTER acquiring the lock so a concurrent refund that committed first is counted.
      const locked = await this.eventsRepo.listForUserAdmin(userId, 200, tx);
      const refundedSoFar = locked
        .filter((t) => t.type === TxType.REFUND && t.subscriptionId === lastCharge.subscriptionId)
        .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);
      const remaining = lastCharge.amountMinor - refundedSoFar;
      if (amountMinor > remaining) {
        throw new DomainError(ErrorCode.PAYMENT_REFUND_EXCEEDS_CHARGE, HttpStatus.BAD_REQUEST, {
          amountMinor,
          remaining,
        });
      }

      // Move the money provider-side first; a provider error throws → tx rolls back, no ledger row.
      const providerRef = sub?.providerRef;
      const { refundRef } = providerRef
        ? await this.provider.refund(providerRef, amountMinor, idempotencyKey)
        : { refundRef: null };

      await this.eventsRepo.appendTransaction(
        {
          subscriptionId: lastCharge.subscriptionId,
          userId,
          type: TxType.REFUND,
          amountMinor: -amountMinor,
          currency: lastCharge.currency,
          status: TxStatus.REFUNDED,
          providerEventId: idempotencyKey,
          raw: { reason, actorId, refundRef, sourcePaymentId: lastCharge.providerEventId },
        },
        tx,
      );

      await this.rewardEvents.append(new PaymentRefunded(userId, lastCharge.subscriptionId, amountMinor, lastCharge.providerEventId), tx);
      return { sourcePaymentId: lastCharge.providerEventId, subscriptionId: lastCharge.subscriptionId, remainingAfter: remaining - amountMinor };
    });

    // Post-commit (same discipline as webhook side-effects): a rolled-back refund emits nothing.
    // Reward reversal is delivered durably by the transactional job above.

    return {
      view: await this.getAdminView(userId),
      subscriptionId: result.subscriptionId,
      amountMinor,
      remainingAfter: result.remainingAfter,
    };
  }

  /**
   * Start checkout (§7): one open subscription per user; trial only ONCE per user —
   * a returning (expired) subscriber re-subscribes without a trial.
   */
  /**
   * Build the signals promotion rules read. Payments- and identity-owned, plus economy's invite
   * signal through the registry (economy imports payments, never the other way round).
   *
   * Advisory, lock-free reads — they price the paywall and seed checkout. The phone that actually
   * keys INVITED's once-per-phone quota is re-read under the account lock inside the reservation.
   */
  private async promotionContext(
    user: CheckoutUser,
    hadAnySubscription: boolean,
    latest: SubscriptionRow | undefined,
  ): Promise<PromotionUserContext> {
    const [invitedAt, hasPaid, phoneFingerprint] = await Promise.all([
      this.inviteSignals.invitedAt(user.id),
      this.eventsRepo.hasPositiveCharge(user.id),
      this.users.getVerifiedPhoneFingerprint(user.id),
    ]);
    return {
      userId: user.id,
      orgId: user.orgId ?? null,
      userCreatedAt: user.createdAt,
      hadAnySubscription,
      // DERIVED, not `latest.status`: nothing writes EXPIRED except the provider's cancel webhook,
      // so a subscription that simply lapsed still reads ACTIVE and the raw status would miss
      // exactly the users WIN_BACK exists for. `hasRunOut` is the same rule the sweeper uses.
      lostPremiumAccess: hasLostAccess(latest ?? null, new Date()),
      invitedAt,
      hasPaid,
      phoneFingerprint,
    };
  }

  /**
   * Studied days for an ACTIVE_DAYS rule. Passed as a thunk so it only runs when a live rule needs
   * it — most checkouts never touch coaching at all. `daily_activity` is coaching-owned, so this
   * goes through its public service; payments never queries that table.
   */
  private activeDatesSupplier(userId: string) {
    return (windowDays: number) => this.streaks.listActiveDatesSince(userId, windowDays);
  }

  /**
   * A code the user typed that did not stick is an error, not a silent fallback to the list price —
   * on the preview AND at checkout, so the message they see while typing is the one that would
   * have stopped the purchase. Localized by the API; the client just displays it.
   */
  private rejectCode(reason: PromotionIneligibleReason | null): never {
    throw new DomainError(
      (reason && PROMOTION_ERROR_BY_REASON[reason]) ?? ErrorCode.PROMOTION_NOT_ELIGIBLE,
      HttpStatus.UNPROCESSABLE_ENTITY,
      reason ? { reason } : undefined,
    );
  }

  /** Per-plan price after promotions. Advisory: checkout re-resolves and re-checks under locks. */
  async resolveOffers(
    user: CheckoutUser,
    code?: string,
    locale?: string,
  ): Promise<PromotionOffersView> {
    const [planRows, hadAny, latest, channelOf] = await Promise.all([
      this.plansRepo.findActive(),
      this.subsRepo.hasAnyForUser(user.id),
      this.subsRepo.findLatestForUser(user.id),
      this.purchaseChannels(),
    ]);
    // A promotion only discounts a web checkout; the stores bill their own price. Advertising a web
    // discount on a plan the web cannot sell would be a promise nobody keeps.
    const sellable = planRows.filter((row) => channelOf(row).purchaseEnabled);
    if (sellable.length === 0) {
      if (code) throw new DomainError(ErrorCode.PAYMENT_DISABLED, HttpStatus.SERVICE_UNAVAILABLE);
      return { offers: {}, available: [] };
    }
    const resolved = await this.promotions.resolveOffers({
      context: await this.promotionContext(user, hadAny, latest),
      plans: sellable.map((row) => ({ id: row.id, name: row.name, priceMinor: row.priceMinor })),
      activeDates: this.activeDatesSupplier(user.id),
      code,
      locale,
    });
    const entries = Object.values(resolved.offers);
    if (code && !entries.some((offer) => offer.promotionId)) {
      this.rejectCode(entries[0]?.reason ?? null);
    }
    const offers: PromotionOffersView["offers"] = {};
    for (const [planId, offer] of Object.entries(resolved.offers)) {
      offers[planId] = toOfferView(offer);
    }
    return { offers, available: resolved.available };
  }

  /**
   * The best discount a lapsed subscriber would get by coming back now, or null.
   *
   * Narrow seam for the win-back notification: a listener must not have to assemble a checkout
   * context. Returns null unless the user genuinely lost access AND a promotion applies, so the
   * caller can stay silent rather than send a commercial message with nothing behind it.
   */
  async findWinBackOffer(userId: string): Promise<PromotionOfferView | null> {
    const [planRows, latest, channelOf] = await Promise.all([
      this.plansRepo.findActive(),
      this.subsRepo.findLatestForUser(userId),
      this.purchaseChannels(),
    ]);
    // hasLostAccess, not hasRunOut: by the time the win-back event fires the row is already
    // EXPIRED, which the sweeper's narrower predicate deliberately ignores.
    if (!latest || !hasLostAccess(latest, new Date())) return null;
    // Same rule as resolveOffers: no push may advertise a discount the web cannot honour.
    const sellable = planRows.filter((row) => channelOf(row).purchaseEnabled);
    if (sellable.length === 0) return null;

    const resolved = await this.promotions.resolveOffers({
      context: {
        userId,
        orgId: null,
        // A lapsed subscriber can never satisfy NEW_USER — `hadAnySubscription` short-circuits it —
        // so the exact signup date cannot change the outcome and we skip the identity round trip.
        userCreatedAt: latest.createdAt,
        hadAnySubscription: true,
        lostPremiumAccess: true,
        // INVITED is for people who never paid; a lapsed subscriber is out, so skip its lookups.
        invitedAt: null,
        hasPaid: true,
        phoneFingerprint: null,
      },
      plans: sellable.map((row) => ({ id: row.id, name: row.name, priceMinor: row.priceMinor })),
      activeDates: this.activeDatesSupplier(userId),
    });

    let best: ResolvedOffer | null = null;
    for (const offer of Object.values(resolved.offers)) {
      if (!offer.promotionId || offer.discountMinor <= 0) continue;
      if (!best || offer.discountMinor > best.discountMinor) best = offer;
    }
    return best ? toOfferView(best) : null;
  }

  /**
   * The friend discount this user would get at web checkout right now, or null.
   *
   * Narrow seam for the invite card, which must show a discount only when checkout honours it. Null
   * for a user checkout refuses (an open subscription, a trial included), while the web sells no plan,
   * and whenever the INVITED rule is not met (never redeemed, already paid, no verified phone, the
   * phone already took it, no live promotion). Only an offer whose winning promotion IS an INVITED one
   * counts: a bigger unrelated discount on the same plan wins at checkout and is not the friend gift.
   */
  async findInviteOffer(userId: string): Promise<PromotionOfferView | null> {
    const [planRows, open, hadAny, latest, channelOf, me] = await Promise.all([
      this.plansRepo.findActive(),
      this.subsRepo.findOpenForUser(userId),
      this.subsRepo.hasAnyForUser(userId),
      this.subsRepo.findLatestForUser(userId),
      this.purchaseChannels(),
      this.users.getMe(userId),
    ]);
    if (blocksCheckout(open)) return null;
    // Same rule as resolveOffers: no card may advertise a discount the web cannot honour.
    const sellable = planRows.filter((row) => channelOf(row).purchaseEnabled);
    if (sellable.length === 0) return null;

    const resolved = await this.promotions.resolveOffers({
      // The full checkout context, not a shortcut: INVITED competes with every other automatic
      // promotion for the same plan, so the other rules must read the user's real signals too.
      context: await this.promotionContext(
        { id: userId, email: me.email, createdAt: new Date(me.createdAt), orgId: me.organizationId },
        hadAny,
        latest,
      ),
      plans: sellable.map((row) => ({ id: row.id, name: row.name, priceMinor: row.priceMinor })),
      activeDates: this.activeDatesSupplier(userId),
    });

    let best: ResolvedOffer | null = null;
    for (const offer of Object.values(resolved.offers)) {
      if (offer.ruleType !== PromotionRuleType.INVITED || offer.discountMinor <= 0) continue;
      if (!best || offer.discountMinor > best.discountMinor) best = offer;
    }
    return best ? toOfferView(best) : null;
  }

  /**
   * The live INVITED promotion a friend could get once they verify their phone, or null. No user
   * context: it names what the rule offers, not whether this person qualifies. Null unless a live,
   * automatic INVITED promotion discounts a plan the web can sell (the same sellable filter as
   * {@link resolveOffers}), so a surface never promises a discount no web checkout can give.
   */
  async previewInviteOffer(): Promise<PromotionSummary | null> {
    const [planRows, channelOf] = await Promise.all([this.plansRepo.findActive(), this.purchaseChannels()]);
    const sellable = planRows.filter((row) => channelOf(row).purchaseEnabled);
    if (sellable.length === 0) return null;
    return this.promotions.previewByRule(
      PromotionRuleType.INVITED,
      sellable.map((row) => ({ id: row.id, name: row.name, priceMinor: row.priceMinor })),
    );
  }

  /**
   * Whether the user holds an open subscription that makes checkout answer PAYMENT_ALREADY_SUBSCRIBED.
   * For surfaces that must not advertise a purchase checkout would then refuse.
   */
  async hasCheckoutBlockingSubscription(userId: string): Promise<boolean> {
    return blocksCheckout(await this.subsRepo.findOpenForUser(userId));
  }

  async checkout(
    user: CheckoutUser,
    planId: string,
    code?: string,
    useTrial?: boolean,
  ): Promise<CheckoutSession> {
    if (this.config.get("PAYMENTS_PROVIDER", { infer: true }) === "disabled") {
      throw new DomainError(ErrorCode.PAYMENT_DISABLED, HttpStatus.SERVICE_UNAVAILABLE);
    }

    const plan = await this.plansRepo.findById(planId);
    // `coach-seat` is active (a sponsored row's FK points at it) and priced 0, so without this it
    // is a self-serve free Premium subscription for anyone who guesses the id. `findActive` only
    // hides it from the catalog; the channel guard below does not cover it either, because it
    // grants no seats and so resolves as an ordinary student plan.
    if (!plan || !plan.isActive || plan.id === COACH_SEAT_PLAN_ID) throw new NotFoundError();
    // The catalog already disables what the web cannot sell; this closes the by-id path, so the
    // channel flags are a real gate rather than a UI convention.
    if (!(await this.purchaseChannels())(plan).purchaseEnabled) {
      throw new DomainError(ErrorCode.PAYMENT_DISABLED, HttpStatus.SERVICE_UNAVAILABLE);
    }

    const resumed = await this.checkoutService.resume(user.id, plan, code, useTrial);
    if (resumed) return resumed;
    const open = await this.subsRepo.findOpenForUser(user.id);
    if (blocksCheckout(open)) {
      throw new DomainError(ErrorCode.PAYMENT_ALREADY_SUBSCRIBED, HttpStatus.CONFLICT);
    }
    const hadAny = await this.subsRepo.hasAnyForUser(user.id);
    // Eligibility precedes retiring a sponsorship or provider I/O.
    const withTrial = await this.phoneTrials.selectTrial(user.id, plan.trialDays, useTrial, hadAny);

    const latest = await this.subsRepo.findLatestForUser(user.id);
    const offers = await this.promotions.resolveOffers({
      context: await this.promotionContext(user, hadAny, latest),
      plans: [{ id: plan.id, name: plan.name, priceMinor: plan.priceMinor }],
      activeDates: this.activeDatesSupplier(user.id),
      code,
    });
    const offer = offers.offers[plan.id]!;
    // Silently charging the list price after the user asked for a specific code would break the
    // pre-purchase disclosure they are about to consent to.
    if (code && !offer.promotionId) this.rejectCode(offer.reason);

    const appUrl = this.config.get("APP_URL", { infer: true });
    return this.checkoutService.start({ user, plan, offer, withTrial, useTrial, code, returnUrl: `${appUrl}/abonelik/sonuc` });
  }
  /** Self-serve cancel (§7): renewal stops; access until period end. Idempotent. */
  async cancel(userId: string, rolesHint?: string[]): Promise<SubscriptionView> {
    const sub = await this.subsRepo.findOpenForUser(userId);
    if (!sub) throw new NotFoundError();
    // Auto-renew of a store purchase is the store's switch; we only mirror what it reports.
    if (isStoreProvider(sub.provider)) throw new DomainError(ErrorCode.PAYMENT_STORE_MANAGED, HttpStatus.CONFLICT);

    if (sub.status === SubscriptionStatus.INCOMPLETE) {
      if (!sub.providerRef) throw new DomainError(ErrorCode.PAYMENT_TRIAL_PENDING, HttpStatus.CONFLICT);
      await this.provider.cancel(sub.providerRef);
      const activatedMeanwhile = await withServiceContext(this.db, async (tx) => {
        const current = await this.subsRepo.lockById(sub.id, tx);
        if (!current || current.status === SubscriptionStatus.EXPIRED) return null;
        if (current.status === SubscriptionStatus.INCOMPLETE) {
          await this.promotions.voidForSubscription(sub.id, tx);
          await this.phoneTrials.releaseForSubscription(sub.id, tx);
          await this.subsRepo.deleteById(sub.id, tx);
          return "removed";
        }
        // Confirmation may win while provider.cancel is in flight. Keep its consumed claim and
        // access history; stopping renewal must never delete something already granted/charged.
        await this.subsRepo.update(sub.id, { status: SubscriptionStatus.CANCELED,
          cancelAtPeriodEnd: true, canceledAt: new Date() }, tx);
        return "activated";
      });
      if (activatedMeanwhile === "activated") this.events.emit(PaymentsEventTopic.SUBSCRIPTION_CANCELED, new SubscriptionCanceled(userId, sub.id, true));
      if (activatedMeanwhile === "removed") this.events.emit(PaymentsEventTopic.SUBSCRIPTION_EXPIRED, new SubscriptionExpired(userId, sub.id, sub.planId));
      return this.getView(userId, rolesHint);
    }

    if (!sub.cancelAtPeriodEnd) {
      if (sub.providerRef) await this.provider.cancel(sub.providerRef);
      await this.subsRepo.update(sub.id, {
        status: SubscriptionStatus.CANCELED,
        cancelAtPeriodEnd: true,
        canceledAt: new Date(),
      });
      this.events.emit(
        PaymentsEventTopic.SUBSCRIPTION_CANCELED,
        new SubscriptionCanceled(userId, sub.id, true),
      );
    }
    return this.getView(userId, rolesHint);
  }

  /**
   * Apply a verified, deduplicated provider event to the state machine within the
   * caller's transaction (`tx`). Side-effects that must NOT happen on rollback —
   * domain-event emits + invoice issuance — are returned for the caller to run AFTER
   * commit (see WebhookService), keeping the DB mutation atomic with the idempotency record.
   */
  async applyProviderEvent(event: ProviderEvent, tx: DatabaseTx): Promise<WebhookSideEffects> {
    const none: WebhookSideEffects = { emits: [] };
    const sub = await this.subsRepo.findByProviderRef(event.providerRef, tx);
    if (!sub) {
      // Unknown ref: log loudly; never 500 the provider (it would retry forever).
      this.logger.warn(`webhook for unknown providerRef=${event.providerRef} (${event.type})`);
      return none;
    }
    const plan = await this.plansRepo.findById(sub.planId, tx);

    switch (event.type) {
      case "checkout_completed": {
        // Verification gate: activate an INCOMPLETE row once the provider confirms the checkout.
        // Idempotent — a row that already advanced past INCOMPLETE is left untouched. The row's
        // trialEndsAt (set at checkout-init) decides trial vs paid activation.
        if (sub.status !== SubscriptionStatus.INCOMPLETE) return none;
        if (sub.trialEndsAt) await this.phoneTrials.consume(sub.id, tx);
        const isTrial = sub.trialEndsAt != null;
        const now = new Date();
        // Checkout time reserves the intended duration; confirmation starts access. A delayed
        // webhook must never turn an explicitly requested trial into an ACTIVE paid purchase.
        const trialDuration = isTrial && sub.currentPeriodStart
          ? sub.trialEndsAt!.getTime() - sub.currentPeriodStart.getTime()
          : 0;
        if (isTrial && trialDuration <= 0) throw new DomainError(ErrorCode.PAYMENT_TRIAL_UNAVAILABLE, HttpStatus.CONFLICT);
        const trialEndsAt = isTrial ? new Date(now.getTime() + trialDuration) : null;
        await this.subsRepo.update(
          sub.id,
          { status: isTrial ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
            ...(isTrial ? { trialEndsAt, currentPeriodStart: now, currentPeriodEnd: trialEndsAt } : {}) },
          tx,
        );
        // The discount stops being provisional once the provider confirms the checkout.
        await this.promotions.markApplied(sub.id, tx);
        return {
          emits: [
            {
              topic: PaymentsEventTopic.SUBSCRIPTION_ACTIVATED,
              payload: new SubscriptionActivated(sub.userId, sub.id, sub.planId),
            },
          ],
        };
      }
      case "trial_started": {
        if (sub.status === SubscriptionStatus.INCOMPLETE) return none;
        await this.eventsRepo.appendTransaction(
          {
            subscriptionId: sub.id,
            userId: sub.userId,
            type: TxType.TRIAL_START,
            amountMinor: 0,
            currency: plan?.currency ?? "TRY",
            status: TxStatus.SUCCEEDED,
            providerEventId: event.eventId,
          },
          tx,
        );
        return none;
      }
      case "payment_succeeded": {
        const now = new Date();
        if (sub.status === SubscriptionStatus.INCOMPLETE && sub.trialEndsAt) await this.phoneTrials.consume(sub.id, tx);
        // Extend from the later of now / current period end so a late renewal webhook
        // never shortens already-paid time (review #2).
        const periodEnd = nextPeriodEnd(now, sub.currentPeriodEnd, plan?.periodMonths ?? 1);
        await this.subsRepo.update(
          sub.id,
          {
            status: sub.cancelAtPeriodEnd ? SubscriptionStatus.CANCELED : SubscriptionStatus.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          },
          tx,
        );
        // The price frozen at checkout — NOT plan.priceMinor, which the admin may have edited
        // since, and which on a discounted subscription would overstate both the append-only
        // ledger (and every revenue stat derived from it) and the e-Arşiv invoice.
        const redemption = await this.promotions.findActiveForSubscription(sub.id, tx);
        const expectedMinor = redemption?.chargedPriceMinor ?? plan?.priceMinor ?? 0;
        const firstPaidCharge = (event.amountMinor ?? expectedMinor) > 0 && !(await this.eventsRepo.hasSuccessfulCharge(sub.userId, tx));
        await this.eventsRepo.appendTransaction(
          {
            subscriptionId: sub.id,
            userId: sub.userId,
            type: TxType.RENEWAL,
            amountMinor: event.amountMinor ?? expectedMinor,
            currency: plan?.currency ?? "TRY",
            status: TxStatus.SUCCEEDED,
            providerEventId: event.eventId,
            raw: event,
          },
          tx,
        );
        if (firstPaidCharge) {
          await this.rewardEvents.append(new PaymentSucceeded(sub.userId, sub.id, event.eventId, event.amountMinor ?? expectedMinor, new Date(event.occurredAt)), tx);
        }
        // Burn one covered charge; at zero the next renewal falls back to the list price.
        // Guarded inside the repository, so a replayed webhook cannot double-decrement.
        if (redemption) await this.promotions.consumePeriod(sub.id, tx);
        return {
          emits: [
            {
              topic: PaymentsEventTopic.SUBSCRIPTION_ACTIVATED,
              payload: new SubscriptionActivated(sub.userId, sub.id, sub.planId),
            },
          ],
          invoice: { sub, event, plan, expectedMinor },
        };
      }
      case "payment_failed": {
        if (sub.status === SubscriptionStatus.INCOMPLETE) {
          // The first checkout was definitively rejected; no access/ledger was granted.
          await this.promotions.voidForSubscription(sub.id, tx);
          await this.phoneTrials.releaseForSubscription(sub.id, tx);
          await this.subsRepo.deleteById(sub.id, tx);
          return { emits: [{ topic: PaymentsEventTopic.SUBSCRIPTION_EXPIRED,
            payload: new SubscriptionExpired(sub.userId, sub.id, sub.planId) }] };
        }
        await this.subsRepo.update(sub.id, { status: SubscriptionStatus.PAST_DUE }, tx);
        // A failed charge does NOT consume a discount period — only a succeeded one does.
        const failedFor = await this.promotions.findActiveForSubscription(sub.id, tx);
        await this.eventsRepo.appendTransaction(
          {
            subscriptionId: sub.id,
            userId: sub.userId,
            type: TxType.RENEWAL,
            amountMinor:
              event.amountMinor ?? failedFor?.chargedPriceMinor ?? plan?.priceMinor ?? 0,
            currency: plan?.currency ?? "TRY",
            status: TxStatus.FAILED,
            providerEventId: event.eventId,
            raw: event,
          },
          tx,
        );
        const base = sub.currentPeriodEnd ?? new Date();
        return {
          emits: [
            {
              topic: PaymentsEventTopic.PAYMENT_FAILED,
              payload: new PaymentFailed(
                sub.userId,
                sub.id,
                new Date(base.getTime() + GRACE_PERIOD_DAYS * DAY_MS),
              ),
            },
          ],
        };
      }
      case "subscription_canceled": {
        if (sub.status === SubscriptionStatus.INCOMPLETE) {
          await this.promotions.voidForSubscription(sub.id, tx);
          await this.phoneTrials.releaseForSubscription(sub.id, tx);
          await this.subsRepo.deleteById(sub.id, tx);
          return { emits: [{ topic: PaymentsEventTopic.SUBSCRIPTION_EXPIRED,
            payload: new SubscriptionExpired(sub.userId, sub.id, sub.planId) }] };
        }
        await this.subsRepo.update(
          sub.id,
          {
            status: SubscriptionStatus.EXPIRED,
            canceledAt: sub.canceledAt ?? new Date(),
          },
          tx,
        );
        return {
          emits: [
            {
              topic: PaymentsEventTopic.SUBSCRIPTION_CANCELED,
              payload: new SubscriptionCanceled(sub.userId, sub.id, false),
            },
          ],
        };
      }
    }
    return none;
  }

  /** Run the post-commit side-effects returned by {@link applyProviderEvent}. */
  async runSideEffects(effects: WebhookSideEffects): Promise<void> {
    for (const e of effects.emits) this.events.emit(e.topic, e.payload);
    if (effects.invoice) {
      await this.issueInvoiceSafely(
        effects.invoice.sub,
        effects.invoice.event,
        effects.invoice.plan,
        effects.invoice.expectedMinor,
      );
    }
  }

  /** Invoice failures must never break webhook processing (provider would retry). */
  private async issueInvoiceSafely(
    sub: SubscriptionRow,
    event: ProviderEvent,
    plan: PlanRow | undefined,
    expectedMinor: number,
  ): Promise<void> {
    const amountMinor = event.amountMinor ?? expectedMinor;
    // `expectedMinor` is floored by MIN_CHARGE_MINOR on any discounted subscription, so a
    // promotion can never make this branch swallow an invoice that is legally required.
    if (!amountMinor) return; // nothing charged
    try {
      await this.invoices.issueForCharge({
        userId: sub.userId,
        userEmail: "", // resolved by the real integrator via identity lookup later
        amountMinor,
        currency: plan?.currency ?? "TRY",
        description: plan?.name ?? sub.planId,
        providerEventId: event.eventId,
      });
    } catch (err) {
      this.logger.error(`invoice issue failed for evt=${event.eventId}: ${String(err)}`);
    }
  }
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Next period end for a renewal: extend from the LATER of `now` and the current period end,
 * so a late-arriving renewal webhook never shortens already-paid time (review #2). A first
 * charge (no prior period, or an expired one) extends from `now`.
 */
export function nextPeriodEnd(now: Date, currentPeriodEnd: Date | null, months: number): Date {
  const base = currentPeriodEnd && currentPeriodEnd.getTime() > now.getTime() ? currentPeriodEnd : now;
  return addMonths(base, months);
}

function toPlanDto(row: PlanRow, channel: PurchaseChannel): PlanDto {
  return {
    id: row.id,
    name: row.name,
    periodMonths: row.periodMonths,
    priceMinor: row.priceMinor,
    currency: row.currency as "TRY",
    trialDays: row.trialDays,
    seatCount: row.seatCount,
    purchaseEnabled: channel.purchaseEnabled,
    redirectToMobile: channel.redirectToMobile,
    storePurchaseEnabled: channel.storePurchaseEnabled,
    storeProductId: storeProductIdForPlan(row.id),
  };
}

function toAdminPlanDto(row: PlanRow): AdminPlanDto {
  return {
    id: row.id,
    name: row.name,
    periodMonths: row.periodMonths,
    priceMinor: row.priceMinor,
    currency: row.currency as "TRY",
    trialDays: row.trialDays,
    seatCount: row.seatCount,
    isActive: row.isActive,
  };
}

function toTxDto(
  row: Awaited<ReturnType<PaymentEventsRepository["listForUserAdmin"]>>[number],
): PaymentTransactionDto {
  return {
    id: row.id,
    type: row.type,
    amountMinor: row.amountMinor,
    currency: row.currency,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

function toSubscriptionDto(row: SubscriptionRow): SubscriptionDto {
  return {
    id: row.id,
    planId: row.planId,
    status: row.status as SubscriptionDto["status"],
    startedAt: row.createdAt.toISOString(),
    trialEndsAt: row.trialEndsAt?.toISOString() ?? null,
    currentPeriodStart: row.currentPeriodStart?.toISOString() ?? null,
    currentPeriodEnd: row.currentPeriodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    sponsored: row.provider === SUBSCRIPTION_PROVIDER_SPONSOR,
    store: isStoreProvider(row.provider) ? row.provider : null,
  };
}
