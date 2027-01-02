import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import type { CoachProfilePatchInput } from "@mentor/validation";
import { fetchCoachProfile, updateCoachProfilePreferences } from "../../lib/coach-api.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { CoachCalibrationCard, type PreferenceChoices } from "./coach-calibration-card.js";

/** The first-chat calibration on the welcome screen; `children` shows once it is done or skipped. */
export function CoachWelcomeCalibration({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const t = useTranslations("coach");
  const [draft, setDraft] = useState<PreferenceChoices>({});
  const { data: profile } = useQuery({ queryKey: ["coach", "profile"], queryFn: fetchCoachProfile });
  const save = useMutation({
    mutationFn: updateCoachProfilePreferences,
    onSuccess: async () => {
      haptics.selection();
      await queryClient.invalidateQueries({ queryKey: ["coach", "profile"] });
      setDraft({});
    },
  });

  // A choice made in Puhu's settings is newer than an unsaved one here.
  useEffect(() => setDraft(({ supportPreference: _old, ...rest }) => rest), [profile?.supportPreference]);
  useEffect(() => setDraft(({ directnessPreference: _old, ...rest }) => rest), [profile?.directnessPreference]);
  useEffect(() => setDraft(({ memoryConsent: _old, ...rest }) => rest), [profile?.memoryConsent]);

  if (profile?.calibrationStatus !== "NOT_STARTED" && profile?.calibrationStatus !== "IN_PROGRESS") return children;
  const patch = (input: CoachProfilePatchInput) => { if (!save.isPending) save.mutate(input); };
  return <CoachCalibrationCard
    preferences={{ ...profile, ...draft }}
    busy={save.isPending}
    error={save.error ? save.error instanceof ApiClientError ? save.error.body.message : t("calibration_error") : null}
    onChoose={(choice) => { if (!save.isPending) setDraft((current) => ({ ...current, ...choice })); }}
    onSave={() => patch({ ...draft, calibrationStatus: "COMPLETED" })}
    onSkip={() => patch({ calibrationStatus: "SKIPPED" })}
  />;
}
