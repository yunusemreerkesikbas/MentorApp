import { communityParityEn } from "../../i18n/community-en.js";
import { communityParityTr } from "../../i18n/community-tr.js";
import { formatMessage } from "../../i18n/index.js";
import { useLocale } from "../../providers/i18n-provider.js";

export function useCommunityCopy() {
  const { locale } = useLocale();
  const copy: typeof communityParityTr = locale === "en" ? communityParityEn : communityParityTr;
  // English needs "1 comment"; Turkish has one form, so only the EN file carries `_one` twins.
  return (key: keyof typeof copy, values?: Record<string, string | number>) => {
    const one = values?.count === 1 ? (copy as Record<string, string>)[`${key}_one`] : undefined;
    return formatMessage(one ?? copy[key], values);
  };
}
