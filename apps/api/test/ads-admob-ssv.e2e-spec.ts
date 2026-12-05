import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigRegistryService } from "../src/common/config/config-registry.service";
import { AdmobSsvKeys } from "../src/modules/ads/infrastructure/admob-ssv-keys";
import { disableAuthRateLimits } from "./app-harness";
import request from "./browser-request";

const RUN = Date.now();
const AD_UNIT = "1234567890";
const KEY_ID = "3335741209";
const PLACEMENT = "dashboard.rewarded.coin";
const CONFIG_OVERRIDES: Record<string, unknown> = {
  "economy.enabled": true,
  "ads.enabled": true,
  "ads.rewarded.enabled": true,
  "ads.placement.dashboard_rewarded_coin.enabled": true,
  "ads.rewarded.web.rollout_percent": 100,
  "ads.rewarded.web.cooldown_seconds": 0,
  "ads.rewarded.require_active_day": false,
  "ads.rewarded.tester_user_ids": "",
};

const signing = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const otherSigning = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const publicPem = signing.publicKey.export({ type: "spki", format: "pem" }).toString();
const fakeKeys = { publicKeyPem: async (keyId: string) => (keyId === KEY_ID ? publicPem : null) };

interface StoredConfigOverride {
  key: string;
  value: unknown;
  updated_by: string | null;
  updated_at: Date;
}

describe("AdMob SSV (e2e)", () => {
  let app: INestApplication;
  let pool: Pool;
  let adminId = "";
  let previousRows: StoredConfigOverride[] = [];
  let backedUp = false;
  const users: string[] = [];

  const serviceQuery = async (sql: string, params: unknown[] = []) => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      const result = await client.query(sql, params);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  };

  const signup = async (label: string) => {
    const response = await request(app.getHttpServer())
      .post("/v1/auth/signup")
      .send({
        email: `ssv-${label}-${RUN}@test.local`,
        password: "Sifre1234",
        displayName: `Ssv ${label}`,
        kvkkAccepted: true,
        termsAccepted: true,
        ageEligibilityConfirmed: true,
      });
    expect(response.status).toBe(201);
    const id = response.body.user.id as string;
    users.push(id);
    // The create route is throttled per IP (6/min); every student gets its own forwarded address.
    const ip = `10.7.${Math.floor(users.length / 250)}.${users.length % 250 + 1}`;
    return {
      id,
      headers: { Authorization: `Bearer ${response.body.accessToken as string}`, "x-client-platform": "mobile", "x-forwarded-for": ip },
    };
  };
  type Student = Awaited<ReturnType<typeof signup>>;

  const createSession = (student: Student, platform: "ANDROID" | "IOS" = "ANDROID") =>
    request(app.getHttpServer())
      .post("/v1/ads/reward-sessions")
      .set(student.headers)
      .send({ placementId: PLACEMENT, platform });

  const offer = async (student: Student) =>
    (await request(app.getHttpServer()).get(`/v1/ads/reward-offers/${PLACEMENT}`).set(student.headers)).body;

  /** The signed text is the percent-DECODED query before &signature= (Tink's reference verifier). */
  const callbackQuery = (
    fields: { sessionId: string; userId: string; transactionId?: string; adUnit?: string; rewardItem?: string; keyId?: string },
    signer = signing.privateKey,
  ) => {
    const pairs: Array<[string, string]> = [
      ["ad_network", "5450213213286189855"],
      ["ad_unit", fields.adUnit ?? AD_UNIT],
      ["custom_data", fields.sessionId],
      ["reward_amount", "1"],
      ["reward_item", fields.rewardItem ?? "Coin"],
      ["timestamp", String(Date.now())],
      ["transaction_id", fields.transactionId ?? randomUUID().replaceAll("-", "")],
      ["user_id", fields.userId],
    ].filter(([, v]) => v !== "") as Array<[string, string]>; // AdMob omits empty user_id/custom_data
    const decoded = pairs.map(([k, v]) => `${k}=${v}`).join("&");
    const encoded = pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
    const signature = sign("sha256", Buffer.from(decoded), signer).toString("base64url");
    return `${encoded}&signature=${signature}&key_id=${fields.keyId ?? KEY_ID}`;
  };
  const callback = (query: string) => request(app.getHttpServer()).get(`/v1/ads/admob/ssv?${query}`);

  const ledgerCount = async (userId: string) =>
    (await serviceQuery("select count(*)::int c from ledger_entries where user_id=$1 and ref_type='ad_reward'", [userId]))
      .rows[0].c as number;
  const sessionRow = async (id: string) =>
    (await serviceQuery(
      `select s.status, s.provider_transaction_id, r.status as reservation_status
       from ad_reward_sessions s left join coin_grant_reservations r on r.ref_id=s.id::text and r.source='ad_reward'
       where s.id=$1`,
      [id],
    )).rows[0] as { status: string; provider_transaction_id: string | null; reservation_status: string };
  const balance = async (student: Student) =>
    (await request(app.getHttpServer()).get(`/v1/ads/reward-sessions/${(await createdFor(student))}`).set(student.headers)).body;
  const lastSession = new Map<string, string>();
  const createdFor = async (student: Student) => lastSession.get(student.id) as string;
  const open = async (student: Student, platform: "ANDROID" | "IOS" = "ANDROID") => {
    const created = await createSession(student, platform);
    expect(created.status).toBe(201);
    lastSession.set(student.id, created.body.id);
    return created.body.id as string;
  };
  const settle = async (student: Student, platform: "ANDROID" | "IOS" = "ANDROID") => {
    const id = await open(student, platform);
    const response = await callback(callbackQuery({ sessionId: id, userId: student.id }));
    expect(response.status).toBe(200);
    return id;
  };

  beforeAll(async () => {
    process.env.ADS_LOCAL_TEST_ENABLED = "false";
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test";
    process.env.ADMOB_REWARDED_AD_UNIT_IDS = AD_UNIT;
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { AppModule } = await import("../src/app.module");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AdmobSsvKeys)
      .useValue(fakeKeys)
      .compile();
    disableAuthRateLimits(moduleRef);
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix("v1");
    app.use(cookieParser());
    (app.getHttpAdapter().getInstance() as { set: (k: string, v: unknown) => void }).set("trust proxy", true);
    await app.init();

    const admin = await signup("admin");
    adminId = admin.id;
    previousRows = (await serviceQuery(
      "select key,value,updated_by,updated_at from config_overrides where key = any($1::text[])",
      [Object.keys(CONFIG_OVERRIDES)],
    )).rows as StoredConfigOverride[];
    backedUp = true;
    const registry = app.get(ConfigRegistryService);
    for (const [key, value] of Object.entries(CONFIG_OVERRIDES)) await registry.set(adminId, key, value);
  }, 90_000);

  afterAll(async () => {
    if (pool && backedUp) {
      await serviceQuery("delete from config_overrides where key = any($1::text[])", [Object.keys(CONFIG_OVERRIDES)]);
      for (const row of previousRows) {
        await serviceQuery(
          "insert into config_overrides (key,value,updated_by,updated_at) values ($1,$2::jsonb,$3,$4)",
          [row.key, JSON.stringify(row.value), row.updated_by, row.updated_at],
        );
      }
    }
    await app?.close();
    await pool?.end();
  });

  it("settles a mobile session once from a signed callback", async () => {
    const student = await signup("settle");
    const before = await offer(student);
    expect(before).toMatchObject({ eligible: true, verification: "SSV" });
    const id = await open(student);
    const pending = await request(app.getHttpServer()).get(`/v1/ads/reward-sessions/${id}`).set(student.headers);
    expect(pending.body).toMatchObject({ id, status: "CREATED", balance: null });

    const response = await callback(callbackQuery({ sessionId: id, userId: student.id }));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });

    const row = await sessionRow(id);
    expect(row.status).toBe("REWARDED");
    expect(row.reservation_status).toBe("SETTLED");
    const ledger = await serviceQuery(
      "select amount from ledger_entries where user_id=$1 and ref_type='ad_reward'",
      [student.id],
    );
    expect(ledger.rows).toHaveLength(1);
    expect(Number(ledger.rows[0].amount)).toBe(25);
    const read = await balance(student);
    expect(read.status).toBe("REWARDED");
    expect(read.balance).toBeGreaterThanOrEqual(25);
  });

  it("replayed callback returns 200 without a second grant", async () => {
    const student = await signup("replay");
    const id = await open(student);
    const query = callbackQuery({ sessionId: id, userId: student.id });
    expect((await callback(query)).status).toBe(200);
    expect((await callback(query)).status).toBe(200);
    const concurrent = await Promise.all([callback(query), callback(query)]);
    expect(concurrent.map((r) => r.status)).toEqual([200, 200]);
    expect(await ledgerCount(student.id)).toBe(1);
  });

  it("two concurrent callbacks with different transactions cannot both grant", async () => {
    const student = await signup("race");
    const id = await open(student);
    const results = await Promise.all([
      callback(callbackQuery({ sessionId: id, userId: student.id, transactionId: randomUUID() })),
      callback(callbackQuery({ sessionId: id, userId: student.id, transactionId: randomUUID() })),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await ledgerCount(student.id)).toBe(1);
  });

  it("percent-encoded reward_item in the raw query still verifies", async () => {
    const student = await signup("encoded");
    const id = await open(student);
    const query = callbackQuery({ sessionId: id, userId: student.id, rewardItem: "Coin ödül" });
    expect(query).toContain("reward_item=Coin%20%C3%B6d%C3%BCl");
    expect((await callback(query)).status).toBe(200);
    expect((await sessionRow(id)).status).toBe("REWARDED");
  });

  it("rejects bad signature, foreign ad unit, other user's session and unknown session", async () => {
    const student = await signup("reject");
    const other = await signup("reject-other");
    const id = await open(student);
    const cases: Array<[string, string]> = [
      ["wrong signer", callbackQuery({ sessionId: id, userId: student.id }, otherSigning.privateKey)],
      ["unknown key", callbackQuery({ sessionId: id, userId: student.id, keyId: "1" })],
      ["foreign unit", callbackQuery({ sessionId: id, userId: student.id, adUnit: "9999999999" })],
      ["other user", callbackQuery({ sessionId: id, userId: other.id })],
      ["unknown session", callbackQuery({ sessionId: randomUUID(), userId: student.id })],
      ["no signature", `ad_unit=${AD_UNIT}&custom_data=${id}&user_id=${student.id}&transaction_id=1`],
      ["unsigned probe", callbackQuery({ sessionId: "", userId: "" }, otherSigning.privateKey)],
    ];
    for (const [label, query] of cases) {
      const response = await callback(query);
      expect(response.status, label).toBe(400);
      expect(response.body.error?.code ?? response.body.code, label).toBe("ADS_SSV_REJECTED");
      expect(JSON.stringify(response.body), label).not.toContain(student.id);
    }
    expect((await callback("")).status).toBe(400);
    expect(await ledgerCount(student.id)).toBe(0);
    expect((await sessionRow(id)).status).toBe("CREATED");
  });

  it("answers 200 to signed callbacks no session of ours can match (AdMob's Verify URL probe)", async () => {
    const student = await signup("probe");
    const id = await open(student);
    for (const query of [
      callbackQuery({ sessionId: "", userId: "", adUnit: "1234567890" }),
      callbackQuery({ sessionId: "not-a-uuid", userId: student.id }),
    ]) {
      expect((await callback(query)).status).toBe(200);
    }
    expect(await ledgerCount(student.id)).toBe(0);
    expect((await sessionRow(id)).status).toBe("CREATED");
  });

  it("refuses callbacks for closed and expired sessions", async () => {
    const closer = await signup("closed");
    const closedId = await open(closer);
    await request(app.getHttpServer()).post(`/v1/ads/reward-sessions/${closedId}/close`).set(closer.headers).expect(201);
    expect((await callback(callbackQuery({ sessionId: closedId, userId: closer.id }))).status).toBe(400);
    expect(await sessionRow(closedId)).toMatchObject({ status: "CLOSED", reservation_status: "RELEASED" });

    const late = await signup("expired");
    const expiredId = await open(late);
    await serviceQuery("update ad_reward_sessions set expires_at=now() - interval '1 minute' where id=$1", [expiredId]);
    expect((await callback(callbackQuery({ sessionId: expiredId, userId: late.id }))).status).toBe(400);
    expect(await sessionRow(expiredId)).toMatchObject({ status: "EXPIRED", reservation_status: "RELEASED" });
    expect(await ledgerCount(closer.id) + (await ledgerCount(late.id))).toBe(0);
  });

  it("a replay with another transaction id after REWARDED is refused", async () => {
    const student = await signup("mismatch");
    const id = await settle(student);
    const second = await callback(callbackQuery({ sessionId: id, userId: student.id, transactionId: randomUUID() }));
    expect(second.status).toBe(400);
    expect(await ledgerCount(student.id)).toBe(1);
  });

  it("a session that was not created for SSV is refused", async () => {
    const student = await signup("notssv");
    const id = await open(student);
    await serviceQuery("update ad_reward_sessions set proof_type='CLIENT_EVENT' where id=$1", [id]);
    expect((await callback(callbackQuery({ sessionId: id, userId: student.id }))).status).toBe(400);
    expect(await sessionRow(id)).toMatchObject({ status: "CREATED", reservation_status: "ACTIVE" });
    expect(await ledgerCount(student.id)).toBe(0);
  });

  it("an empty allow-list refuses every callback", async () => {
    const student = await signup("allowlist");
    const id = await open(student);
    const previous = process.env.ADMOB_REWARDED_AD_UNIT_IDS;
    const env = app.get((await import("@nestjs/config")).ConfigService) as { get: (k: string) => unknown };
    const original = env.get.bind(env);
    (env as { get: unknown }).get = (key: string, ...rest: unknown[]) =>
      key === "ADMOB_REWARDED_AD_UNIT_IDS" ? "" : (original as (k: string, ...r: unknown[]) => unknown)(key, ...rest);
    try {
      expect((await callback(callbackQuery({ sessionId: id, userId: student.id }))).status).toBe(400);
    } finally {
      (env as { get: unknown }).get = original;
      process.env.ADMOB_REWARDED_AD_UNIT_IDS = previous;
    }
    expect((await sessionRow(id)).status).toBe("CREATED");
  });

  it("GET reward-sessions/:id is private to the owner", async () => {
    const student = await signup("read-owner");
    const stranger = await signup("read-stranger");
    const id = await open(student);
    expect((await request(app.getHttpServer()).get(`/v1/ads/reward-sessions/${id}`).set(stranger.headers)).status).toBe(404);
    expect((await request(app.getHttpServer()).get(`/v1/ads/reward-sessions/${id}`)).status).toBe(401);
    expect((await request(app.getHttpServer()).get("/v1/ads/reward-sessions/not-a-uuid").set(student.headers)).status).toBe(400);
  });

  it("complete endpoint refuses an SSV session", async () => {
    const student = await signup("complete");
    const id = await open(student);
    const response = await request(app.getHttpServer()).post(`/v1/ads/reward-sessions/${id}/complete`).set(student.headers);
    expect([409, 422]).toContain(response.status);
    expect((await sessionRow(id)).status).toBe("CREATED");
  });

  it("second create while one is open is ACTIVE_SESSION_EXISTS", async () => {
    const student = await signup("active");
    const id = await open(student);
    const second = await createSession(student);
    expect(second.status).toBe(422);
    expect(JSON.stringify(second.body)).toContain("ACTIVE_SESSION_EXISTS");
    const reservations = await serviceQuery(
      "select count(*)::int c from coin_grant_reservations where user_id=$1 and source='ad_reward'",
      [student.id],
    );
    expect(reservations.rows[0].c).toBe(1);
    expect((await sessionRow(id)).status).toBe("CREATED");
  });

  it("four rewarded per Istanbul day shared across platforms", async () => {
    const student = await signup("daily");
    await settle(student, "ANDROID");
    await settle(student, "ANDROID");
    await settle(student, "IOS");
    await settle(student, "IOS");
    expect(await offer(student)).toMatchObject({ eligible: false, reason: "DAILY_LIMIT_REACHED" });
    const fifth = await createSession(student);
    expect(fifth.status).toBe(422);
    expect(await ledgerCount(student.id)).toBe(4);
  });

  it("tester skips rollout 0", async () => {
    const tester = await signup("tester");
    const regular = await signup("tester-other");
    const registry = app.get(ConfigRegistryService);
    await registry.set(adminId, "ads.rewarded.web.rollout_percent", 0);
    await registry.set(adminId, "ads.rewarded.tester_user_ids", tester.id);
    try {
      expect(await offer(tester)).toMatchObject({ reason: "ELIGIBLE", eligible: true });
      expect(await offer(regular)).toMatchObject({ reason: "ROLLOUT_EXCLUDED", eligible: false });
    } finally {
      await registry.set(adminId, "ads.rewarded.web.rollout_percent", 100);
      await registry.set(adminId, "ads.rewarded.tester_user_ids", "");
    }
  });

  it("study gate", async () => {
    const student = await signup("study");
    const registry = app.get(ConfigRegistryService);
    await registry.set(adminId, "ads.rewarded.require_active_day", true);
    try {
      expect(await offer(student)).toMatchObject({ reason: "STUDY_REQUIRED", eligible: false });
      const session = await request(app.getHttpServer())
        .post("/v1/study-sessions").set(student.headers).send({ preset: "25_5" }).expect(201);
      await serviceQuery("update study_sessions set started_at=now()-interval '30 minutes' where id=$1", [session.body.id]);
      await request(app.getHttpServer())
        .patch(`/v1/study-sessions/${session.body.id}`).set(student.headers)
        .send({ status: "COMPLETED", actualFocusSeconds: 1500 }).expect(200);
      expect(await offer(student)).toMatchObject({ reason: "ELIGIBLE", eligible: true });
    } finally {
      await registry.set(adminId, "ads.rewarded.require_active_day", false);
    }
  });
});
