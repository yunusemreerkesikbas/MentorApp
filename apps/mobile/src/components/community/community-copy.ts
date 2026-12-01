import { communityParityEn } from "../../i18n/community-en.js";
import { communityParityTr } from "../../i18n/community-tr.js";
import { formatMessage } from "../../i18n/index.js";
import { useLocale } from "../../providers/i18n-provider.js";

export function useCommunityCopy() {
  const { locale } = useLocale();
  const copy: typeof communityParityTr = locale === "en" ? communityParityEn : communityParityTr;
  return (key: keyof typeof copy, values?: Record<string, string | number>) => formatMessage(copy[key], values);
}
