import { describe, expect, it } from "vitest";
import { CONFIG_CATALOG, type ConfigKey } from "./config.catalog";

it("defaults to a shared monthly AI budget of 10 USD", () => {
  const budget = CONFIG_CATALOG["ai.budget.monthly_cap_usd_cents"];
  expect(budget.schema.parse(budget.default)).toBe(1_000);
});

// docs/plans/2026-11-01-coin-economy-rebalance-design.md: ×10 denomination, daily Coin, ads ≤ a study day.
describe("2026-11-01 economy rebalance defaults", () => {
  const expected: Record<string, number> = {
    "economy.coin.daily_cap": 500,
    "economy.coin.weekly_cap": 2000,
    "economy.invite.reward_coin": 200,
    "economy.quest.onboarding_reward_coin": 100,
    "economy.quest.daily_ritual_reward_xp": 50,
    "economy.quest.streak_milestone_reward_xp": 250,
    "economy.quest.effort_milestone_reward_xp": 250,
    "economy.quest.weekly_ritual_reward_xp": 200,
    "economy.quest.weekly_allowance_reward_coin": 100,
    "economy.quest.daily_active_reward_coin": 10,
    "economy.coin.ai_chat_cost": 50,
    "economy.coin.plan_preview_cost": 200,
    "economy.coin.streak_freeze_cost": 200,
    "economy.coin.deep_analysis_cost": 250,
    "economy.coin.notebook_slot_cost": 200,
    "forum.xp.accepted_answer": 250,
    "forum.xp.thread_posted": 20,
    "ads.rewarded.web.reward_coin": 25,
    "ads.rewarded.web.daily_limit": 4,
    "ads.rewarded.web.session_ttl_seconds": 900,
  };

  it.each(Object.entries(expected))("%s defaults to %i and passes its own schema", (key, value) => {
    const entry = CONFIG_CATALOG[key as ConfigKey];
    expect(entry?.default).toBe(value);
    expect(entry?.schema.safeParse(value).success).toBe(true);
  });

  it("accepts a 500 Coin ad reward (bounds raised)", () => {
    expect(CONFIG_CATALOG["ads.rewarded.web.reward_coin"].schema.safeParse(500).success).toBe(true);
  });

  it("fits the signup day (profile + email + active day) under the daily Coin cap", () => {
    const value = (key: keyof typeof CONFIG_CATALOG) => CONFIG_CATALOG[key].default as number;
    const signupDay =
      2 * value("economy.quest.onboarding_reward_coin") + value("economy.quest.daily_active_reward_coin");
    expect(signupDay).toBeLessThanOrEqual(value("economy.coin.daily_cap"));
  });

  it("keeps every ad switch off at launch", () => {
    expect(CONFIG_CATALOG["ads.enabled"].default).toBe(false);
    expect(CONFIG_CATALOG["ads.rewarded.enabled"].default).toBe(false);
    expect(CONFIG_CATALOG["ads.placement.dashboard_rewarded_coin.enabled"].default).toBe(false);
  });

  it("adds the mobile rewarded-ad switches", () => {
    expect(CONFIG_CATALOG["ads.rewarded.require_active_day"].default).toBe(true);
    const tester = CONFIG_CATALOG["ads.rewarded.tester_user_ids"];
    expect(tester.default).toBe("");
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    expect(tester.schema.safeParse(`${a},${b}`).success).toBe(true);
    expect(tester.schema.safeParse("").success).toBe(true);
    expect(tester.schema.safeParse("abc").success).toBe(false);
  });
});
