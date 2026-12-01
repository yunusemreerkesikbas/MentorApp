"use client";

import { coachInvitationAppLink } from "@mentor/core";
import { useTranslations } from "next-intl";
import { PANEL_TEXT_LINK } from "@/components/panel/panel-styles";

export function CoachInvitationAppLink({ code }: { code: string | null }) {
  const t = useTranslations("common");
  const href = coachInvitationAppLink(code);
  if (!href) return null;
  return (
    <a href={href} className={`${PANEL_TEXT_LINK} self-center lg:hidden`}>
      {t("open_in_app")}
    </a>
  );
}
