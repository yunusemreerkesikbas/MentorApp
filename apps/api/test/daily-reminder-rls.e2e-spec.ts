import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { ThrottlerStorage } from "@nestjs/throttler";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "./app-harness";
import request from "./browser-request";

const RUN = Date.now();
const ROLE = "daily_reminder_runtime";
const CRON_SECRET = "test-cron-secret-min-32-characters!!";

/**
 * Production connects with a role that RLS filters (database-role-safety.ts); every other suite
 * connects as the superuser, which skips RLS. The daily reminder cron answered 500 in production
 * every day from 2026-11-08 while passing everywhere else. This suite runs it on a NOSUPERUSER
 * NOBYPASSRLS role with one active student, the production shape.
 */
describe("daily reminder cron under the production RLS role (e2e)", () => {
  let app: INestApplication;
  let admin: Pool;
  let accessToken: string;

  beforeAll(async () => {
    const base = new URL(process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test");
    admin = new Pool({ connectionString: base.toString() });
    await admin.query(`do $$ begin create role ${ROLE} login password '${ROLE}' nosuperuser nobypassrls;
      exception when duplicate_object then null; end $$`);
    await admin.query(`grant usage on schema public to ${ROLE}`);
    await admin.query(`grant select, insert, update, delete on all tables in schema public to ${ROLE}`);
    await admin.query(`grant usage, select on all sequences in schema public to ${ROLE}`);
    await admin.query(`grant execute on all functions in schema public to ${ROLE}`);
    const runtime = new URL(base.toString());
    runtime.username = ROLE;
    runtime.password = ROLE;
    process.env.DATABASE_URL = runtime.toString();
    process.env.CRON_SECRET = CRON_SECRET;

    const { AppModule } = await import("../src/app.module");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 1, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = createTestApp(moduleRef, { authRateLimits: false });
    app.useLogger(["error"]);
    await app.init();

    const signup = await request(app.getHttpServer()).post("/v1/auth/signup").send({
      email: `reminder-${RUN}@test.local`, password: "Sifre1234", displayName: `Reminder ${RUN}`,
      kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true,
    });
    expect(signup.status).toBe(201);
    accessToken = signup.body.accessToken;
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await admin?.end();
  });

  it("registers and removes a session-bound Expo token with the restricted runtime role", async () => {
    const token = "ExponentPushToken[prelaunch_fixture_device]";
    const api = request(app.getHttpServer());
    await api.post("/v1/notifications/mobile-push-tokens").set("Authorization", `Bearer ${accessToken}`)
      .send({ token, platform: "android" }).expect(201);
    const row = await admin.query("select session_id from mobile_push_tokens where token = $1", [token]);
    expect(row.rows[0]?.session_id).toEqual(expect.any(String));
    await api.delete("/v1/notifications/mobile-push-tokens").set("Authorization", `Bearer ${accessToken}`)
      .send({ token }).expect(200);
    expect((await admin.query("select id from mobile_push_tokens where token = $1", [token])).rowCount).toBe(0);
  });

  it("dispatches the daily reminder and runs its expiry sweeps", async () => {
    const res = await request(app.getHttpServer())
      .post("/v1/internal/cron/dispatch-daily-reminders")
      .set("x-cron-secret", CRON_SECRET);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.enqueued + res.body.skipped).toBeGreaterThan(0);
  }, 60_000);

  // A pooled connection keeps `app.user_id = ''` after a user transaction ends; the next service
  // write on it must not cast that empty string to uuid.
  it("writes a service notification on a connection a user transaction used before", async () => {
    const { rows: [user] } = await admin.query<{ id: string }>(
      `select id from users where email = $1`, [`reminder-${RUN}@test.local`]);
    const runtime = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    try {
      await runtime.query("begin");
      await runtime.query("select set_config('app.user_id', $1, true)", [user.id]);
      await runtime.query("select count(*) from user_notifications");
      await runtime.query("commit");

      await runtime.query("begin");
      await runtime.query("select set_config('app.role', 'SERVICE', true)");
      const { rows } = await runtime.query(
        `insert into user_notifications (user_id, category, title, body, dedupe_key)
         values ($1, 'SYSTEM', 't', 'b', $2) on conflict do nothing returning id`,
        [user.id, `pooled-${RUN}`]);
      await runtime.query("commit");
      expect(rows).toHaveLength(1);
    } finally {
      await runtime.end();
    }
  }, 60_000);
});
