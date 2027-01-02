"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ApiClientError } from "@mentor/api-client";
import { groupChatsByDay, todayInIstanbul } from "@mentor/core";
import type { CoachConversationDto } from "@mentor/types";
import { Button, Skeleton, SkeletonGroup } from "@mentor/ui";
import { FormError } from "@/components/form";
import { PuhuImage } from "@/components/puhu-image";
import { useRouter } from "@/i18n/navigation";
import { useMentorDialog } from "@/lib/mentor-dialog";
import { useMentorToast } from "@/lib/mentor-toast";
import { CoachConversationRow } from "./coach-conversation-row";
import { useCoachSession } from "./coach-session-context";

/** The student's chats, newest first and grouped by day. */
export function CoachConversationList({
  layout,
  onSelectConversation,
}: {
  layout: "sheet" | "rail";
  onSelectConversation?: () => void;
}) {
  const t = useTranslations("coach.conversations");
  const locale = useLocale();
  const router = useRouter();
  const dialog = useMentorDialog();
  const toast = useMentorToast();
  const {
    conversations,
    conversationStatus,
    conversationError,
    hasOlderConversations,
    loadingOlderConversations,
    olderConversationsFailed,
    refreshConversations,
    loadOlderConversations,
    deleteConversation,
    activeConversationId,
  } = useCoachSession();
  const [pendingId, setPendingId] = useState<string | null>(null);
  // The list renders again with every streamed word; the day formatting is too slow for that.
  // The day is a dependency, so that a list left open past midnight moves on with its next render.
  const today = todayInIstanbul();
  const groups = useMemo(
    () => groupChatsByDay(conversations, new Date(`${today}T12:00:00+03:00`), locale),
    [conversations, today, locale],
  );

  if (conversationStatus === "idle" || conversationStatus === "loading") {
    return <ListSkeleton layout={layout} label={t("loading")} />;
  }
  if (conversationStatus === "error") {
    return (
      <div className="px-3 py-2">
        <FormError message={conversationError ?? t("load_error")} />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => void refreshConversations()}
        >
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (conversations.length === 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-1 px-5 py-6 text-center">
        <PuhuImage variant="default" size={layout === "sheet" ? 104 : 88} className="mb-2" />
        <p className="text-[17px] font-extrabold leading-6 text-[var(--color-main)]">
          {t("empty_title")}
        </p>
        <p className="text-sm font-medium text-[var(--color-secondary)]">{t("empty_body")}</p>
      </div>
    );
  }

  async function remove(chat: CoachConversationDto) {
    const ok = await dialog.confirm({
      title: t("delete_confirm_title"),
      message: t("delete_confirm_message", { title: chat.title }),
      confirmLabel: t("delete_confirm_yes"),
      cancelLabel: t("delete_confirm_no"),
      destructive: true,
    });
    if (!ok) return;
    setPendingId(chat.id);
    try {
      const wasOpen = await deleteConversation(chat.id);
      // Its address has to go too, or the composer keeps waiting for a history that is gone.
      if (wasOpen) router.replace("/coach/chat");
    } catch (error) {
      toast.error({
        title: error instanceof ApiClientError ? error.body.message : t("delete_failed"),
      });
    } finally {
      setPendingId(null);
    }
  }

  const fixedNames = {
    today: t("group_today"),
    yesterday: t("group_yesterday"),
    week: t("group_week"),
    month: "",
  };

  return (
    <>
      {groups.map((group) => (
        <section key={group.key}>
          <h3
            className={`px-3 pb-1 pt-3 font-bold text-[var(--color-secondary)] ${layout === "sheet" ? "text-[13px] leading-[18px]" : "text-xs"}`}
          >
            {group.label ?? fixedNames[group.id]}
          </h3>
          <ul>
            {group.rows.map(({ chat, when, shortWhen }) => (
              <CoachConversationRow
                key={chat.id}
                chat={chat}
                when={layout === "sheet" ? when : shortWhen}
                active={chat.id === activeConversationId}
                layout={layout}
                pending={pendingId === chat.id}
                onSelect={onSelectConversation}
                onDelete={() => void remove(chat)}
              />
            ))}
          </ul>
        </section>
      ))}
      {hasOlderConversations ? (
        <div className="flex flex-col gap-2 px-3 pb-2 pt-3">
          {olderConversationsFailed ? (
            <p role="alert" className="text-center text-sm font-semibold text-[var(--color-secondary)]">
              {t("older_error")}
            </p>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            fullWidth
            busy={loadingOlderConversations}
            onClick={() => void loadOlderConversations()}
          >
            {t("older")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

const SKELETON_WIDTHS = ["w-3/5", "w-1/2", "w-2/3", "w-5/12", "w-3/5"];

function ListSkeleton({ layout, label }: { layout: "sheet" | "rail"; label: string }) {
  return (
    <SkeletonGroup label={label} className="px-3 pt-3">
      <Skeleton className="h-3.5 w-14" />
      {SKELETON_WIDTHS.map((width, index) =>
        layout === "sheet" ? (
          <div key={index} className="flex min-h-14 flex-col justify-center gap-2">
            <Skeleton className={`h-4 ${width}`} />
            <Skeleton className="h-3 w-24" />
          </div>
        ) : (
          <div key={index} className="flex min-h-11 items-center">
            <Skeleton className={`h-4 ${width}`} />
          </div>
        ),
      )}
    </SkeletonGroup>
  );
}
