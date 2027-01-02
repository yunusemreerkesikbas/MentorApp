import { disableAuthRateLimits } from "./app-harness";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { Pool } from "pg";
import request from "./browser-request";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { UserRole } from "@mentor/types";
import { CONFIG_CATALOG } from "../src/common/config/config.catalog";
import { buildSystemPrompt } from "../src/modules/ai/domain/ai.constants";
import { RAW_LLM_PORT, type LlmPort } from "../src/modules/ai/domain/llm.port";
import { CoachMessageRepository } from "../src/modules/ai/infrastructure/coach-message.repository";
import { EconomyService } from "../src/modules/economy/application/economy.service";

const RUN = Date.now();
const PREMIUM_PLAN_ID = "9f1c0a10-0000-4000-8000-00000000ai01";
const COIN_CHAT_COST = CONFIG_CATALOG["economy.coin.ai_chat_cost"].default;

/**
 * W3 AI coach chat (e2e, fake LLM): premium flat + earned-coin path, access probe, rate-limits,
 * usage metering. Real Postgres (RLS active). §4 #1 refusal verified on the prompt.
 */
describe("ai coach chat (e2e)", () => {
  let app: INestApplication;
  let pool: Pool;
  let freeToken = "";
  let freeId = "";
  let premiumToken = "";
  let premiumId = "";
  let adminToken = "";
  let brokeToken = "";
  let brokeId = "";
  let rlToken = "";

  const seedCommunityBridgeThread = async (): Promise<string> => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      const zone = await client.query<{ id: string }>(
        `insert into forum_zones (type, title, slug, visibility, created_by)
         values ('CHAT', 'Koç Köprüsü', $1, 'PUBLIC', $2) returning id`,
        [`ai-coach-bridge-${RUN}`, premiumId],
      );
      const tag = await client.query<{ id: string }>(
        `insert into forum_tags (slug, name_tr, name_en, coach_intent, created_by)
         values ($1, 'Planlama', 'Planning', 'PLAN', $2) returning id`,
        [`ai-planlama-${RUN}`, premiumId],
      );
      const thread = await client.query<{ id: string }>(
        `insert into forum_threads (zone_id, author_id, body)
         values ($1, $2, 'FORUM_SECRET_BODY_MUST_NOT_LEAK') returning id`,
        [zone.rows[0]!.id, premiumId],
      );
      await client.query(
        "insert into forum_thread_tags (thread_id, tag_id) values ($1, $2)",
        [thread.rows[0]!.id, tag.rows[0]!.id],
      );
      await client.query("commit");
      return thread.rows[0]!.id;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  };

  const signup = async (label: string) => {
    const email = `ai-${label}-${RUN}@test.local`;
    const res = await request(app.getHttpServer())
      .post("/v1/auth/signup")
      .send({ email, password: "Sifre1234", displayName: `AI ${label}`, kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true });
    return { email, ...(res.body as { accessToken: string; user: { id: string } }) };
  };

  const grantRole = async (userId: string, role: string) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query("update users set roles = array_append(roles,$1) where id=$2", [role, userId]);
      await c.query("commit");
    } finally {
      c.release();
    }
  };

  /**
   * Premium through a real subscription row, not `UserRole.STAFF`.
   *
   * Every account uses Mentor V2. A fresh profile's first GENERAL or CHECK_IN turn answers with
   * a calibration question and does not call the LLM. These suites mark calibration COMPLETED so
   * the premium user still reaches the model.
   */
  const seedSubscription = async (userId: string) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query(
        `insert into plans (id,name,period_months,price_minor,currency,trial_days,is_active)
         values ($1,'AI Test Plan',1,19900,'TRY',7,true) on conflict (id) do nothing`,
        [PREMIUM_PLAN_ID],
      );
      await c.query(
        `insert into subscriptions (user_id,plan_id,status,provider,provider_ref,current_period_start,current_period_end)
         values ($1,$2,'ACTIVE','FAKE',$3, now(), now() + interval '30 days')`,
        [userId, PREMIUM_PLAN_ID, `fake_ai_${userId}`],
      );
      await c.query(
        `insert into coach_profiles (user_id, calibration_status, memory_consent)
         values ($1, 'COMPLETED', 'DECLINED')
         on conflict (user_id) do update set calibration_status = 'COMPLETED'`,
        [userId],
      );
      await c.query("commit");
    } finally {
      c.release();
    }
  };

  const completeCalibration = async (userId: string) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query(
        `insert into coach_profiles (user_id, calibration_status, memory_consent)
         values ($1, 'COMPLETED', 'DECLINED')
         on conflict (user_id) do update set calibration_status = 'COMPLETED'`,
        [userId],
      );
      await c.query("commit");
    } catch (error) {
      await c.query("rollback");
      throw error;
    } finally {
      c.release();
    }
  };

  const grantCoin = async (userId: string, amount: number) => {
    const c = await pool.connect();
    try {
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query(
        `insert into ledger_entries (user_id, unit, amount, reason, status)
         values ($1, 'COIN', $2, 'test.grant', 'CONFIRMED')`,
        [userId, amount],
      );
    } finally {
      c.release();
    }
  };

  const coinBalance = async (userId: string): Promise<number> => {
    const c = await pool.connect();
    try {
      await c.query("select set_config('app.role','SERVICE',true)");
      const res = await c.query(
        `select coalesce(sum(amount),0)::int as n from ledger_entries
         where user_id=$1 and unit='COIN' and status='CONFIRMED'`,
        [userId],
      );
      return res.rows[0]?.n ?? 0;
    } finally {
      c.release();
    }
  };

  const login = async (email: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post("/v1/auth/login")
      .send({ email, password: "Sifre1234" });
    return res.body.accessToken;
  };

  const setConfig = (key: string, value: unknown) =>
    request(app.getHttpServer())
      .patch(`/v1/admin/config/${key}`)
      .set({ Authorization: `Bearer ${adminToken}` })
      .send({ value });

  const aiUsageCount = async (userId: string): Promise<number> => {
    const c = await pool.connect();
    try {
      await c.query("select set_config('app.role','SERVICE',true)");
      const res = await c.query("select count(*)::int as n from ai_usage where user_id=$1", [userId]);
      return res.rows[0]?.n ?? 0;
    } finally {
      c.release();
    }
  };

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test";
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const { AppModule } = await import("../src/app.module");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    disableAuthRateLimits(moduleRef);
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix("v1");
    app.use(cookieParser());
    await app.init();

    const free = await signup("free");
    freeToken = free.accessToken;
    freeId = free.user.id;
    await completeCalibration(freeId);

    const premium = await signup("premium");
    premiumId = premium.user.id;
    await seedSubscription(premiumId);
    premiumToken = await login(premium.email);

    const admin = await signup("admin");
    await grantRole(admin.user.id, UserRole.ADMIN);
    adminToken = await login(admin.email);

    const broke = await signup("broke");
    brokeToken = broke.accessToken;
    brokeId = broke.user.id;
    await completeCalibration(brokeId);
    await grantCoin(brokeId, 2);

    const rl = await signup("rl");
    await seedSubscription(rl.user.id);
    rlToken = await login(rl.email);
  }, 90_000);

  afterAll(async () => {
    if (app && adminToken) {
      await setConfig("forum.coach_bridge.enabled", false);
      await setConfig("forum.enabled", false);
      await setConfig("economy.enabled", false);
    }
    await app?.close();
    await pool?.end();
  });

  const chat = (
    token: string,
    message = "Bugün nasıl çalışmalıyım?",
    clientMessageId?: string,
  ) =>
    request(app.getHttpServer())
      .post("/v1/coach/chat")
      .set({ Authorization: `Bearer ${token}` })
      .send({ message, ...(clientMessageId ? { clientMessageId } : {}) });

  const access = (token: string) =>
    request(app.getHttpServer()).get("/v1/coach/access").set({ Authorization: `Bearer ${token}` });

  it("§4 #1: the system prompt forbids generating official info", () => {
    const prompt = buildSystemPrompt({ examType: "KPSS", daysRemaining: 90, examDateLabel: null });
    expect(prompt).toMatch(/Resmî bilgi ÜRETME/);
    expect(prompt).toContain("/bilgi");
    expect(prompt).toContain("KPSS");
  });

  it("free user with economy off is blocked (403)", async () => {
    await setConfig("economy.enabled", false);
    expect((await chat(freeToken)).status).toBe(403);
  });

  it("blocks Free calibration without access while official and safety replies stay local", async () => {
    await setConfig("economy.enabled", false);
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query("update coach_profiles set calibration_status='NOT_STARTED' where user_id=$1", [freeId]);
      await c.query("commit");
    } finally {
      c.release();
    }
    try {
      const before = await request(app.getHttpServer())
        .get("/v1/coach/conversations")
        .set({ Authorization: `Bearer ${freeToken}` });
      const usageBefore = await aiUsageCount(freeId);
      expect((await chat(freeToken, "Merhaba")).status).toBe(403);
      const streamed = await request(app.getHttpServer())
        .post("/v1/coach/chat/stream")
        .set({ Authorization: `Bearer ${freeToken}` })
        .send({ message: "Merhaba" });
      expect(streamed.status).toBe(403);
      const afterBlocked = await request(app.getHttpServer())
        .get("/v1/coach/conversations")
        .set({ Authorization: `Bearer ${freeToken}` });
      expect(afterBlocked.body).toEqual(before.body);
      for (const message of ["KPSS sınav tarihi ne zaman?", "Kendime zarar vermek istiyorum"]) {
        expect((await chat(freeToken, message)).status).toBe(201);
      }
      expect(await aiUsageCount(freeId)).toBe(usageBefore);
    } finally {
      await completeCalibration(freeId);
    }
  });

  it("keeps local calibration free and blocks regeneration after the earned right is disabled", async () => {
    await setConfig("economy.enabled", false);
    const originalBalance = await coinBalance(freeId);
    await grantCoin(freeId, COIN_CHAT_COST);
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.role','SERVICE',true)");
      await c.query(
        `insert into coach_profiles (user_id,calibration_status,memory_consent)
         values ($1,'NOT_STARTED','DECLINED')
         on conflict (user_id) do update set calibration_status='NOT_STARTED'`,
        [freeId],
      );
      await c.query("commit");
    } finally {
      c.release();
    }
    try {
      await setConfig("economy.enabled", true);
      expect((await access(freeToken)).body).toMatchObject({ canChat: true, mode: "COIN" });
      const balanceBefore = await coinBalance(freeId);
      const usageBefore = await aiUsageCount(freeId);
      const first = await chat(freeToken, "Merhaba");
      const repeated = await chat(freeToken, "Merhaba");
      expect(first.status).toBe(201);
      expect(repeated.status).toBe(201);
      expect(first.body.model).toBe("mentor-calibration");
      expect(repeated.body.model).toBe("mentor-calibration");
      expect(await coinBalance(freeId)).toBe(balanceBefore);
      expect(await aiUsageCount(freeId)).toBe(usageBefore);

      const conversationId = first.body.conversationId as string;
      const messages = () => request(app.getHttpServer())
        .get(`/v1/coach/conversations/${conversationId}/messages`)
        .set({ Authorization: `Bearer ${freeToken}` });
      const before = await messages();
      expect(before.status).toBe(200);
      await setConfig("economy.enabled", false);
      expect((await access(freeToken)).body.canChat).toBe(false);
      const regenerate = await request(app.getHttpServer())
        .post(`/v1/coach/conversations/${conversationId}/regenerate/stream`)
        .set({ Authorization: `Bearer ${freeToken}` });
      expect(regenerate.status).toBe(403);
      expect((await messages()).body).toEqual(before.body);
    } finally {
      await setConfig("economy.enabled", false);
      await grantCoin(freeId, originalBalance - await coinBalance(freeId));
      await completeCalibration(freeId);
    }
  });

  it("GET /coach/access reflects premium vs coin vs none", async () => {
    await setConfig("economy.enabled", true);
    await grantCoin(freeId, COIN_CHAT_COST);

    const premiumAccess = await access(premiumToken);
    expect(premiumAccess.status).toBe(200);
    expect(premiumAccess.body.mode).toBe("PREMIUM");
    expect(premiumAccess.body.canChat).toBe(true);
    expect(typeof premiumAccess.body.dailyMessagesRemaining).toBe("number");

    const coinAccess = await access(freeToken);
    expect(coinAccess.status).toBe(200);
    expect(coinAccess.body.mode).toBe("COIN");
    expect(coinAccess.body.canChat).toBe(true);
    expect(coinAccess.body.chatCost).toBe(COIN_CHAT_COST);
  });

  it("premium user gets a reply and coin ledger is unchanged", async () => {
    const before = await coinBalance(premiumId);
    const res = await chat(premiumToken);
    expect(res.status).toBe(201);
    expect(typeof res.body.reply).toBe("string");
    expect(res.body.reply.length).toBeGreaterThan(0);
    expect(res.body.model).toBe("fake");
    // Default message contains "nasıl" → fake adapter appends the FOLLOWUP marker; the backend
    // must strip it from the reply text and surface it as the ephemeral followUps field.
    expect(res.body.followUps).toHaveLength(2);
    expect(res.body.reply).not.toContain("<<");
    expect(await aiUsageCount(premiumId)).toBeGreaterThan(0);
    expect(await coinBalance(premiumId)).toBe(before);

    const history = await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${res.body.conversationId}/messages`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(history.status).toBe(200);
    expect(
      history.body.items.map((message: { role: string }) => message.role),
    ).toEqual(["COACH", "USER"]);
  });

  it("community bridge persists structural origin and reloads a public-safe source", async () => {
    await setConfig("forum.enabled", true);
    await setConfig("forum.coach_bridge.enabled", true);
    const threadId = await seedCommunityBridgeThread();

    const bridge = await request(app.getHttpServer())
      .get(`/v1/forum/threads/${threadId}/coach-bridge`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(bridge.status).toBe(200);
    expect(bridge.body.intent).toBe("PLAN");
    expect(JSON.stringify(bridge.body)).not.toMatch(/FORUM_SECRET|author|body|comment|profile/i);

    const sent = await request(app.getHttpServer())
      .post("/v1/coach/chat")
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({
        message: "Planımı uygulanabilir hâle getirelim.",
        contextCommunityThreadId: threadId,
      });
    expect(sent.status).toBe(201);

    const history = await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${sent.body.conversationId}/messages`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(history.status).toBe(200);
    expect(history.body.origin).toEqual({
      type: "COMMUNITY_THREAD",
      refId: threadId,
      meta: { intent: "PLAN", tagSlug: `ai-planlama-${RUN}` },
    });
    expect(history.body.communitySource.intent).toBe("PLAN");
    expect(JSON.stringify(history.body)).not.toContain("FORUM_SECRET_BODY_MUST_NOT_LEAK");

    const usageBeforeTask = await aiUsageCount(premiumId);
    const coinsBeforeTask = await coinBalance(premiumId);
    const createdTask = await request(app.getHttpServer())
      .post(`/v1/coach/conversations/${sent.body.conversationId}/plan-tasks`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({
        title: "Bugün 20 soru",
        subject: "Türkçe",
        // Untrusted provenance is ignored; the response must use the server-resolved source.
        threadId: "00000000-0000-4000-8000-0000000000ff",
        intent: "STRATEGY",
        zoneType: "QA",
      });
    expect(createdTask.status).toBe(201);
    expect(createdTask.body.origin).toEqual({
      type: "COMMUNITY_COACH",
      conversationId: sent.body.conversationId,
      threadId,
      intent: "PLAN",
      zoneType: "CHAT",
    });
    expect(await aiUsageCount(premiumId)).toBe(usageBeforeTask);
    expect(await coinBalance(premiumId)).toBe(coinsBeforeTask);

    // Accepting the coach's own "Plana ekle" in this chat keeps the community source (F-04).
    const proposal = (history.body.items as Array<{ id: string; role: string; action?: { type: string } | null }>)
      .find((message) => message.role === "COACH" && message.action?.type === "CREATE_PLAN_TASK");
    expect(proposal, "fake coach proposes a plan task").toBeTruthy();
    const accepted = await request(app.getHttpServer())
      .post(`/v1/coach/messages/${proposal!.id}/action`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ decision: "ACCEPT" });
    expect(accepted.status).toBe(201);
    expect(accepted.body).not.toHaveProperty("conversationId");
    const acceptedTask = await pool.query(
      "select origin_type, origin_ref_id, origin_meta from plan_tasks where id=$1",
      [accepted.body.resultRefId],
    );
    expect(acceptedTask.rows[0]).toMatchObject({
      origin_type: "COMMUNITY_COACH",
      origin_ref_id: sent.body.conversationId,
      origin_meta: { threadId, intent: "PLAN", zoneType: "CHAT", coachMessageId: proposal!.id },
    });
    const retried = await request(app.getHttpServer())
      .post(`/v1/coach/messages/${proposal!.id}/action`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ decision: "ACCEPT" });
    expect(retried.body.resultRefId).toBe(accepted.body.resultRefId);

    const updatedTask = await request(app.getHttpServer())
      .patch(`/v1/plan-tasks/${createdTask.body.id}`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ title: "Bugün 25 soru", status: "DONE" });
    expect(updatedTask.status).toBe(200);
    expect(updatedTask.body.origin).toEqual(createdTask.body.origin);

    // Approving the AI's own "Plana ekle" card in this community chat files a COMMUNITY_COACH task.
    const seed = await pool.connect();
    let actionMessageId: string;
    try {
      await seed.query("begin");
      await seed.query("select set_config('app.role','SERVICE',true)");
      const inserted = await seed.query(
        `insert into coach_messages (user_id, conversation_id, role, content, action, action_status)
         values ($1, $2, 'COACH', 'Planına ekleyelim mi?', $3::jsonb, 'PROPOSED') returning id`,
        [
          premiumId,
          sent.body.conversationId,
          JSON.stringify({
            type: "CREATE_PLAN_TASK",
            label: "Plana ekle",
            payload: { title: "Onaydan gelen görev", subject: "Türkçe" },
          }),
        ],
      );
      actionMessageId = inserted.rows[0].id;
      await seed.query("commit");
    } finally {
      seed.release();
    }
    const approved = await request(app.getHttpServer())
      .post(`/v1/coach/messages/${actionMessageId}/action`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ decision: "ACCEPT" });
    expect(approved.status).toBe(201);
    expect(approved.body).not.toHaveProperty("conversationId");
    const plan = await request(app.getHttpServer())
      .get("/v1/plan-tasks")
      .set({ Authorization: `Bearer ${premiumToken}` });
    const approvedTask = (plan.body.items as { id: string; origin: Record<string, unknown> }[]).find(
      (t) => t.id === approved.body.resultRefId,
    );
    expect(approvedTask?.origin).toEqual({
      type: "COMMUNITY_COACH",
      conversationId: sent.body.conversationId,
      threadId,
      intent: "PLAN",
      zoneType: "CHAT",
    });

    await request(app.getHttpServer())
      .post(`/v1/coach/conversations/${sent.body.conversationId}/plan-tasks`)
      .set({ Authorization: `Bearer ${freeToken}` })
      .send({ title: "Başkasının konuşması" })
      .expect(404);

    await setConfig("forum.coach_bridge.enabled", false);
    await request(app.getHttpServer())
      .post(`/v1/coach/conversations/${sent.body.conversationId}/plan-tasks`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ title: "Bayrak kapalı" })
      .expect(404);
    await setConfig("forum.coach_bridge.enabled", true);

    await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${sent.body.conversationId}/messages`)
      .set({ Authorization: `Bearer ${freeToken}` })
      .expect(404);

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      await client.query("update forum_threads set deleted_at=now() where id=$1", [threadId]);
      await client.query("commit");
    } finally {
      client.release();
    }
    const unavailable = await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${sent.body.conversationId}/messages`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(unavailable.status).toBe(200);
    expect(unavailable.body.origin.refId).toBe(threadId);
    expect(unavailable.body.communitySource).toBeNull();
    await request(app.getHttpServer())
      .post(`/v1/coach/conversations/${sent.body.conversationId}/plan-tasks`)
      .set({ Authorization: `Bearer ${premiumToken}` })
      .send({ title: "Silinmiş kaynaktan görev" })
      .expect(404);
  });

  it("free user with coin spends on chat (201, balance drops)", async () => {
    await setConfig("economy.enabled", true);
    await grantCoin(freeId, COIN_CHAT_COST);
    const before = await coinBalance(freeId);
    const res = await chat(freeToken);
    expect(res.status).toBe(201);
    expect(await coinBalance(freeId)).toBe(before - COIN_CHAT_COST);
  });

  it("free user with insufficient coin → 422 INSUFFICIENT_COIN", async () => {
    await setConfig("economy.enabled", true);
    const res = await chat(brokeToken);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("INSUFFICIENT_COIN");
  });

  it("free coin daily rate-limit → 429 after the cap", async () => {
    await setConfig("economy.enabled", true);
    await grantCoin(brokeId, 100);
    await setConfig("ai.chat.free_coin_daily_limit", 1);
    try {
      expect((await chat(brokeToken)).status).toBe(201);
      expect((await chat(brokeToken)).status).toBe(429);
    } finally {
      await setConfig("ai.chat.free_coin_daily_limit", 5);
    }
  });

  it("rejects a reused Coin request before another model call or history write", async () => {
    await setConfig("economy.enabled", true);
    await grantCoin(brokeId, 20);
    const msgId = randomUUID();
    expect((await chat(brokeToken, "Merhaba", msgId)).status).toBe(201);
    const afterFirstBal = await coinBalance(brokeId);
    const usageAfterFirst = await aiUsageCount(brokeId);
    const replay = await chat(brokeToken, "Merhaba tekrar", msgId);
    expect(replay.status).toBe(409);
    expect(replay.body.code).toBe("CONFLICT");
    const streamed = await request(app.getHttpServer()).post("/v1/coach/chat/stream")
      .set({ Authorization: `Bearer ${brokeToken}` }).send({ message: "Bir başka soru", clientMessageId: msgId });
    expect(streamed.status).toBe(409);
    expect(streamed.body.code).toBe("CONFLICT");
    expect(await coinBalance(brokeId)).toBe(afterFirstBal);
    expect(await aiUsageCount(brokeId)).toBe(usageAfterFirst);
  });

  it("disabled AI refuses deep-analysis offers and purchases without taking Coin", async () => {
    await setConfig("coaching.weekly_recap.access_enabled", false);
    await setConfig("economy.enabled", true);
    await setConfig("ai.enabled", false);
    const before = await coinBalance(brokeId);
    const examId = "00000000-0000-4000-8000-000000000001";
    try {
      for (const result of [
        await request(app.getHttpServer()).get(`/v1/economy/deep-analysis?examId=${examId}`).set({ Authorization: `Bearer ${brokeToken}` }),
        await request(app.getHttpServer()).post("/v1/economy/deep-analysis").set({ Authorization: `Bearer ${brokeToken}` }).send({ examId }),
      ]) {
        expect(result.status).toBe(404);
        expect(result.body.code).toBe("AI_DISABLED");
      }
      expect(await coinBalance(brokeId)).toBe(before);
    } finally {
      await setConfig("ai.enabled", true);
      await setConfig("coaching.weekly_recap.access_enabled", true);
    }
  });

  it("only one user wins a concurrent global spend-reference collision", async () => {
    await grantCoin(freeId, 10);
    await grantCoin(brokeId, 10);
    const before = await coinBalance(freeId) + await coinBalance(brokeId);
    const economy = app.get(EconomyService);
    const ref = { reason: "test.concurrent.spend", refType: "test.concurrent.spend", refId: `collision-${RUN}` };
    const results = await Promise.all([
      economy.spend(freeId, 5, ref), economy.spend(brokeId, 5, ref),
    ]);
    expect(results.filter(result => result.alreadySpent)).toHaveLength(1);
    expect(await coinBalance(freeId) + await coinBalance(brokeId)).toBe(before - 5);
  });

  it("ai.enabled=false → 404 (global kill-switch)", async () => {
    await setConfig("ai.enabled", false);
    expect((await chat(premiumToken)).status).toBe(404);
    await setConfig("ai.enabled", true);
  });

  it("admits just one concurrent request for the last Premium monthly slot", async () => {
    expect((await setConfig("ai.chat.monthly_limit", 1)).status).toBe(200);
    try {
      const replies = await Promise.all([chat(rlToken), chat(rlToken)]);
      expect(replies.map((reply) => reply.status).sort()).toEqual([201, 429]);
      const conversationId = replies.find((reply) => reply.status === 201)!.body.conversationId;
      const blocked = await access(rlToken);
      expect(blocked.body).toMatchObject({
        canChat: false,
        dailyMessagesRemaining: 19,
        monthlyMessagesRemaining: 0,
        reason: "AI_CHAT_QUOTA_EXCEEDED",
        retryAt: expect.any(String),
      });

      const stream = await request(app.getHttpServer())
        .post("/v1/coach/chat/stream")
        .set({ Authorization: `Bearer ${rlToken}` })
        .send({ message: "Bugün nasıl çalışmalıyım?" });
      const regenerate = await request(app.getHttpServer())
        .post(`/v1/coach/conversations/${conversationId}/regenerate/stream`)
        .set({ Authorization: `Bearer ${rlToken}` });
      expect(stream.status).toBe(429);
      expect(regenerate.status).toBe(429);
      expect((await chat(rlToken, "KPSS sınav tarihi ne zaman?")).status).toBe(201);
    } finally {
      await setConfig("ai.chat.monthly_limit", 100);
    }

    expect((await setConfig("ai.chat.daily_limit", 1)).status).toBe(200);
    try {
      expect((await chat(rlToken)).status).toBe(429);
    } finally {
      await setConfig("ai.chat.daily_limit", 20);
    }
  });

  it("counts a provider failure after dispatch against the Premium quota", async () => {
    const student = await signup("interrupted");
    await seedSubscription(student.user.id);
    const token = await login(student.email);
    expect((await setConfig("ai.chat.monthly_limit", 1)).status).toBe(200);
    const provider = app.get<LlmPort>(RAW_LLM_PORT);
    const complete = vi.spyOn(provider, "complete").mockRejectedValueOnce(new Error("provider interrupted"));
    try {
      expect((await chat(token)).status).toBe(500);
      expect((await chat(token)).status).toBe(429);
      expect(complete).toHaveBeenCalledTimes(1);
      expect((await access(token)).body.monthlyMessagesRemaining).toBe(0);
    } finally {
      complete.mockRestore();
      await setConfig("ai.chat.monthly_limit", 100);
    }
  });

  it("rolls back a new conversation when exchange insertion fails", async () => {
    const title = `Rollback thread ${RUN}`;
    const messages = app.get(CoachMessageRepository);

    await expect(
      messages.persistExchange(
        premiumId,
        { kind: "new", title },
        "Kullanıcı mesajı",
        {
          content: undefined as never,
          model: "fake",
          sources: [],
        },
      ),
    ).rejects.toBeDefined();

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      const result = await client.query<{ count: number }>(
        "select count(*)::int as count from coach_conversations where user_id=$1 and title=$2",
        [premiumId, title],
      );
      expect(result.rows[0]?.count).toBe(0);
      await client.query("commit");
    } finally {
      client.release();
    }
  });
  it("hides legacy empty conversations from list and direct history", async () => {
    const client = await pool.connect();
    let emptyConversationId = "";
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      const inserted = await client.query<{ id: string }>(
        "insert into coach_conversations (user_id, title) values ($1, $2) returning id",
        [premiumId, "Legacy empty thread"],
      );
      emptyConversationId = inserted.rows[0]!.id;
      await client.query("commit");
    } finally {
      client.release();
    }

    const conversations = await request(app.getHttpServer())
      .get("/v1/coach/conversations?page=1&pageSize=20")
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(conversations.status).toBe(200);
    expect(
      conversations.body.items.some(
        (conversation: { id: string }) =>
          conversation.id === emptyConversationId,
      ),
    ).toBe(false);
    expect(conversations.body.total).toBe(conversations.body.items.length);

    const history = await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${emptyConversationId}/messages`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(history.status).toBe(404);
  });
  it("counts each conversation's own messages in the list", async () => {
    const client = await pool.connect();
    const ids: string[] = [];
    try {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      for (const messages of [1, 3]) {
        const inserted = await client.query<{ id: string }>(
          "insert into coach_conversations (user_id, title) values ($1, $2) returning id",
          [premiumId, `Counted thread ${messages}`],
        );
        ids.push(inserted.rows[0]!.id);
        await client.query(
          `insert into coach_messages (user_id, conversation_id, role, content)
           select $1, $2, 'USER', 'Merhaba' from generate_series(1, $3::int)`,
          [premiumId, inserted.rows[0]!.id, messages],
        );
      }
      await client.query("commit");

      const conversations = await request(app.getHttpServer())
        .get("/v1/coach/conversations?page=1&pageSize=20")
        .set({ Authorization: `Bearer ${premiumToken}` });
      expect(conversations.status).toBe(200);
      const counts = ids.map(
        (id) =>
          conversations.body.items.find((conversation: { id: string }) => conversation.id === id)
            ?.messageCount,
      );
      expect(counts).toEqual([1, 3]);
    } finally {
      await client.query("begin");
      await client.query("select set_config('app.role','SERVICE',true)");
      await client.query("delete from coach_conversations where id = any($1::uuid[])", [ids]);
      await client.query("commit");
      client.release();
    }
  });
  it("regenerate replaces the last coach reply in place (SSE; count stable, feedback reset)", async () => {
    const first = await chat(premiumToken);
    expect(first.status).toBe(201);
    const convId = first.body.conversationId as string;

    const regen = await request(app.getHttpServer())
      .post(`/v1/coach/conversations/${convId}/regenerate/stream`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(regen.status).toBe(201); // Nest @Post default — same as chat/stream

    expect(regen.text).toContain('"done"');
    expect(regen.text).not.toContain("<<");

    const messages = await request(app.getHttpServer())
      .get(`/v1/coach/conversations/${convId}/messages`)
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(messages.status).toBe(200);
    expect(messages.body.total).toBe(2); // still one USER + one COACH row
    const coachRow = messages.body.items.find((m: { role: string }) => m.role === "COACH");
    expect(coachRow.feedback).toBeNull();

    const bogus = await request(app.getHttpServer())
      .post("/v1/coach/conversations/00000000-0000-4000-8000-00000000dead/regenerate/stream")
      .set({ Authorization: `Bearer ${premiumToken}` });
    expect(bogus.status).toBe(404);
  });

  it("plan draft: premium gets a clamped 7-day preview; free is 403; nothing persisted", async () => {
    const draft = (token: string) =>
      request(app.getHttpServer())
        .post("/v1/coach/plan-draft")
        .set({ Authorization: `Bearer ${token}` })
        .send({ note: "hafta sonu yoğunum" });

    const res = await draft(premiumToken);
    expect(res.status).toBe(201);
    expect(res.body.model).toBe("fake");
    expect(Array.isArray(res.body.days)).toBe(true);
    expect(res.body.days.length).toBeGreaterThan(0);
    for (const day of res.body.days) {
      expect(day.tasks.length).toBeGreaterThan(0);
      expect(day.tasks.length).toBeLessThanOrEqual(3);
      expect(typeof day.tasks[0].title).toBe("string");
    }

    expect((await draft(freeToken)).status).toBe(403);
  });

  it("daily greeting: premium generates once then hits the day cache; free is 403", async () => {
    const greet = (token: string) =>
      request(app.getHttpServer())
        .post("/v1/coach/daily-greeting")
        .set({ Authorization: `Bearer ${token}` });

    const first = await greet(premiumToken);
    expect(first.status).toBe(200);
    expect(first.body.greeting.length).toBeGreaterThan(0);
    expect(first.body.model).not.toBe("cache");

    const second = await greet(premiumToken);
    expect(second.status).toBe(200);
    expect(second.body.greeting).toBe(first.body.greeting);
    expect(second.body.model).toBe("cache");

    expect((await greet(freeToken)).status).toBe(403);
  });
});
