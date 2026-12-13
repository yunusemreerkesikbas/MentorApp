import { useCallback } from "react";
import { dropCurrentYear } from "../../lib/community-view.js";
import { formatNotificationTime } from "../../lib/notifications-view.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useCommunityCopy } from "./community-copy.js";

/** "2 sa", "Dün", "1 Aralık": short enough to stay beside a name on a narrow phone. */
export function useShortTime() {
  const { locale } = useLocale();
  const t = useTranslations("notifications");
  const copy = useCommunityCopy();
  return useCallback((iso: string) => dropCurrentYear(formatNotificationTime(iso, locale, {
    timeJustNow: t("time_just_now"),
    timeHoursAgo: (count) => copy("time_hours_short", { count }),
    timeYesterday: t("time_yesterday"),
    timeDaysAgo: (count) => copy("time_days_short", { count }),
  })), [copy, locale, t]);
}
