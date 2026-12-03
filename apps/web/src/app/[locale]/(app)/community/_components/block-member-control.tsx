"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ApiClientError } from "@mentor/api-client";
import { PopoverMenuItem } from "@/components/popover-menu";
import { getPathname } from "@/i18n/navigation";
import { useAuth } from "@/lib/auth-context";
import { blockForumUser } from "@/lib/forum";
import { useMentorDialog } from "@/lib/mentor-dialog";
import { useMentorToast } from "@/lib/mentor-toast";

export function BlockMemberControl({
  authorId,
  authorName,
  menuItem = false,
}: {
  authorId?: string | null;
  authorName?: string | null;
  menuItem?: boolean;
}) {
  const { user } = useAuth();
  const { confirm } = useMentorDialog();
  const toast = useMentorToast();
  const locale = useLocale();
  const t = useTranslations("community");
  const [busy, setBusy] = useState(false);

  if (!authorId || !user || authorId === user.id) return null;

  async function block(userId: string) {
    setBusy(true);
    try {
      const accepted = await confirm({
        title: t("block_user_title", { name: authorName?.trim() || t("unknown_author") }),
        message: t("block_user_body"),
        confirmLabel: t("block_user_confirm"),
        cancelLabel: t("block_user_cancel"),
        destructive: true,
      });
      if (!accepted) return;
      await blockForumUser(userId);
      // Reload the community with the server's block filter applied to every surface.
      window.location.replace(getPathname({ locale, href: "/community" }));
    } catch (error) {
      toast.error({ title: error instanceof ApiClientError ? error.body.message : t("block_user_failed") });
    } finally {
      setBusy(false);
    }
  }

  if (menuItem) {
    return <PopoverMenuItem danger disabled={busy} onClick={() => void block(authorId)}>{t("block_user")}</PopoverMenuItem>;
  }

  return (
    <button type="button" disabled={busy} onClick={() => void block(authorId)}
      className="min-h-11 cursor-pointer px-1 text-xs text-[var(--color-secondary)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] disabled:cursor-default">
      {t("block_user")}
    </button>
  );
}
