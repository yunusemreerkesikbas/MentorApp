import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paywallHeadlineKey, paywallRows, readPaywallFeature } from "./paywall.ts";

describe("paywall", () => {
  it("lifts the reached feature's row to the top", () => {
    assert.deepEqual(paywallRows("plan.ai"), {
      rows: ["plan", "coach", "notebook", "analysis"],
      highlighted: "plan",
    });
    assert.deepEqual(paywallRows("mood.reflection").rows, ["daily", "coach", "notebook", "analysis", "plan"]);
  });

  it("keeps the default order and headline without a feature", () => {
    assert.equal(paywallRows(undefined).highlighted, undefined);
    assert.equal(paywallHeadlineKey(undefined), "headline");
    assert.equal(paywallHeadlineKey("plan.ai"), "headline_plan");
  });

  it("drops an unknown route param", () => {
    assert.equal(readPaywallFeature("plan.ai"), "plan.ai");
    assert.equal(readPaywallFeature("nope"), undefined);
    assert.equal(readPaywallFeature(["plan.ai"]), undefined);
  });
});
