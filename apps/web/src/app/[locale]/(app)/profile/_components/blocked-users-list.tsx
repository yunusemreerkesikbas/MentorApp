"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ApiClientError } from "@mentor/api-client";
import type { BlockedUser } from "@mentor/types";
import { Button, Skeleton, SkeletonGroup } from "@mentor/ui";
import { FormError } from "@/components/form";
import { listBlockedForumUsers, unblockForumUser } from "@/lib/forum";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; users: BlockedUser[] };

export function BlockedUsersList() {
  const t = useTranslations("profile.blocked_users");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [unblocking, setUnblocking] = useState<string | null>(null);
  const [unblockError, setUnblockError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listBlockedForumUsers()
      .then((users) => {
        if (active) setState({ status: "ready", users });
      })
      .catch((error: unknown) => {
        if (active) setState({ status: "error", message: error instanceof ApiClientError ? error.body.message : t("load_error") });
      });
    return () => { active = false; };
  }, [attempt, t]);

  async function unblock(userId: string) {
    setUnblocking(userId);
    setUnblockError(null);
    try {
      await unblockForumUser(userId);
      setState((current) => current.status === "ready"
        ? { status: "ready", users: current.users.filter((user) => user.userId !== userId) }
        : current);
    } catch (error) {
      setUnblockError(error instanceof ApiClientError ? error.body.message : t("unblock_error"));
    } finally {
      setUnblocking(null);
    }
  }

  if (state.status === "loading") {
    return <SkeletonGroup label={t("loading")}><Skeleton className="h-11 w-full rounded-[var(--radius-card)]" /></SkeletonGroup>;
  }

  if (state.status === "error") {
    return (
      <div className="grid gap-3">
        <FormError message={state.message} />
        <Button type="button" variant="secondary" onClick={() => {
          setState({ status: "loading" });
          setAttempt((value) => value + 1);
        }}>{t("retry")}</Button>
      </div>
    );
  }

  if (!state.users.length) return <p role="status" className="text-body-sm text-[var(--color-secondary)]">{t("empty")}</p>;

  return (
    <div className="grid gap-3">
      {unblockError ? <FormError message={unblockError} /> : null}
      <ul className="divide-y divide-[var(--color-border)]">
        {state.users.map((user) => {
          const name = user.displayName.trim() || t("unnamed");
          return (
            <li key={user.userId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words font-bold text-[var(--color-main)]">
                {name}
                {user.username ? <span className="block text-caption font-medium text-[var(--color-secondary)]">@{user.username}</span> : null}
              </span>
              <Button type="button" variant="secondary" size="sm" className="min-h-11"
                aria-label={t("unblock_name", { name })} disabled={unblocking !== null}
                onClick={() => void unblock(user.userId)}>
                {unblocking === user.userId ? t("unblocking") : t("unblock")}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
