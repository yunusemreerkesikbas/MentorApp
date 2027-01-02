"use client";
import { SquarePen } from "lucide-react";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@mentor/ui";
import { CoachOverlay } from "@/components/coach-overlay";
import { PuhuImage } from "@/components/puhu-image";
import { CoachConversationList } from "./coach-conversation-list";

/** Below 1024 px the chats open from the bottom, as in the app. Desktop has the rail instead. */
export function CoachHistorySheet({
  onClose,
  onNewChat,
  onOpenSettings,
}: {
  onClose: () => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
}) {
  const t = useTranslations("coach.landing");
  const tHub = useTranslations("coach.hub");
  const tMemory = useTranslations("coach_chat.memory");
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <CoachOverlay variant="drawer" layer="detail" labelledBy={titleId} onClose={onClose}>
      <div data-testid="coach-history-sheet" data-popover-root className="relative flex min-h-0 flex-1 flex-col">
        {/* Touch closes with the handle or the backdrop; keyboard and screen reader need a button. */}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="sr-only focus-visible:not-sr-only focus-visible:mx-5 focus-visible:mb-2 focus-visible:inline-flex focus-visible:min-h-11 focus-visible:items-center focus-visible:self-start focus-visible:rounded-full focus-visible:px-4 focus-visible:text-sm focus-visible:font-bold focus-visible:text-[var(--color-main)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
        >
          {tMemory("close")}
        </button>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-1 pl-5 pr-4">
          <h2 id={titleId} className="text-[22px] font-extrabold leading-7 text-[var(--color-main)]">
            {t("history_title")}
          </h2>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--play-line)] pl-2 pr-3 text-sm font-bold text-[var(--color-main)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none"
          >
            <PuhuImage variant="default" size={28} className="shrink-0" />
            {tMemory("settings_title")}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
          <CoachConversationList layout="sheet" onSelectConversation={onClose} />
        </div>
        <div className="shrink-0 border-t border-[var(--play-line)] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <Button
            type="button"
            fullWidth
            onClick={() => {
              onNewChat();
              onClose();
            }}
          >
            <SquarePen className="size-5 shrink-0" aria-hidden />
            {tHub("new_chat")}
          </Button>
        </div>
      </div>
    </CoachOverlay>
  );
}
