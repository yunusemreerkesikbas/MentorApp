import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupChatsByDay, revertFailedChoice } from "../dist/index.js";

const NOW = new Date("2027-01-02T11:00:00Z"); // 14:00 in Istanbul
const chat = (lastMessageAt: string) => ({ id: lastMessageAt, lastMessageAt });

/** One chat in, its group and texts out. */
function place(lastMessageAt: string, locale = "tr", now = NOW) {
  const [group, ...rest] = groupChatsByDay([chat(lastMessageAt)], now, locale);
  assert.equal(rest.length, 0);
  assert.ok(group);
  const row = group.rows[0];
  return [group.id, group.key, group.label, row?.when, row?.shortWhen];
}

describe("groupChatsByDay", () => {
  it("places a chat by its Istanbul day, not by hours passed", () => {
    assert.deepEqual(place("2027-01-02T10:42:00Z"), ["today", "today", null, "13:42", "13:42"]);
    assert.deepEqual(place("2027-01-01T21:05:00Z"), ["today", "today", null, "00:05", "00:05"]);
    assert.deepEqual(place("2027-01-01T20:59:00Z"), ["yesterday", "yesterday", null, "23:59", "23:59"]);
  });

  it("keeps days two to six in the week and moves day seven to its month", () => {
    assert.deepEqual(place("2026-12-31T20:59:00Z"), ["week", "week", null, "31 Ara Per", "31 Ara"]);
    assert.deepEqual(place("2026-12-27T12:00:00Z"), ["week", "week", null, "27 Ara Paz", "27 Ara"]);
    assert.deepEqual(place("2026-12-26T12:00:00Z"), ["month", "2026-12", "Aralık 2026", "26 Ara", "26 Ara"]);
  });

  it("treats a server clock ahead of the phone as today", () => {
    assert.deepEqual(place("2027-01-02T21:30:00Z"), ["today", "today", null, "00:30", "00:30"]);
  });

  it("leaves the year out for a month of this year", () => {
    const now = new Date("2026-11-20T09:00:00Z");
    assert.equal(place("2026-10-05T12:00:00Z", "tr", now)[2], "Ekim");
    assert.equal(place("2026-10-05T12:00:00Z", "en", now)[2], "October");
  });

  it("writes English dates", () => {
    assert.deepEqual(place("2026-12-27T12:00:00Z", "en"), ["week", "week", null, "Sun 27 Dec", "27 Dec"]);
    assert.deepEqual(place("2026-12-26T12:00:00Z", "en"), ["month", "2026-12", "December 2026", "26 Dec", "26 Dec"]);
  });

  it("shares one group between chats of the same month and keeps their order", () => {
    const chats = [
      chat("2027-01-02T10:00:00Z"),
      chat("2026-12-20T10:00:00Z"),
      chat("2026-12-18T10:00:00Z"),
      chat("2026-11-30T10:00:00Z"),
    ];
    assert.deepEqual(
      groupChatsByDay(chats, NOW, "tr").map((group) => [group.key, group.rows.map((row) => row.chat.id)]),
      [
        ["today", ["2027-01-02T10:00:00Z"]],
        ["2026-12", ["2026-12-20T10:00:00Z", "2026-12-18T10:00:00Z"]],
        ["2026-11", ["2026-11-30T10:00:00Z"]],
      ],
    );
  });

  it("returns nothing for no chats", () => {
    assert.deepEqual(groupChatsByDay([], NOW, "tr"), []);
  });
});

describe("revertFailedChoice", () => {
  it("puts back only the field that failed", () => {
    assert.deepEqual(revertFailedChoice({ a: 2, b: 5 }, { a: 2 }, { a: 1, b: 1 }), { a: 1, b: 5 });
  });

  it("keeps a later choice made while the first one was saving", () => {
    assert.deepEqual(revertFailedChoice({ a: 3, b: 1 }, { a: 2 }, { a: 1, b: 1 }), { a: 3, b: 1 });
  });
});
