"use client";
import { Ellipsis, Trash2 } from "lucide-react";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { CoachConversationDto } from "@mentor/types";
import { PopoverMenu, PopoverMenuItem } from "@/components/popover-menu";
import { Link } from "@/i18n/navigation";

/**
 * One chat. In the sheet it has a second, grey line and ⋯ always shows; in the rail it is one line
 * with its time on the right, and ⋯ takes that place on hover, on keyboard focus and on touch.
 */
export function CoachConversationRow({
  chat,
  when,
  active,
  layout,
  pending,
  onSelect,
  onDelete,
}: {
  chat: CoachConversationDto;
  when: string;
  active: boolean;
  layout: "sheet" | "rail";
  pending: boolean;
  onSelect?: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("coach.conversations");
  const [menuOpen, setMenuOpen] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);
  const sheet = layout === "sheet";
  const soft = active
    ? "text-[var(--play-selected-ink)]"
    : "text-[var(--color-secondary)]";

  return (
    <li
      aria-busy={pending || undefined}
      className={[
        "group relative flex items-center rounded-[var(--radius-card)] transition-[background-color,opacity] motion-reduce:transition-none",
        active
          ? "bg-[var(--play-selected)] text-[var(--play-selected-ink)]"
          : `text-[var(--color-main)] hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] ${menuOpen ? "bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)]" : ""}`,
        pending ? "pointer-events-none opacity-40" : "",
      ].join(" ")}
    >
      <Link
        href={{ pathname: "/coach/chat", query: { c: chat.id } }}
        onClick={onSelect}
        aria-current={active ? "true" : undefined}
        aria-disabled={pending || undefined}
        tabIndex={pending ? -1 : undefined}
        className={`flex min-w-0 flex-1 rounded-[var(--radius-card)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus-ring)] ${
          sheet ? "min-h-14 flex-col justify-center py-2 pl-3" : "min-h-11 items-center gap-2 px-3"
        }`}
      >
        <span
          className={`truncate font-bold ${sheet ? "text-base leading-6" : "min-w-0 flex-1 text-sm"}`}
        >
          {chat.title}
        </span>
        {sheet ? (
          <span className={`truncate text-[13px] font-semibold leading-[18px] ${soft}`}>
            {[
              active ? t("open_now") : when,
              !active && chat.origin?.type === "COMMUNITY_THREAD"
                ? t("from_community")
                : null,
              // A listed chat has a message, so 0 means the count is not known.
              chat.messageCount > 0 ? t("messages", { count: chat.messageCount }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ) : (
          <span
            className={`shrink-0 text-xs font-semibold tabular-nums group-hover:opacity-0 group-has-[:focus-visible]:opacity-0 [@media(hover:none)]:opacity-0 ${menuOpen ? "opacity-0" : ""} ${soft}`}
          >
            {when}
          </span>
        )}
      </Link>
      <div className={sheet ? "shrink-0" : "absolute right-1 top-1/2 -translate-y-1/2"}>
        <PopoverMenu
          open={menuOpen}
          onOpenChange={(open) => {
            setMenuOpen(open);
            if (!open) moreRef.current?.focus({ preventScroll: true });
          }}
          trigger={({ open, setOpen, menuId }) => (
            <button
              ref={moreRef}
              type="button"
              aria-label={t("menu_aria", { title: chat.title })}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-controls={open ? menuId : undefined}
              disabled={pending}
              onClick={() => setOpen(!open)}
              className={`inline-flex cursor-pointer items-center justify-center rounded-full hover:bg-[color-mix(in_srgb,var(--color-main)_8%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] ${soft} ${
                sheet
                  ? "size-11"
                  : `size-9 [@media(hover:none)]:size-11 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 [@media(hover:none)]:opacity-100 ${open ? "opacity-100" : "opacity-0"}`
              }`}
            >
              <Ellipsis className="size-5" aria-hidden />
            </button>
          )}
        >
          <PopoverMenuItem
            autoFocus
            danger
            onClick={() => {
              // The question returns focus to what had it when it opened; the menu item is gone by then.
              moreRef.current?.focus({ preventScroll: true });
              onDelete();
            }}
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="size-4 shrink-0" aria-hidden />
              {t("delete")}
            </span>
          </PopoverMenuItem>
        </PopoverMenu>
      </div>
    </li>
  );
}
