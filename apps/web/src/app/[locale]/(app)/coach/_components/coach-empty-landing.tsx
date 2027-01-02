"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { PuhuImage } from "@/components/puhu-image";
import { useAuth } from "@/lib/auth-context";
import { useIsPremium } from "@/lib/subscription-context";
import { firstName, greetingKeyForHour } from "@/lib/greeting";
import { CoachCalibrationCard } from "./coach-calibration-card";

const lineClass =
  "w-full truncate text-[22px] leading-[1.2] tracking-tight sm:text-[24px]";

const richBold = {
  bold: (chunks: ReactNode) => (
    <span className="font-bold">{chunks}</span>
  ),
};

/**
 * New-chat empty state: greeting + help + Puhu only.
 * Pastel backdrop lives on CoachChatShell (full main). Chips sit above the composer.
 */
export function CoachEmptyLanding({ profileVersion }: { profileVersion: number }) {
  const t = useTranslations("coach.landing");
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const isPremium = useIsPremium();

  const name = user?.displayName
    ? firstName(user.displayName)
    : t("greeting_fallback");

  return (
    <motion.div
      className="flex min-h-0 flex-1 flex-col items-center overflow-hidden pt-1"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      data-testid="coach-empty-landing"
    >
      <div
        className="flex w-full max-w-lg shrink-0 flex-col items-center px-1 text-center font-medium"
        style={{
          color: "var(--color-main)",
          fontFamily: "var(--font-heading)",
        }}
      >
        <p className={lineClass}>
          {t.rich(greetingKeyForHour(), {
            name,
            ...richBold,
          })}
        </p>
        <h2 className={`mt-1 ${lineClass}`}>
          {t.rich("help_text", richBold)}
        </h2>
      </div>

      {/* Centred with my-auto in a scrolling column: when the first-visit preference card is taller
          than the space left, it starts under the greeting and scrolls instead of rising over it. */}
      <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-y-auto py-2">
        <div className="my-auto flex w-full flex-col items-center">
          <CoachCalibrationCard profileVersion={profileVersion}>
            {/* Masked Puhu speaks for premium. Its art is wide, so it sits ~120 px tall in a
                168 px square box; scaling fills that box without moving the layout (less on phones,
                where the greeting sits close above). */}
            <div className={isPremium ? "scale-[1.2] sm:scale-[1.35]" : undefined}>
              <PuhuImage
                variant={isPremium ? "premium" : "encouraging"}
                size={isPremium ? 168 : 120}
                priority
                className="max-h-full w-auto drop-shadow-[var(--shadow-card)]"
              />
            </div>
          </CoachCalibrationCard>
        </div>
      </div>
    </motion.div>
  );
}
