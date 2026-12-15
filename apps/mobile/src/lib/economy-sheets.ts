import { firstName, todayInIstanbul } from "@mentor/core";
import type { EconomyLedgerEntryView, EconomyUseView } from "@mentor/types";
import type { earnedTr } from "../i18n/earned-tr.ts";
import type { AppLocale } from "../stores/preferences.ts";

type EarnedKey = keyof typeof earnedTr;

/** 1000 → "1.000" / "1,000". */
export function formatCount(value: number, locale: AppLocale): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, locale === "tr" ? "." : ",");
}

/** What stands at the end of a row: a price it can pay, a price it cannot pay yet, "Açık", or nothing. */
export type UseSide = "price" | "short" | "open" | "none";

export interface UseRow {
  id: EconomyUseView["id"];
  side: UseSide;
  cost: number;
  /** 0 to 1, how much of the price is saved up; only drawn for "short". */
  progress: number;
  line: EarnedKey;
  /** Fills `{count}` in `line`. */
  count: number;
  canOpen: boolean;
}

const READY_LINE = {
  COACH_CHAT: "line_chat",
  NOTEBOOK_SLOT: "line_notebook",
  PLAN_PREVIEW: "line_plan",
  DEEP_ANALYSIS: "line_analysis",
} as const satisfies Record<EconomyUseView["id"], EarnedKey>;

const INCLUDED_LINE = {
  ...READY_LINE,
  NOTEBOOK_SLOT: "line_notebook_included",
  DEEP_ANALYSIS: "line_analysis_included",
} as const satisfies Record<EconomyUseView["id"], EarnedKey>;

const UNLOCKED_LINE = {
  ...READY_LINE,
  PLAN_PREVIEW: "line_plan_ready",
  DEEP_ANALYSIS: "line_analysis_unlocked",
} as const satisfies Record<EconomyUseView["id"], EarnedKey>;

/** One row of "Coin ile aç". The status decides, never the cost: the API sends Premium members a cost too. */
export function toUseRow(item: EconomyUseView, coin: number): UseRow {
  const cost = item.cost ?? 0;
  const row = (side: UseSide, line: EarnedKey, count = 0): UseRow => ({
    id: item.id, side, line, count, cost, canOpen: item.canOpen,
    progress: cost > 0 ? Math.min(Math.max(coin / cost, 0), 1) : 0,
  });

  switch (item.status) {
    case "AVAILABLE":
      return row(cost > 0 ? "price" : "none", READY_LINE[item.id]);
    case "INSUFFICIENT_COIN":
      return cost > coin ? row("short", "line_short", cost - coin) : row("none", READY_LINE[item.id]);
    case "PREMIUM_INCLUDED":
    case "INCLUDED":
      return item.id === "COACH_CHAT" && item.dailyRemaining
        ? row("open", "line_chat_left", item.dailyRemaining)
        : row("open", INCLUDED_LINE[item.id]);
    case "ALREADY_UNLOCKED":
      return row("open", UNLOCKED_LINE[item.id]);
    case "LIMIT_REACHED":
      return item.id === "NOTEBOOK_SLOT"
        ? row("none", "line_notebook_limit", item.slotsOwned ?? 0)
        : row("none", "line_analysis_limit");
    case "DAILY_LIMIT_REACHED":
      return row("none", "line_daily_limit");
    case "REVIEW_NOT_READY":
      return row("none", "line_not_ready");
    case "NEEDS_EXAM":
      return row("none", "line_needs_exam");
    default:
      // A Premium member over the message quota also arrives as UNAVAILABLE.
      return row("none", item.id === "COACH_CHAT" && item.dailyRemaining === 0 ? "line_chat_quota" : "line_unavailable");
  }
}

export interface LedgerDay {
  key: string;
  day: "today" | "yesterday" | null;
  /** The date as words, for the days that are neither. */
  label: string;
  entries: EconomyLedgerEntryView[];
}

/** The history in Istanbul days, keeping the API's newest-first order. */
export function groupLedgerByDay(entries: readonly EconomyLedgerEntryView[], now: Date, locale: AppLocale): LedgerDay[] {
  const today = todayInIstanbul(now);
  const yesterday = todayInIstanbul(new Date(now.getTime() - 86_400_000));
  const days: LedgerDay[] = [];
  for (const entry of entries) {
    const at = new Date(entry.createdAt);
    const key = todayInIstanbul(at);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = {
        key,
        day: key === today ? "today" : key === yesterday ? "yesterday" : null,
        label: at.toLocaleDateString(locale === "en" ? "en-GB" : "tr-TR", {
          timeZone: "Europe/Istanbul",
          day: "numeric",
          month: "long",
          ...(key.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
        }),
        entries: [],
      };
      days.push(day);
    }
    day.entries.push(entry);
  }
  return days;
}

export type InviteSeat = { kind: "friend"; name: string } | { kind: "puhu" } | { kind: "empty" };

/** The three seats beside "Sen": the newest friends, else Puhu keeping one, and empty ones to call friends to. */
export function inviteSeats(joined: readonly { displayName: string }[]): InviteSeat[] {
  const seats: InviteSeat[] = joined.slice(0, 3).map((friend) => ({ kind: "friend", name: firstName(friend.displayName) }));
  if (seats.length === 0) seats.push({ kind: "puhu" });
  while (seats.length < 3) seats.push({ kind: "empty" });
  return seats;
}
