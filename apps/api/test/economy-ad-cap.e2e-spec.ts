import { randomUUID } from "node:crypto";
import { Currency } from "@mentor/types";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LedgerRepository } from "../src/modules/economy/infrastructure/ledger.repository";
import { economyAuditHarness } from "./fixtures/economy-audit";

describe("Economy: ad Coin outside the rolling cap (real Postgres)", () => {
  let h: Awaited<ReturnType<typeof economyAuditHarness>>;
  let user: Awaited<ReturnType<typeof h.signup>>;
  beforeAll(async () => {
    h = await economyAuditHarness();
  }, 90_000);
  beforeEach(async () => {
    await h.set("economy.enabled", true);
    await h.set("economy.coin.daily_cap", 500);
    await h.set("economy.coin.weekly_cap", 2000);
    await h.set("economy.coin.min_xp_for_coin", 0);
    await h.set("economy.quest.daily_active_reward_coin", 0);
    user = await h.signup();
  });
  afterAll(async () => {
    await h?.app.close();
    await h?.pool.end();
  });

  const organic = (amount: number) =>
    h.economy.grant(user.id, Currency.COIN, amount, {
      reason: "qa.organic",
      refType: "qa.organic",
      refId: randomUUID(),
    });
  const adCoin = async (amount = 25) => {
    const refId = randomUUID();
    const repo = h.app.get(LedgerRepository);
    await repo.withServiceTx(async (tx) => {
      await h.economy.reserveCoinGrantInServiceTx(
        user.id,
        amount,
        { source: "ad_reward", refId, expiresAt: new Date(Date.now() + 60_000) },
        tx,
      );
      await h.economy.settleCoinGrantInServiceTx(
        user.id,
        {
          source: "ad_reward",
          refId,
          reason: "ad.reward.completed",
          ledgerRefType: "ad_reward",
          ledgerRefId: refId,
        },
        tx,
      );
    });
  };
  const coin = async () => (await h.economy.getAdminBalance(user.id)).coinConfirmed;

  it("ad Coin neither hits nor consumes the rolling cap", async () => {
    // (a) organic Coin at the daily cap: ad Coin still lands.
    for (let i = 0; i < 50; i++) await organic(10);
    await expect(organic(10)).rejects.toMatchObject({ code: "ECONOMY_LIMIT_EXCEEDED" });
    for (let i = 0; i < 4; i++) await adCoin();
    expect(await coin()).toBe(600);

    // (b) fresh user: ad Coin first, organic still reaches exactly the cap.
    user = await h.signup();
    for (let i = 0; i < 4; i++) await adCoin();
    for (let i = 0; i < 50; i++) await organic(10);
    expect(await coin()).toBe(600);
    await expect(organic(10)).rejects.toMatchObject({ code: "ECONOMY_LIMIT_EXCEEDED" });
  }, 60_000);
});
