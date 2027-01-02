import { shiftDate, todayInIstanbul } from "./plan-dates.js";

export type ChatHistoryGroup<T> = {
  id: "today" | "yesterday" | "week" | "month";
  /** Unique in the list: the id, or "2026-12" for a month. */
  key: string;
  /** "Ekim" / "Aralık 2026". Null for the three fixed groups, whose names are the app's own strings. */
  label: string | null;
  /** `when` is the sheet's text ("30 Ara Çar"), `shortWhen` the web rail's ("30 Ara"). */
  rows: { chat: T; when: string; shortWhen: string }[];
};

/** Groups chats, newest first, by their Istanbul calendar day. Keeps the order it is given. */
export function groupChatsByDay<T extends { lastMessageAt: string }>(
  chats: readonly T[],
  now: Date,
  locale: string,
): ChatHistoryGroup<T>[] {
  const today = todayInIstanbul(now);
  const yesterday = shiftDate(today, -1);
  const weekStart = shiftDate(today, -6);
  const format = (tag: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { timeZone: "Europe/Istanbul", ...options });
  const tag = locale === "en" ? "en-GB" : "tr-TR";
  const time = format("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const day = format(tag, { day: "numeric", month: "short" });
  const weekday = format(tag, { day: "numeric", month: "short", weekday: "short" });
  const month = format(tag, { month: "long" });
  const monthOfYear = format(tag, { month: "long", year: "numeric" });

  const groups: ChatHistoryGroup<T>[] = [];
  for (const chat of chats) {
    const at = new Date(chat.lastMessageAt);
    const date = todayInIstanbul(at);
    // A day after today only means the server's clock runs ahead of the phone's.
    const id =
      date >= today ? "today" : date === yesterday ? "yesterday" : date >= weekStart ? "week" : "month";
    const key = id === "month" ? date.slice(0, 7) : id;
    let group = groups.find((item) => item.key === key);
    if (!group) {
      const label =
        id === "month" ? (date.slice(0, 4) === today.slice(0, 4) ? month : monthOfYear).format(at) : null;
      group = { id, key, label, rows: [] };
      groups.push(group);
    }
    const shortWhen = (id === "today" || id === "yesterday" ? time : day).format(at);
    group.rows.push({ chat, when: id === "week" ? weekday.format(at) : shortWhen, shortWhen });
  }
  return groups;
}
