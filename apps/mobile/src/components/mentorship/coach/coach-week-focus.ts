import { weekDates, weekStart } from "@mentor/core";

export function coachWeekFocus(today: string, dailyFocusMinutes: readonly number[]) {
  const days = weekDates(weekStart(today));
  const todayIndex = days.indexOf(today);
  return days.map((date, index) => ({
    date,
    minutes: index <= todayIndex
      ? dailyFocusMinutes[dailyFocusMinutes.length - 1 - (todayIndex - index)] ?? 0
      : null,
  }));
}
