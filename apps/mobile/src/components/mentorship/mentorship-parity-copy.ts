import { formatMessage } from "../../i18n/index.js";
import { mentorshipParityEn } from "../../i18n/mentorship-en.js";
import { mentorshipParityTr } from "../../i18n/mentorship-tr.js";
import { useLocale } from "../../providers/i18n-provider.js";

export function useMentorshipParityTranslations() {
  const { locale } = useLocale();
  const messages = locale === "tr" ? mentorshipParityTr : mentorshipParityEn;
  return (key: keyof typeof mentorshipParityTr, params?: Record<string, string | number>) =>
    formatMessage(messages[key], params);
}
