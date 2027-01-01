import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "../src/database/drizzle";
import { ResendBudgetService } from "../src/shared/adapters/email/resend-budget.service";
import { EmailTemplate } from "../src/shared/notifications/constants";
import { EmailQuotaExhaustedError } from "../src/shared/ports/email.port";
import { assertLocalTestDatabase } from "./database-target";

describe("daily Resend capacity across workers", () => {
  const namespace = "mail_test_" + randomUUID().replaceAll("-", "");
  let admin: Pool;
  let pool: Pool;
  let budget: ResendBudgetService;
  let limit = 5;
  let reserve = 2;

  beforeAll(async () => {
    const target = process.env.TEST_DATABASE_URL ?? "postgres://mentor:mentor@localhost:5433/mentor_test";
    assertLocalTestDatabase(target);
    admin = new Pool({ connectionString: target });
    await admin.query(`CREATE SCHEMA ${namespace}`);
    pool = new Pool({ connectionString: target, options: `-c search_path=${namespace}` });
    await pool.query("CREATE TABLE notification_resend_daily_usage (LIKE public.notification_resend_daily_usage INCLUDING ALL)");
    const registry = { get: (key: string) => key.endsWith("daily_limit") ? limit : reserve };
    budget = new ResendBudgetService(createDatabase(pool), registry as never);
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP SCHEMA IF EXISTS ${namespace} CASCADE`);
    await admin?.end();
  });

  it("protects the recovery reserve and total cap under concurrent admissions", async () => {
    await budget.reserve(EmailTemplate.RESET_PASSWORD);
    const general = await Promise.allSettled(Array.from({ length: 10 }, () => budget.reserve(EmailTemplate.VERIFY_EMAIL)));
    expect(general.filter(result => result.status === "fulfilled")).toHaveLength(3);
    const recovery = await Promise.allSettled(Array.from({ length: 5 }, () => budget.reserve(EmailTemplate.RESET_PASSWORD)));
    expect(recovery.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect((await pool.query("select attempts, general_attempts from notification_resend_daily_usage")).rows)
      .toEqual([{ attempts: 5, general_attempts: 3 }]);
  });

  it("handles pause and a reserve above the total before the first send", async () => {
    await pool.query("truncate notification_resend_daily_usage");
    limit = 0;
    await expect(budget.reserve(EmailTemplate.RESET_PASSWORD)).rejects.toThrow("budget exhausted");
    limit = 1;
    reserve = 2;
    await expect(budget.reserve(EmailTemplate.SIGNUP_INVITATION)).rejects.toThrow("budget exhausted");
    await budget.reserve(EmailTemplate.RESET_PASSWORD);
    await expect(budget.reserve(EmailTemplate.RESET_PASSWORD)).rejects.toThrow("budget exhausted");
  });

  it("says when the next UTC day starts, both for a pause and for a used-up day", async () => {
    await pool.query("truncate notification_resend_daily_usage");
    const refuse = () => budget.reserve(EmailTemplate.SIGNUP_INVITATION).catch((error: unknown) => error);
    const nextUtcDay = async () => (await pool.query<{ day: Date }>(
      "select (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC' as day")).rows[0]!.day;
    limit = 0;
    reserve = 0;
    const paused = await refuse();
    limit = 1;
    await budget.reserve(EmailTemplate.SIGNUP_INVITATION);
    const usedUp = await refuse();
    for (const error of [paused, usedUp]) {
      expect(error).toBeInstanceOf(EmailQuotaExhaustedError);
      expect((error as EmailQuotaExhaustedError).resetsAt).toEqual(await nextUtcDay());
    }
  });
});
