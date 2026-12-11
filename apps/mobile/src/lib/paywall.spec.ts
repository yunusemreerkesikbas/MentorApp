import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { NotebookLimitsDto, SubscriptionView } from "@mentor/types";
import {
  notebookLimit,
  paywallHeadlineKey,
  paywallLimitCopy,
  paywallRows,
  premiumLocked,
  readPaywallFeature,
  readPaywallLimit,
} from "./paywall.ts";

const FREE: NotebookLimitsDto = {
  isPremium: false, maxPages: 3, maxCustomNotebooks: 2, customNotebookCount: 2, maxEntries: 5, entryCount: 5,
  photoUploadEnabled: false, maxPhotos: 4, photoCount: 4,
} as NotebookLimitsDto;
const view = (isPremium: boolean, freeEnabled = false) =>
  ({ entitlement: { isPremium }, features: { "daily.greeting": { freeEnabled } } }) as unknown as SubscriptionView;

describe("paywall", () => {
  it("lifts the reached feature's row to the top", () => {
    assert.deepEqual(paywallRows("plan.ai"), {
      rows: ["plan", "coach", "notebook", "analysis", "adfree"],
      highlighted: "plan",
    });
    assert.deepEqual(paywallRows("mood.reflection").rows, ["daily", "coach", "notebook", "analysis", "plan", "adfree"]);
    assert.equal(paywallRows(undefined).rows.at(-1), "adfree");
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

  it("names the notebook limit a free student hit, as the web shells do", () => {
    assert.deepEqual(notebookLimit(FREE, "custom"), { kind: "custom", max: 2 });
    assert.deepEqual(notebookLimit(FREE, "entry"), { kind: "entry", max: 5 });
    assert.deepEqual(notebookLimit(FREE, "photo"), { kind: "photo", max: 4 });
    assert.deepEqual(notebookLimit(FREE, "page", 3), { kind: "page", max: 3 });
    assert.equal(notebookLimit(FREE, "page", 2), null);
    assert.equal(notebookLimit({ ...FREE, entryCount: 4 }, "entry"), null);
    assert.equal(notebookLimit({ ...FREE, photoUploadEnabled: true, photoCount: 1 }, "photo"), null);
    assert.equal(notebookLimit({ ...FREE, maxEntries: null }, "entry"), null);
    assert.equal(notebookLimit({ ...FREE, isPremium: true }, "custom"), null);
    assert.equal(notebookLimit(undefined, "custom"), null);
  });

  it("opens the notebook row with the limit's own words", () => {
    assert.equal(paywallRows(undefined, { kind: "entry", max: 5 }).highlighted, "notebook");
    assert.deepEqual(paywallLimitCopy({ kind: "page", max: 3 }), { headline: "limit_page_title", subtitle: "limit_page" });
    assert.deepEqual(paywallLimitCopy({ kind: "custom", max: 0 }), { headline: "limit_custom_title", subtitle: "limit_custom_premium_only" });
    assert.deepEqual(paywallLimitCopy({ kind: "photo", max: 0 }), { headline: "limit_photo_title", subtitle: "limit_photo_premium_only" });
    assert.deepEqual(readPaywallLimit("entry", "5"), { kind: "entry", max: 5 });
    assert.equal(readPaywallLimit("nope", "5"), undefined);
    assert.equal(readPaywallLimit("entry", "x"), undefined);
  });

  it("locks a Premium extra only for a loaded free view with the AI coach on (web)", () => {
    assert.equal(premiumLocked(true, view(false), "daily.greeting"), true);
    assert.equal(premiumLocked(true, view(true), "daily.greeting"), false);
    assert.equal(premiumLocked(true, view(false, true), "daily.greeting"), false);
    assert.equal(premiumLocked(true, null, "daily.greeting"), false);
    assert.equal(premiumLocked(false, view(false), "daily.greeting"), false);
  });
});
