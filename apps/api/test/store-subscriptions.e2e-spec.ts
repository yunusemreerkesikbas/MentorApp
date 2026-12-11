import { disableAuthRateLimits } from "./app-harness";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Pool } from "pg";
import request from "./browser-request";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigRegistryService } from "../src/common/config/config-registry.service";

const AUTH = "Bearer test-revenuecat-webhook-auth-0000";
const RUN = Date.now();
const evt = (name: string) => `rc_${name}_${RUN}`;
const DAY = 86_400_000;

/**
 * APP-142 Faz 5: App Store / Google Play purchases through RevenueCat against a real Postgres.
 * A local stub stands in for `GET /v1/subscribers/{id}`. Webhooks are production deliveries unless
 * a test sends `environment: SANDBOX`, the way App Review, TestFlight and Play license testers do.
 */
describe("store subscriptions (e2e, RevenueCat)", () => {
  let app: INestApplication;
  let pool: Pool;
  let stub: Server;
  let accessToken = "";
  let userId = "";
  /** What the stubbed RevenueCat answers for the suite's user. */
  let subscriber: object = { entitlements: {}, subscriptions: {} };
  let subscriberReads = 0;

  const premium = (over: Record<string, unknown> = {}) => {
    const expires = new Date(Date.now() + 30 * DAY).toISOString();
    return {
      entitlements: { premium: { expires_date: expires, product_identifier: "premium_monthly" } },
      subscriptions: {
        premium_monthly: {
          expires_date: expires,
          purchase_date: new Date().toISOString(),
          period_type: "normal",
          store: "app_store",
          is_sandbox: false,
          unsubscribe_detected_at: null,
          billing_issues_detected_at: null,
          ...over,
        },
      },
    };
  };

  const webhook = (event: Record<string, unknown>, auth = AUTH) =>
    request(app.getHttpServer())
      .post("/v1/webhooks/revenuecat")
      .set("Authorization", auth)
      .send({ api_version: "1.0", event: { app_user_id: userId, environment: "PRODUCTION", ...event } });

  const view = async () =>
    (await request(app.getHttpServer()).get("/v1/subscription").set({ Authorization: `Bearer ${accessToken}` })).body;

  const ledger = async (eventId: string) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      const { rows } = await c.query(
        "select type, status, amount_minor from payment_transactions where provider_event_id = $1",
        [`revenuecat:${eventId}`],
      );
      await c.query("commit");
      return rows;
    } finally {
      c.release();
    }
  };

  beforeAll(async () => {
    stub = createServer((req, res) => {
      subscriberReads += 1;
      if (req.headers.authorization !== "Bearer test-revenuecat-secret") {
        res.writeHead(401).end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ subscriber }));
    });
    await new Promise<void>((resolve) => stub.listen(0, "127.0.0.1", resolve));

    process.env.PHONE_FINGERPRINT_SECRET = "test-phone-fingerprint-secret-at-least-32-characters";
    process.env.DATABASE_URL =
      process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test";
    process.env.REVENUECAT_SECRET_API_KEY = "test-revenuecat-secret";
    process.env.REVENUECAT_WEBHOOK_AUTH = AUTH;
    process.env.REVENUECAT_API_BASE_URL = `http://127.0.0.1:${(stub.address() as AddressInfo).port}`;
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const { AppModule } = await import("../src/app.module");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    disableAuthRateLimits(moduleRef);
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix("v1");
    app.use(cookieParser());
    await app.init();

    const signup = await request(app.getHttpServer()).post("/v1/auth/signup").send({
      email: `rc-${RUN}@test.local`,
      password: "Sifre1234",
      displayName: "RC Test",
      kvkkAccepted: true,
      termsAccepted: true,
      ageEligibilityConfirmed: true,
    });
    accessToken = signup.body.accessToken;
    userId = signup.body.user.id;
  }, 90_000);

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    await new Promise((resolve) => stub?.close(resolve));
    for (const key of ["REVENUECAT_SECRET_API_KEY", "REVENUECAT_WEBHOOK_AUTH", "REVENUECAT_API_BASE_URL"]) {
      delete process.env[key];
    }
  });

  it("refuses a webhook without the shared secret", async () => {
    expect((await webhook({ id: evt("bad"), type: "TEST" }, "Bearer wrong-secret-0000000000")).status).toBe(401);
  });

  it("opens Premium on a sandbox purchase (App Review, TestFlight) and books no charge", async () => {
    subscriber = premium({ is_sandbox: true });
    const event = { id: evt("sandbox"), type: "INITIAL_PURCHASE", environment: "SANDBOX", price_in_purchased_currency: 249, currency: "TRY" };
    expect((await webhook(event)).status).toBe(200);

    const v = await view();
    expect(v.entitlement.isPremium).toBe(true);
    expect(v.subscription).toMatchObject({ planId: "premium-monthly", status: "ACTIVE", store: "APP_STORE" });
    expect(await ledger(event.id)).toEqual([]);
  });

  it("keeps Premium on a production purchase and books the charge once", async () => {
    subscriber = premium();
    const event = { id: evt("buy"), type: "INITIAL_PURCHASE", period_type: "NORMAL", price_in_purchased_currency: 249, currency: "TRY" };
    const first = await webhook(event);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ received: true, duplicate: false });

    const v = await view();
    expect(v.entitlement.isPremium).toBe(true);
    expect(v.subscription).toMatchObject({ planId: "premium-monthly", status: "ACTIVE", store: "APP_STORE" });

    // RevenueCat delivers at least once: the replay is acknowledged and changes nothing.
    const replay = await webhook(event);
    expect(replay.status).toBe(200);
    expect(replay.body.duplicate).toBe(true);
    expect(await ledger(event.id)).toEqual([{ type: "RENEWAL", status: "SUCCEEDED", amount_minor: 24900 }]);
  });

  it("sends a store subscription to the store instead of cancelling it at iyzico", async () => {
    const res = await request(app.getHttpServer())
      .post("/v1/subscription/cancel")
      .set({ Authorization: `Bearer ${accessToken}` });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("PAYMENT_STORE_MANAGED");
  });

  it("follows a cancel in the store: Premium stays until the period ends", async () => {
    subscriber = premium({ unsubscribe_detected_at: new Date().toISOString() });
    expect((await webhook({ id: evt("cancel"), type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE" })).status).toBe(200);
    const v = await view();
    expect(v.subscription.status).toBe("CANCELED");
    expect(v.entitlement.isPremium).toBe(true);
  });

  it("re-reads RevenueCat when the app syncs after a restore", async () => {
    subscriber = premium();
    const before = subscriberReads;
    const res = await request(app.getHttpServer())
      .post("/v1/subscription/store/sync")
      .set({ Authorization: `Bearer ${accessToken}` });
    expect(res.status).toBe(200);
    expect(subscriberReads).toBe(before + 1);
    expect(res.body.subscription.status).toBe("ACTIVE");
  });

  it("closes Premium when the store subscription expires", async () => {
    const past = new Date(Date.now() - DAY).toISOString();
    subscriber = {
      entitlements: { premium: { expires_date: past, product_identifier: "premium_monthly" } },
      subscriptions: { premium_monthly: { ...premium().subscriptions.premium_monthly, expires_date: past } },
    };
    expect((await webhook({ id: evt("expire"), type: "EXPIRATION" })).status).toBe(200);
    const v = await view();
    expect(v.entitlement.isPremium).toBe(false);
  });

  it("keeps the web checkout while the store hand-off is on, and hands off once web checkout is off", async () => {
    const registry = app.get(ConfigRegistryService);
    const monthly = async () =>
      (await request(app.getHttpServer()).get("/v1/plans")).body.find((p: { id: string }) => p.id === "premium-monthly");
    try {
      await registry.set(userId, "payments.mobile.enabled", true);
      await registry.set(userId, "payments.web.redirect_to_mobile", true);
      expect(await monthly()).toMatchObject({
        purchaseEnabled: true,
        redirectToMobile: false,
        storePurchaseEnabled: true,
        storeProductId: "premium_monthly",
      });

      await registry.set(userId, "payments.web.enabled", false);
      expect(await monthly()).toMatchObject({ purchaseEnabled: false, redirectToMobile: true, storePurchaseEnabled: true });
      const checkout = await request(app.getHttpServer())
        .post("/v1/subscription/checkout")
        .set({ Authorization: `Bearer ${accessToken}` })
        .send({ planId: "premium-monthly" });
      expect(checkout.status).toBe(503);
      expect(checkout.body.code).toBe("PAYMENT_DISABLED");
    } finally {
      await registry.set(userId, "payments.web.enabled", true);
      await registry.set(userId, "payments.web.redirect_to_mobile", false);
      await registry.set(userId, "payments.mobile.enabled", false);
    }
  });
});
