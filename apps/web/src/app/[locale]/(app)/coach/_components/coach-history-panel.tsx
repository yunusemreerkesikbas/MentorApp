"use client";
import { ChevronRight, PanelLeft, SquarePen } from "lucide-react";

import { useTranslations } from "next-intl";
import { Button } from "@mentor/ui";
import { PuhuImage } from "@/components/puhu-image";
import { CoachConversationList } from "./coach-conversation-list";

/** Desktop rail: the chats between "Yeni sohbet" and Puhu's settings. */
export function CoachHistoryPanel({
  onCollapse,
  onNewChat,
  onOpenSettings,
}: {
  onCollapse: () => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
}) {
  const t = useTranslations("coach.landing");
  const tHub = useTranslations("coach.hub");
  const tMemory = useTranslations("coach_chat.memory");

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2 pb-2 pl-5 pr-2.5 pt-3.5">
        <h2 className="min-w-0 text-[17px] font-extrabold leading-6 text-[var(--color-main)]">
          {t("history_title")}
        </h2>
        <button
          type="button"
          onClick={onCollapse}
          aria-label={t("history_collapse")}
          data-testid="coach-history-collapse"
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-main)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none"
        >
          <PanelLeft className="size-5" strokeWidth={2.25} aria-hidden />
        </button>
      </div>
      <div className="shrink-0 px-3 pb-2">
        <Button
          type="button"
          size="sm"
          fullWidth
          onClick={onNewChat}
          data-testid="coach-history-new-chat"
        >
          <SquarePen className="size-[18px] shrink-0" aria-hidden />
          {tHub("new_chat")}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 mentor-scrollarea">
        <CoachConversationList layout="rail" />
      </div>
      <div className="shrink-0 border-t border-[var(--play-line)] p-2">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-card)] px-2 text-left text-sm font-bold text-[var(--color-main)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none"
        >
          <PuhuImage variant="default" size={36} className="shrink-0" />
          <span className="min-w-0 flex-1">{tMemory("settings_title")}</span>
          <ChevronRight className="size-[18px] shrink-0 text-[var(--color-secondary)]" aria-hidden />
        </button>
      </div>
    </>
  );
}
