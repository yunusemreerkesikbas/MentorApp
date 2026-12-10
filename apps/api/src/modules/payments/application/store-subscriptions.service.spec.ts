import { describe, expect, it, vi } from "vitest";
import { PaymentsEventTopic } from "../domain/payments.events";
import type { RevenueCatSubscriber } from "../domain/store-subscription";
import type { SubscriptionRow } from "../infrastructure/payments.repositories";
import { StoreSubscriptionsService } from "./store-subscriptions.service";

const AUTH = "Bearer test-revenuecat-webhook-auth";
const USER = "6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const FUTURE = new Date(Date.now() + 20 * 86_400_000).toISOString();
const PAST = new Date(Date.now() - 2 * 86_400_000).toISOString();

function subscriber(sub: Partial<RevenueCatSubscriber["subscriptions"][string]> = {}): RevenueCatSubscriber {
  return {
    entitlements: { premium: { expires_date: sub.expires_date ?? FUTURE, product_identifier: "premium_monthly" } },
    subscriptions: {
      premium_monthly: {
        expires_date: FUTURE,
        purchase_date: new Date().toISOString(),
        period_type: "normal",
        store: "play_store",
        is_sandbox: false,
        unsubscribe_detected_at: null,
        billing_issues_detected_at: null,
        ...sub,
      },
    },
  };
}
const NONE: RevenueCatSubscriber = { entitlements: {}, subscriptions: {} };

function row(partial: Partial<SubscriptionRow>): SubscriptionRow {
  return {
    id: "sub-1", userId: USER, planId: "premium-monthly", status: "ACTIVE", provider: "PLAY_STORE",
    providerRef: `revenuecat:${USER}`, checkoutUrl: null, checkoutCode: null, sponsorLinkId: null,
    trialEndsAt: null, currentPeriodStart: new Date(), currentPeriodEnd: new Date(FUTURE),
    cancelAtPeriodEnd: false, canceledAt: null, createdAt: new Date(), updatedAt: new Date(),
    ...partial,
  } as SubscriptionRow;
}

function makeService(options: {
  snapshots?: Record<string, RevenueCatSubscriber | Error>;
  open?: Record<string, SubscriptionRow | undefined>;
  firstDelivery?: boolean;
  env?: Record<string, string | undefined>;
} = {}) {
  const tx = { execute: vi.fn(async () => undefined) };
  const db ={ transaction: vi.fn(async (fn: (t: unknown) => unknown) => fn(tx)) };
  const revenueCat = {
    getSubscriber: vi.fn(async (id: string) => {
      const snap = options.snapshots?.[id] ?? NONE;
      if (snap instanceof Error) throw snap;
      return snap;
    }),
  };
  const plansRepo = { findById: vi.fn(async (id: string) => (id === "premium-monthly" ? { id } : undefined)) };
  const subsRepo = {
    findOpenForUser: vi.fn(async (id: string) => options.open?.[id]),
    create: vi.fn(async (data: Partial<SubscriptionRow>) => row({ ...data, id: "sub-new" })),
    update: vi.fn(async () => undefined),
    expireSponsorship: vi.fn(async () => undefined),
    findLatestByProviders: vi.fn(async (id: string) => options.open?.[id] ?? row({ id: "sub-new", userId: id })),
  };
  const eventsRepo = {
    recordWebhookOnce: vi.fn(async () => options.firstDelivery ?? true),
    appendTransaction: vi.fn(async () => undefined),
    hasSuccessfulCharge: vi.fn(async () => false),
    listForUserAdmin: vi.fn(async () => [
      { subscriptionId: "sub-1", type: "RENEWAL", status: "SUCCEEDED", amountMinor: 24999, providerEventId: "revenuecat:evt-0" },
    ]),
  };
  const rewardEvents = { append: vi.fn(async () => undefined) };
  const users = { lockActiveAccount: vi.fn(async () => true) };
  const events = { emit: vi.fn() };
  const env: Record<string, string | undefined> = {
    REVENUECAT_WEBHOOK_AUTH: AUTH,
    REVENUECAT_ENTITLEMENT_ID: "premium",
    ...options.env,
  };
  const config = { get: vi.fn((key: string) => env[key]) };
  const service = new StoreSubscriptionsService(
    db as never, revenueCat as never, plansRepo as never, subsRepo as never, eventsRepo as never,
    rewardEvents as never, users as never, events as never, config as never,
  );
  return { service, revenueCat, subsRepo, eventsRepo, rewardEvents, events };
}

const body = (event: Record<string, unknown>) => ({ api_version: "1.0", event: { id: "evt-1", app_user_id: USER, ...event } });
const topics = (events: { emit: ReturnType<typeof vi.fn> }) => events.emit.mock.calls.map(([topic]) => topic);

it("coalesces overlapping store syncs by account", async () => {
  const { service, revenueCat } = makeService();
  await Promise.all([service.syncUser(USER), service.syncUser(USER)]);
  expect(revenueCat.getSubscriber).toHaveBeenCalledTimes(1);
  await service.syncUser(USER);
  expect(revenueCat.getSubscriber).toHaveBeenCalledTimes(2);
});

describe("StoreSubscriptionsService.handleWebhook", () => {
  it("refuses a delivery without the configured Authorization value", async () => {
    const { service, revenueCat } = makeService();
    await expect(service.handleWebhook("Bearer wrong-value-of-same-len", body({ type: "RENEWAL" }))).rejects.toMatchObject({ code: "PAYMENT_WEBHOOK_INVALID" });
    await expect(service.handleWebhook(undefined, body({ type: "RENEWAL" }))).rejects.toMatchObject({ code: "PAYMENT_WEBHOOK_INVALID" });
    expect(revenueCat.getSubscriber).not.toHaveBeenCalled();
  });

  it("answers 503 while no webhook secret is configured, so RevenueCat retries later", async () => {
    const { service } = makeService({ env: { REVENUECAT_WEBHOOK_AUTH: undefined } });
    await expect(service.handleWebhook(AUTH, body({ type: "RENEWAL" }))).rejects.toMatchObject({ code: "PAYMENT_DISABLED" });
  });

  it("rejects a body without an event id", async () => {
    const { service } = makeService();
    await expect(service.handleWebhook(AUTH, { event: { type: "RENEWAL" } })).rejects.toMatchObject({ code: "PAYMENT_WEBHOOK_INVALID" });
  });

  it("turns a first purchase into an ACTIVE store row, a ledger charge and the first-payment reward", async () => {
    const { service, subsRepo, eventsRepo, rewardEvents, events } = makeService({ snapshots: { [USER]: subscriber() } });

    const result = await service.handleWebhook(AUTH, body({ type: "INITIAL_PURCHASE", price_in_purchased_currency: 249.99, currency: "TRY", purchased_at_ms: Date.now() }));

    expect(result).toEqual({ received: true, duplicate: false });
    expect(subsRepo.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: USER, planId: "premium-monthly", status: "ACTIVE", provider: "PLAY_STORE", providerRef: `revenuecat:${USER}`,
    }), expect.anything());
    expect(eventsRepo.appendTransaction).toHaveBeenCalledWith(expect.objectContaining({
      subscriptionId: "sub-new", type: "RENEWAL", amountMinor: 24999, providerEventId: "revenuecat:evt-1",
    }), expect.anything());
    expect(rewardEvents.append).toHaveBeenCalledTimes(1);
    expect(topics(events)).toEqual([PaymentsEventTopic.SUBSCRIPTION_ACTIVATED]);
  });

  it("applies a replayed event once: the duplicate changes and announces nothing", async () => {
    const { service, subsRepo, eventsRepo, events } = makeService({ snapshots: { [USER]: subscriber() }, firstDelivery: false });

    expect(await service.handleWebhook(AUTH, body({ type: "RENEWAL" }))).toEqual({ received: true, duplicate: true });
    expect(subsRepo.create).not.toHaveBeenCalled();
    expect(eventsRepo.appendTransaction).not.toHaveBeenCalled();
    expect(events.emit).not.toHaveBeenCalled();
  });

  it("records nothing when RevenueCat cannot be read, so its retry can apply the event", async () => {
    const { service, eventsRepo } = makeService({ snapshots: { [USER]: new Error("down") } });

    await expect(service.handleWebhook(AUTH, body({ type: "RENEWAL" }))).rejects.toThrow("down");
    expect(eventsRepo.recordWebhookOnce).not.toHaveBeenCalled();
  });

  it("opens Premium for a sandbox purchase but records no charge and no first-payment reward", async () => {
    const { service, subsRepo, eventsRepo, rewardEvents, events } = makeService({ snapshots: { [USER]: subscriber({ is_sandbox: true }) } });

    const result = await service.handleWebhook(AUTH, body({
      type: "INITIAL_PURCHASE", environment: "SANDBOX", price_in_purchased_currency: 249.99, currency: "TRY", purchased_at_ms: Date.now(),
    }));

    expect(result).toEqual({ received: true, duplicate: false });
    expect(subsRepo.create).toHaveBeenCalledWith(expect.objectContaining({ userId: USER, status: "ACTIVE" }), expect.anything());
    expect(eventsRepo.recordWebhookOnce).toHaveBeenCalledTimes(1);
    expect(eventsRepo.appendTransaction).not.toHaveBeenCalled();
    expect(rewardEvents.append).not.toHaveBeenCalled();
    expect(topics(events)).toEqual([PaymentsEventTopic.SUBSCRIPTION_ACTIVATED]);
  });

  it("expires the store row when the subscription expired", async () => {
    const open = row({});
    const { service, subsRepo, events } = makeService({ open: { [USER]: open }, snapshots: { [USER]: subscriber({ expires_date: PAST }) } });

    await service.handleWebhook(AUTH, body({ type: "EXPIRATION" }));

    expect(subsRepo.update).toHaveBeenCalledWith("sub-1", expect.objectContaining({ status: "EXPIRED" }), expect.anything());
    expect(topics(events)).toEqual([PaymentsEventTopic.SUBSCRIPTION_EXPIRED]);
  });

  it("keeps access to the period end when auto-renew is turned off", async () => {
    const { service, subsRepo, events } = makeService({
      open: { [USER]: row({}) },
      snapshots: { [USER]: subscriber({ unsubscribe_detected_at: new Date().toISOString() }) },
    });

    await service.handleWebhook(AUTH, body({ type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE" }));

    expect(subsRepo.update).toHaveBeenCalledWith("sub-1", expect.objectContaining({ status: "CANCELED", cancelAtPeriodEnd: true }), expect.anything());
    expect(topics(events)).toEqual([PaymentsEventTopic.SUBSCRIPTION_CANCELED]);
  });

  it("starts dunning when the renewal failed after the period ended", async () => {
    const { service, events } = makeService({
      open: { [USER]: row({}) },
      snapshots: { [USER]: subscriber({ expires_date: PAST, billing_issues_detected_at: PAST }) },
    });

    await service.handleWebhook(AUTH, body({ type: "BILLING_ISSUE" }));

    expect(topics(events)).toEqual([PaymentsEventTopic.PAYMENT_FAILED]);
  });

  it("records a store refund with the charge it reverses and ends access", async () => {
    const { service, eventsRepo, rewardEvents } = makeService({
      open: { [USER]: row({}) },
      snapshots: { [USER]: subscriber({ refunded_at: new Date().toISOString() }) },
    });

    await service.handleWebhook(AUTH, body({ type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT", price_in_purchased_currency: -249.99, currency: "TRY" }));

    expect(eventsRepo.appendTransaction).toHaveBeenCalledWith(expect.objectContaining({ type: "REFUND", amountMinor: -24999 }), expect.anything());
    expect(rewardEvents.append).toHaveBeenCalledWith(expect.objectContaining({ sourcePaymentId: "revenuecat:evt-0", amountMinor: 24999 }), expect.anything());
  });

  it("moves a transferred purchase: the old owner loses the row, the new one gets it", async () => {
    const { service, subsRepo } = makeService({
      open: { [OTHER]: row({ id: "sub-old", userId: OTHER }) },
      snapshots: { [OTHER]: NONE, [USER]: subscriber() },
    });

    await service.handleWebhook(AUTH, body({ type: "TRANSFER", app_user_id: undefined, transferred_from: [OTHER], transferred_to: [USER] }));

    expect(subsRepo.update).toHaveBeenCalledWith("sub-old", expect.objectContaining({ status: "EXPIRED" }), expect.anything());
    expect(subsRepo.create).toHaveBeenCalledWith(expect.objectContaining({ userId: USER }), expect.anything());
  });

  it("leaves an open web subscription alone when the same user also bought in a store", async () => {
    const { service, subsRepo } = makeService({
      open: { [USER]: row({ provider: "IYZICO", providerRef: "iyz-1" }) },
      snapshots: { [USER]: subscriber() },
    });

    await service.handleWebhook(AUTH, body({ type: "INITIAL_PURCHASE" }));

    expect(subsRepo.create).not.toHaveBeenCalled();
    expect(subsRepo.update).not.toHaveBeenCalled();
  });

  it("retires a coach-sponsored seat when the student pays for themselves", async () => {
    const { service, subsRepo, events } = makeService({
      open: { [USER]: row({ id: "seat-1", provider: "SPONSOR", planId: "coach-seat" }) },
      snapshots: { [USER]: subscriber() },
    });

    await service.handleWebhook(AUTH, body({ type: "INITIAL_PURCHASE" }));

    expect(subsRepo.expireSponsorship).toHaveBeenCalledWith("seat-1", expect.any(Date), expect.anything());
    expect(subsRepo.create).toHaveBeenCalled();
    expect(topics(events)).toEqual([PaymentsEventTopic.SUBSCRIPTION_EXPIRED, PaymentsEventTopic.SUBSCRIPTION_ACTIVATED]);
  });
});

describe("StoreSubscriptionsService.syncUser", () => {
  it("mirrors a restored trial without waiting for the webhook", async () => {
    const { service, subsRepo, eventsRepo } = makeService({ snapshots: { [USER]: subscriber({ period_type: "trial" }) } });

    await service.syncUser(USER);

    expect(subsRepo.create).toHaveBeenCalledWith(expect.objectContaining({ status: "TRIALING", trialEndsAt: new Date(FUTURE) }), expect.anything());
    expect(eventsRepo.recordWebhookOnce).not.toHaveBeenCalled();
  });

  it("mirrors a sandbox purchase right after the store sheet (TestFlight, App Review)", async () => {
    const { service, subsRepo } = makeService({ snapshots: { [USER]: subscriber({ is_sandbox: true }) } });

    await service.syncUser(USER);

    expect(subsRepo.create).toHaveBeenCalledWith(expect.objectContaining({ userId: USER, status: "ACTIVE" }), expect.anything());
  });

  it("writes nothing for a renewal that changed neither status nor plan", async () => {
    const { service, events } = makeService({ open: { [USER]: row({}) }, snapshots: { [USER]: subscriber() } });

    await service.syncUser(USER);

    expect(events.emit).not.toHaveBeenCalled();
  });
});
