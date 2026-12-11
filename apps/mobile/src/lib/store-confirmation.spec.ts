import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SubscriptionView } from "@mentor/types";
import { awaitStoreConfirmation, isAwaitingStore, subscribeStoreAwait, type StoreAwaitEvent } from "./store-confirmation.ts";

const view = (cancel: boolean): SubscriptionView =>
  ({
    entitlement: { tier: "PREMIUM", isPremium: true, validUntil: null, reason: "ACTIVE" },
    subscription: { cancelAtPeriodEnd: cancel },
  }) as SubscriptionView;

describe("awaitStoreConfirmation", () => {
  it("keeps asking with no page attached and stops once the store's word arrives", async () => {
    const answers = [view(false), view(true)];
    const applied: boolean[] = [];
    const events: string[] = [];
    const off = subscribeStoreAwait((event) => events.push(event));

    awaitStoreConfirmation({
      before: view(false),
      sync: async () => answers.shift() ?? view(true),
      apply: (next) => applied.push(Boolean(next.subscription?.cancelAtPeriodEnd)),
      pollMs: 5,
      limitMs: 1_000,
    });
    assert.equal(isAwaitingStore(), true);
    await new Promise((resolve) => setTimeout(resolve, 40));
    off();

    assert.deepEqual(applied, [false, true]);
    assert.deepEqual(events, ["started", "moved"]);
    assert.equal(isAwaitingStore(), false);
  });

  it("ignores a store response after the wall-clock limit even when native timers have not fired", async (t) => {
    const now = t.mock.method(Date, "now", () => 1_000);
    const events: StoreAwaitEvent[] = [];
    const off = subscribeStoreAwait((event) => events.push(event));
    t.after(off);
    let resolveSync!: (next: SubscriptionView) => void;
    const response = new Promise<SubscriptionView>((resolve) => { resolveSync = resolve; });
    const apply = t.mock.fn();

    awaitStoreConfirmation({
      before: view(false), sync: () => response, apply, pollMs: 6_000, limitMs: 90_000,
    });
    now.mock.mockImplementation(() => 91_001);
    resolveSync(view(true));
    await Promise.resolve();

    assert.equal(apply.mock.callCount(), 0);
    assert.deepEqual(events, ["started", "gave-up"]);
    assert.equal(isAwaitingStore(), false);
  });

  it("gives up after the limit", async () => {
    const events: string[] = [];
    const off = subscribeStoreAwait((event) => events.push(event));
    awaitStoreConfirmation({ before: view(false), sync: async () => view(false), apply: () => {}, pollMs: 5, limitMs: 15 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    off();
    assert.deepEqual(events, ["started", "gave-up"]);
  });
});
