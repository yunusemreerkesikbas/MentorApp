import { describe, expect, it } from "vitest";
import type { CoachConversationDto } from "@mentor/types";
import { loadOlderChats, mergeLatestChats } from "./coach-conversation-pages";

/** `c1` is the newest chat, `c5` the oldest. */
function chat(age: number): CoachConversationDto {
  return {
    id: `c${age}`,
    title: `Sohbet ${age}`,
    lastMessageAt: new Date(Date.UTC(2027, 0, 30 - age)).toISOString(),
    messageCount: 2,
    origin: null,
  };
}
const chats = (...ages: number[]) => ages.map(chat);
const ids = (items: CoachConversationDto[]) => items.map((item) => item.id);

/** Answers from fixed pages and remembers which ones were asked for. */
function server(pages: Record<number, number[]>, total: number) {
  const asked: number[] = [];
  return {
    asked,
    fetchPage: async (page: number) => {
      asked.push(page);
      return { items: chats(...(pages[page] ?? [])), total };
    },
  };
}

describe("mergeLatestChats", () => {
  it("puts a new chat on top and keeps the older pages", () => {
    expect(ids(mergeLatestChats(chats(2, 3, 4), chats(1, 2), 4))).toEqual(["c1", "c2", "c3", "c4"]);
  });

  it("drops a chat that was deleted on another device", () => {
    expect(ids(mergeLatestChats(chats(1, 2, 3, 4), chats(1, 3), 3))).toEqual(["c1", "c3", "c4"]);
  });

  it("keeps nothing older when page 1 already holds every chat", () => {
    expect(ids(mergeLatestChats(chats(1, 2), chats(1), 1))).toEqual(["c1"]);
  });

  it("is empty after the last chat was deleted elsewhere", () => {
    expect(mergeLatestChats(chats(1, 2), [], 0)).toEqual([]);
  });

  it("moves a chat that was written to again to the top, once", () => {
    const again = { ...chat(3), lastMessageAt: new Date(Date.UTC(2027, 0, 31)).toISOString() };
    expect(ids(mergeLatestChats(chats(1, 2, 3, 4), [again, chat(1)], 4))).toEqual(["c3", "c1", "c2", "c4"]);
  });
});

describe("loadOlderChats", () => {
  it("asks for the page after the loaded rows", async () => {
    const { asked, fetchPage } = server({ 2: [3, 4] }, 4);
    const result = await loadOlderChats(chats(1, 2), 4, fetchPage, 2);
    expect(asked).toEqual([2]);
    expect(ids(result.items)).toEqual(["c3", "c4"]);
    expect(result.total).toBe(4);
  });

  it("skips no chat after one was deleted", async () => {
    const { asked, fetchPage } = server({ 1: [2, 3], 2: [4] }, 3);
    const result = await loadOlderChats(chats(2), 3, fetchPage, 2);
    expect(asked).toEqual([1]);
    expect(ids(result.items)).toEqual(["c3"]);
  });

  it("goes one page further when a page holds nothing new", async () => {
    const { asked, fetchPage } = server({ 2: [2, 3], 3: [4] }, 5);
    const result = await loadOlderChats(chats(1, 2, 3), 5, fetchPage, 2);
    expect(asked).toEqual([2, 3]);
    expect(ids(result.items)).toEqual(["c4"]);
  });

  it("finds the chat that moved up a page when one was deleted on another device", async () => {
    const { fetchPage } = server({ 1: [2, 3], 2: [4] }, 3);
    const result = await loadOlderChats(chats(1, 2), 4, fetchPage, 2);
    expect(ids(result.items)).toEqual(["c3", "c4"]);
  });

  it("stops at the last page", async () => {
    const { asked, fetchPage } = server({ 2: [1, 2] }, 4);
    const result = await loadOlderChats(chats(1, 2), 4, fetchPage, 2);
    expect(asked).toEqual([2]);
    expect(result.items).toEqual([]);
  });
});
