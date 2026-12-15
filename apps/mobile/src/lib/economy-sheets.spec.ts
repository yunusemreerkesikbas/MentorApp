import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EconomyLedgerEntryView, EconomyUseId, EconomyUseStatus, EconomyUseView } from "@mentor/types";
import { earnedTr } from "../i18n/earned-tr.ts";
import { formatCount, groupLedgerByDay, inviteSeats, toUseRow } from "./economy-sheets.ts";

const IDS: EconomyUseId[] = ["NOTEBOOK_SLOT", "COACH_CHAT", "DEEP_ANALYSIS", "PLAN_PREVIEW"];
const STATUSES: EconomyUseStatus[] = [
  "AVAILABLE", "INSUFFICIENT_COIN", "PREMIUM_INCLUDED", "INCLUDED", "ALREADY_UNLOCKED",
  "LIMIT_REACHED", "DAILY_LIMIT_REACHED", "UNAVAILABLE", "NEEDS_EXAM", "REVIEW_NOT_READY",
];
const use = (over: Partial<EconomyUseView>): EconomyUseView => ({
  id: "PLAN_PREVIEW", status: "AVAILABLE", cost: 200, premiumIncluded: false, canOpen: true, ...over,
});
const entry = (id: string, createdAt: string): EconomyLedgerEntryView => ({
  id, createdAt, unit: "COIN", amount: 10, reason: "r", status: "CONFIRMED", note: null, title: "t", description: "d",
});

describe("Coin ve XP rows", () => {
  it("has copy for every status of every use", () => {
    for (const id of IDS) {
      for (const status of STATUSES) {
        const { line } = toUseRow(use({ id, status }), 180);
        assert.ok(line in earnedTr, `${id} ${status} → ${line}`);
      }
    }
  });

  it("shows the price when there is enough Coin, and how much is missing when there is not", () => {
    assert.equal(toUseRow(use({}), 200).side, "price");
    const short = toUseRow(use({ status: "INSUFFICIENT_COIN" }), 180);
    assert.equal(short.side, "short");
    assert.equal(short.line, "line_short");
    assert.equal(short.count, 20);
    assert.equal(short.progress, 0.9);
  });

  it("never prices a row a Premium member already has, even when the API sends a cost", () => {
    const row = toUseRow(use({ status: "PREMIUM_INCLUDED", premiumIncluded: true, cost: 200 }), 0);
    assert.equal(row.side, "open");
    assert.equal(row.line, "line_plan");
  });

  it("says the messages ran out instead of 'closed' for a Premium member over the quota", () => {
    const chat = { id: "COACH_CHAT", status: "UNAVAILABLE", cost: null, canOpen: false } as const;
    assert.equal(toUseRow(use({ ...chat, dailyRemaining: 0 }), 0).line, "line_chat_quota");
    assert.equal(toUseRow(use(chat), 0).line, "line_unavailable");
  });

  it("counts messages only when they cost nothing", () => {
    const chat = { id: "COACH_CHAT", dailyRemaining: 20 } as const;
    assert.equal(toUseRow(use({ ...chat, status: "PREMIUM_INCLUDED", cost: null }), 0).line, "line_chat_left");
    assert.equal(toUseRow(use({ ...chat, status: "AVAILABLE", cost: 50 }), 180).line, "line_chat");
  });
});

describe("Coin ve XP history", () => {
  it("groups by the Istanbul day, not the UTC one", () => {
    const now = new Date("2026-12-15T09:00:00Z");
    const days = groupLedgerByDay([
      entry("a", "2026-12-15T07:00:00Z"),
      entry("b", "2026-12-14T21:30:00Z"), // 00:30 on the 15th in Istanbul
      entry("c", "2026-12-14T10:00:00Z"),
      entry("d", "2026-12-12T10:00:00Z"),
      entry("e", "2025-12-31T10:00:00Z"),
    ], now, "tr");
    assert.deepEqual(days.map((d) => [d.day, d.entries.map((e) => e.id).join("")]), [
      ["today", "ab"], ["yesterday", "c"], [null, "d"], [null, "e"],
    ]);
    assert.equal(days[2]!.label, "12 Aralık");
    assert.equal(days[3]!.label, "31 Aralık 2025");
  });

  it("groups digits the way the locale writes them", () => {
    assert.equal(formatCount(210, "tr"), "210");
    assert.equal(formatCount(1000, "tr"), "1.000");
    assert.equal(formatCount(1234567, "en"), "1,234,567");
  });
});

describe("Davet et table", () => {
  it("seats the three newest friends by first name", () => {
    const joined = ["Elif Kaya", "Mert", "Zeynep Su Ay", "Can"].map((displayName) => ({ displayName }));
    assert.deepEqual(inviteSeats(joined), [
      { kind: "friend", name: "Elif" }, { kind: "friend", name: "Mert" }, { kind: "friend", name: "Zeynep" },
    ]);
  });

  it("lets Puhu keep a seat while no friend is named", () => {
    assert.deepEqual(inviteSeats([]).map((s) => s.kind), ["puhu", "empty", "empty"]);
    assert.deepEqual(inviteSeats([{ displayName: "Elif" }]).map((s) => s.kind), ["friend", "empty", "empty"]);
  });
});
