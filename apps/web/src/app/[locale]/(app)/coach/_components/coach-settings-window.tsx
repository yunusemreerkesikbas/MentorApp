"use client";
import { X } from "lucide-react";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { revertFailedChoice } from "@mentor/core";
import type { CoachProfileDto } from "@mentor/types";
import { Button, Skeleton, SkeletonGroup, SlidingTabs, Toggle } from "@mentor/ui";
import type { CoachProfilePatchInput } from "@mentor/validation";
import { CoachOverlay } from "@/components/coach-overlay";
import { CompanionBubble } from "@/components/panel/companion-bubble";
import { trackCoachEvent } from "@/lib/analytics";
import { fetchCoachProfile, patchCoachProfile } from "@/lib/coach";
import { CoachSettingsFacts } from "./coach-settings-facts";
import { useSavedChoices } from "./use-saved-choices";

/** "Puhu'nun ayarları": how Puhu talks and what it may remember. Every choice saves on tap. */
export function CoachSettingsWindow({
  onClose,
  onProfileSaved,
}: {
  onClose: () => void;
  /** The first-chat preference card on the landing shows the same choices. */
  onProfileSaved: () => void;
}) {
  const t = useTranslations("coach_chat.memory");
  const tCalibration = useTranslations("coach_chat.calibration");
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <CoachOverlay variant="inspector" layer="form" tall labelledBy={titleId} onClose={onClose}>
      <div className="flex shrink-0 items-center justify-between gap-3 pb-1 pl-6 pr-3 max-sm:pl-5 lg:pt-3">
        <h2 id={titleId} className="text-lg font-extrabold leading-6 text-[var(--color-main)]">
          {t("settings_title")}
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-secondary)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-main)_5%,transparent)] hover:text-[var(--color-main)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 max-sm:px-5">
        <CompanionBubble puhu="default" text={tCalibration("title")} />
        <Preferences onSaved={onProfileSaved} />
        <CoachSettingsFacts />
      </div>
    </CoachOverlay>
  );
}

function Preferences({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("coach_chat.memory");
  const tCalibration = useTranslations("coach_chat.calibration");
  const tConversations = useTranslations("coach.conversations");
  const memoryId = useId();
  const { data: profile, failed, retry, choose } = useSavedChoices<CoachProfileDto, CoachProfilePatchInput>({
    load: fetchCoachProfile,
    save: patchCoachProfile,
    apply: (data, patch) => ({ ...data, ...patch }),
    revert: revertFailedChoice,
  });

  async function pick(patch: CoachProfilePatchInput) {
    if (!(await choose(patch))) return;
    onSaved();
    if (patch.memoryConsent) {
      trackCoachEvent("coach_v2_memory_management", {
        operation: patch.memoryConsent === "GRANTED" ? "ENABLE" : "PAUSE",
      });
    }
  }

  if (!profile) {
    return failed ? (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-sm font-semibold text-[var(--color-secondary)]">{t("settings_error")}</p>
        <Button type="button" size="sm" variant="secondary" onClick={retry}>
          {tConversations("retry")}
        </Button>
      </div>
    ) : (
      <SkeletonGroup label={t("loading")} className="flex flex-col gap-5">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-14 w-full" />
      </SkeletonGroup>
    );
  }

  const remembers = profile.memoryConsent === "GRANTED";
  return (
    <>
      {/* The chat reads an empty preference as balanced, so that is what shows. */}
      <Question
        label={tCalibration("support_question")}
        value={profile.supportPreference ?? "BALANCED"}
        onChange={(value) => void pick({ supportPreference: value })}
        items={[
          { id: "EMOTIONAL", label: tCalibration("support_emotional") },
          { id: "BALANCED", label: tCalibration("support_balanced") },
          { id: "ACTION", label: tCalibration("support_action") },
        ]}
      />
      <Question
        label={tCalibration("directness_question")}
        value={profile.directnessPreference ?? "BALANCED"}
        onChange={(value) => void pick({ directnessPreference: value })}
        items={[
          { id: "GENTLE", label: tCalibration("directness_gentle") },
          { id: "BALANCED", label: tCalibration("directness_balanced") },
          { id: "DIRECT", label: tCalibration("directness_direct") },
        ]}
      />
      <div className="flex items-center gap-4 border-t border-[var(--play-line)] pt-4">
        <div className="min-w-0 flex-1">
          <p id={memoryId} className="text-[15px] font-bold leading-5 text-[var(--color-main)]">
            {t("remembering")}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold leading-[18px] text-[var(--color-secondary)]">
            {t(remembers ? "on" : "off")}
          </p>
        </div>
        <Toggle
          className="shrink-0 [--toggle-on-bg:var(--play-cta)]"
          checked={remembers}
          onChange={(next) => void pick({ memoryConsent: next ? "GRANTED" : "DECLINED" })}
          aria-labelledby={memoryId}
        />
      </div>
    </>
  );
}

function Question<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const idPrefix = useId();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[15px] font-bold leading-5 text-[var(--color-main)]">{label}</p>
      <SlidingTabs
        equalWidth
        idPrefix={idPrefix}
        items={items}
        value={value}
        ariaLabel={label}
        onChange={(next) => {
          if (next !== value) onChange(next as T);
        }}
        // "Önce sakinleştir" has to fit a narrow phone. Important, because `.t-tab` is unlayered CSS.
        className="max-sm:[&_.t-tab]:px-1.5! max-sm:[&_.t-tab]:text-[13px]!"
      />
    </div>
  );
}
