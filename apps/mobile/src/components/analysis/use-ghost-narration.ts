import { useEffect, useRef, useState } from "react";
import { isPremiumFeatureAvailable } from "@mentor/core";
import type { CoachingAnalysisDto } from "@mentor/types";
import { fetchGhostNarration } from "../../lib/coach-api.js";
import { ghostNarrationRequest } from "../../lib/coach-chat-state.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { useAppAvailability } from "../../providers/availability-provider.js";

/**
 * Web `use-ghost-narration`: Premium students get Puhu's line on their latest attempt in place of
 * the rule-based headline. Free students see the headline with a Premium nudge while the store channel is open.
 */
export function useGhostNarration(analysis: CoachingAnalysisDto | undefined, examId: string | undefined): string | null {
  const subscription = useSubscriptionView();
  const { availability } = useAppAvailability();
  const allowed = Boolean(availability?.aiCoach) && isPremiumFeatureAvailable(subscription, "ghost.narration");
  const latestId = analysis?.ghost?.latest.id ?? null;
  const cached = analysis?.ghost?.aiNarration ?? null;
  const [written, setWritten] = useState<{ id: string; text: string } | null>(null);
  const requested = useRef<string | null>(null);

  useEffect(() => {
    if (!ghostNarrationRequest({ allowed, examId: examId ?? null, latestId, cached, requestedId: requested.current })) return;
    requested.current = latestId;
    // A failure keeps the headline: the narration is an extra, never a blocker.
    fetchGhostNarration(examId!).then(({ narration }) => setWritten({ id: latestId!, text: narration }), () => undefined);
  }, [allowed, cached, examId, latestId]);

  if (!availability?.aiCoach) return null;
  return cached ?? (written?.id === latestId ? written.text : null);
}
