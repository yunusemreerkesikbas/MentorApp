"use client";
import { ChevronRight } from "lucide-react";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { revertFailedChoice } from "@mentor/core";
import type { CoachMemoryFactDto } from "@mentor/types";
import { Button, Skeleton, SkeletonGroup } from "@mentor/ui";
import { trackCoachEvent } from "@/lib/analytics";
import {
  clearCoachMemories,
  forgetCoachMemory,
  listCoachMemories,
  updateCoachMemory,
} from "@/lib/coach";
import { useMentorDialog } from "@/lib/mentor-dialog";
import { useMentorToast } from "@/lib/mentor-toast";
import { useSavedChoices } from "./use-saved-choices";

const MEMORY_OPTIONS: Partial<Record<CoachMemoryFactDto["key"], readonly string[]>> = {
  STUDY_TIME: ["MORNING", "AFTERNOON", "EVENING", "LATE_NIGHT"],
  RESPONSE_PREFERENCE: ["SHORT", "BALANCED", "DETAILED"],
  CHALLENGE_CATEGORY: ["FOCUS", "PROCRASTINATION", "ANXIETY", "CONSISTENCY", "PLANNING"],
};
const FACT_VALUE_MAX = 80;
const DANGER_TEXT =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full px-3 text-sm font-bold text-[var(--color-danger)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";

const loadFacts = () => listCoachMemories().then((page) => page.items);

type FactEdit = { id: string; value: string };

/** "Puhu'nun bildikleri": one row per saved fact; a tap opens it to correct or forget. */
export function CoachSettingsFacts() {
  const t = useTranslations("coach_chat.memory");
  const tConversations = useTranslations("coach.conversations");
  const dialog = useMentorDialog();
  const toast = useMentorToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | "all" | null>(null);
  const { data: facts, failed, retry, choose, patchSaved } = useSavedChoices<CoachMemoryFactDto[], FactEdit>({
    load: loadFacts,
    save: ({ id, value }) => updateCoachMemory(id, { value }),
    apply: (list, { id, value }) => list.map((fact) => (fact.id === id ? { ...fact, value } : fact)),
    revert: (list, { id, value }, saved) =>
      list.map((fact) =>
        fact.id === id
          ? revertFailedChoice(fact, { value }, saved.find((item) => item.id === id) ?? fact)
          : fact,
      ),
  });

  async function edit(patch: FactEdit) {
    const ok = await choose(patch);
    if (ok) trackCoachEvent("coach_v2_memory_management", { operation: "EDIT" });
    return ok;
  }

  async function remove(target: string | "all") {
    setRemoving(target);
    try {
      if (target === "all") await clearCoachMemories();
      else await forgetCoachMemory(target);
      patchSaved((list) => (target === "all" ? [] : list.filter((fact) => fact.id !== target)));
      setOpenId(null);
      trackCoachEvent("coach_v2_memory_management", {
        operation: target === "all" ? "CLEAR_ALL" : "FORGET",
      });
    } catch {
      toast.error({ title: t("error") });
    } finally {
      setRemoving(null);
    }
  }

  async function clearAll() {
    const ok = await dialog.confirm({
      title: t("clear_title"),
      message: t("clear_text"),
      confirmLabel: t("clear_confirm"),
      cancelLabel: tConversations("delete_confirm_no"),
      destructive: true,
    });
    if (ok) await remove("all");
  }

  return (
    <section>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h3 className="text-[15px] font-bold leading-5 text-[var(--color-main)]">{t("title")}</h3>
        {facts?.length ? (
          <button
            type="button"
            disabled={removing !== null}
            onClick={() => void clearAll()}
            className={`-mr-3 ${DANGER_TEXT}`}
          >
            {t("clear_all")}
          </button>
        ) : null}
      </div>
      {!facts ? (
        failed ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-[var(--color-secondary)]">{t("facts_error")}</p>
            <Button type="button" size="sm" variant="secondary" onClick={retry}>
              {tConversations("retry")}
            </Button>
          </div>
        ) : (
          <SkeletonGroup label={t("loading")} className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </SkeletonGroup>
        )
      ) : facts.length === 0 ? (
        <p className="text-sm font-medium text-[var(--color-secondary)]">{t("empty")}</p>
      ) : (
        <ul>
          {facts.map((fact) => (
            <FactRow
              key={fact.id}
              fact={fact}
              open={fact.id === openId}
              busy={removing === fact.id || removing === "all"}
              onToggle={() => setOpenId(fact.id === openId ? null : fact.id)}
              onPick={(value) => void edit({ id: fact.id, value })}
              onSave={async (value) => {
                if (await edit({ id: fact.id, value })) setOpenId(null);
              }}
              onForget={() => void remove(fact.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function FactRow({
  fact,
  open,
  busy,
  onToggle,
  onPick,
  onSave,
  onForget,
}: {
  fact: CoachMemoryFactDto;
  open: boolean;
  busy: boolean;
  onToggle: () => void;
  onPick: (value: string) => void;
  onSave: (value: string) => Promise<void>;
  onForget: () => void;
}) {
  const t = useTranslations("coach_chat.memory");
  // A key or value this version does not know yet shows as it is saved.
  const named = (key: string, fallback: string) => (t.has(key as never) ? t(key as never) : fallback);
  const name = named(`keys.${fact.key}`, fact.key);
  const valueName = (value: string) => named(`values.${fact.key}.${value}`, value);
  const options = MEMORY_OPTIONS[fact.key];

  return (
    <li
      aria-busy={busy || undefined}
      className={`border-t border-[var(--play-line)] transition-opacity motion-reduce:transition-none ${busy ? "opacity-40" : ""}`}
    >
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          disabled={busy}
          onClick={onToggle}
          className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[var(--radius-card)] text-left text-[15px] text-[var(--color-main)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
        >
          <span className={`min-w-0 flex-1 ${open ? "font-bold" : "font-semibold"}`}>{name}</span>
          {open ? null : (
            <>
              <span className="max-w-[60%] break-words text-right font-bold text-[var(--play-selected-ink)]">
                {valueName(fact.value)}
              </span>
              <ChevronRight className="size-4 shrink-0 text-[var(--color-secondary)]" aria-hidden />
            </>
          )}
        </button>
        {open ? (
          <button type="button" disabled={busy} onClick={onForget} className={`-mr-3 ${DANGER_TEXT}`}>
            {t("forget")}
          </button>
        ) : null}
      </div>
      {!open ? null : options ? (
        <div className="flex flex-wrap gap-2 pb-3">
          {options.map((option) => {
            const selected = option === fact.value;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                disabled={busy}
                onClick={() => {
                  if (!selected) onPick(option);
                }}
                className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none ${selected ? "border-transparent bg-[var(--play-selected)] text-[var(--play-selected-ink)]" : "border-[var(--play-line)] bg-[var(--color-surface)] text-[var(--color-main)]"}`}
              >
                {valueName(option)}
              </button>
            );
          })}
        </div>
      ) : (
        <FreeText label={name} saved={fact.value} onSave={onSave} />
      )}
    </li>
  );
}

function FreeText({
  label,
  saved,
  onSave,
}: {
  label: string;
  saved: string;
  onSave: (value: string) => Promise<void>;
}) {
  const t = useTranslations("coach_chat.memory");
  const [value, setValue] = useState(saved);
  const [saving, setSaving] = useState(false);
  const trimmed = value.trim();

  return (
    <form
      className="flex items-center gap-2 pb-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (saving || !trimmed || trimmed === saved) return;
        setSaving(true);
        void onSave(trimmed).finally(() => setSaving(false));
      }}
    >
      <input
        aria-label={label}
        value={value}
        maxLength={FACT_VALUE_MAX}
        onChange={(event) => setValue(event.target.value)}
        className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-card)] border border-[var(--play-line)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-main)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
      />
      <Button type="submit" size="sm" busy={saving} disabled={!trimmed || trimmed === saved}>
        {t("save")}
      </Button>
    </form>
  );
}
