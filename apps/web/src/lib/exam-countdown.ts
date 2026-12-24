import { todayInIstanbul } from "@mentor/core";

/**
 * Whole Istanbul days until the exam, 0 on the day and after it. Counted at render time: the calendar
 * response is cached for hours, so its own `daysRemaining` can be from the day before.
 */
export function daysUntilExam(examAt: string, now = new Date()): number {
  return Math.max(0, (Date.parse(examAt.slice(0, 10)) - Date.parse(todayInIstanbul(now))) / 86_400_000);
}
