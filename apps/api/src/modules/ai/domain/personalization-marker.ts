import {
  CoachEvidenceType,
  CoachPersonalizationMode,
  CoachPersonalizationSignal,
  type CoachPersonalizationDto,
  type CoachPersonalizationSignal as CoachPersonalizationSignalType,
} from "@mentor/types";
import { groundingFact } from "./grounding-fact";
import { isPartialRecordedMoodLead, stripRecordedMoodLead } from "./coach-mood-policy";
import type { PromptLocale } from "./prompt-locale";

const MARKER_RE = /^\s*<<PERSONALIZATION:(RECENT_SESSIONS|TODAY_PLAN|MOOD|NONE)>>\s*/;
const MARKERS = ["RECENT_SESSIONS", "TODAY_PLAN", "MOOD", "NONE"].map(
  (signal) => `<<PERSONALIZATION:${signal}>>`,
);
type VisibleSignal = Exclude<CoachPersonalizationSignalType, "MOOD">;

function isAvailable(
  signal: VisibleSignal,
  personalization: CoachPersonalizationDto,
): boolean {
  if (signal === CoachPersonalizationSignal.RECENT_SESSIONS) {
    return personalization.recentSessions !== null;
  }
  return personalization.todayPlan !== null;
}

function fallbackSignal(
  personalization: CoachPersonalizationDto,
): VisibleSignal | null {
  if (personalization.recentSessions) {
    return CoachPersonalizationSignal.RECENT_SESSIONS;
  }
  if (personalization.todayPlan) return CoachPersonalizationSignal.TODAY_PLAN;
  return null;
}

function evidenceSentence(
  signal: VisibleSignal,
  personalization: CoachPersonalizationDto,
  locale: PromptLocale,
): string | null {
  if (signal === CoachPersonalizationSignal.RECENT_SESSIONS) {
    return groundingFact({
      signal: "RECENT_SESSIONS",
      locale,
      recentSessions: personalization.recentSessions,
    });
  }
  return groundingFact({
    signal: "TODAY_PLAN",
    locale,
    todayPlan: personalization.todayPlan,
  });
}

function withFocusEvidence(
  personalization: CoachPersonalizationDto,
  focusLine: string,
): CoachPersonalizationDto {
  const usedEvidence = (personalization.usedEvidence ?? []).filter(
    (item) => item.summary !== focusLine,
  );
  usedEvidence.push({
    type: CoachEvidenceType.MOCK_PERFORMANCE,
    summary: focusLine,
    observedAt: new Date().toISOString(),
  });
  return { ...personalization, usedSignals: [], usedEvidence };
}

/** Replaces the model-only prefix with verified evidence that is visible inside the coach reply. */
export function applyCoachPersonalizationMarker(
  text: string,
  personalization: CoachPersonalizationDto,
  locale: PromptLocale,
  focusLine?: string | null,
): { text: string; personalization: CoachPersonalizationDto } {
  const match = MARKER_RE.exec(text);
  const requested = match?.[1] ?? null;
  const clean = stripRecordedMoodLead(match ? text.slice(match[0].length) : text);
  if (focusLine) {
    return {
      text: clean ? `${focusLine} ${clean}` : focusLine,
      personalization: withFocusEvidence(personalization, focusLine),
    };
  }
  let signal: VisibleSignal | null = null;

  if (requested === "RECENT_SESSIONS" || requested === "TODAY_PLAN") {
    if (isAvailable(requested, personalization)) signal = requested;
  } else if (
    !match &&
    !personalization.strategyVersion &&
    personalization.mode === CoachPersonalizationMode.GROUNDED
  ) {
    // Older prompts required a rendered marker. V2 uses selected evidence in the prose.
    signal = fallbackSignal(personalization);
  }

  const sentence = signal
    ? evidenceSentence(signal, personalization, locale)
    : null;
  const visible = sentence && clean ? `${sentence} ${clean}` : sentence ?? clean;
  return {
    text: visible,
    personalization: {
      ...personalization,
      usedSignals: signal && sentence ? [signal] : [],
    },
  };
}

/** Holds a split leading marker so it never flashes in streamed UI. */
export function createPersonalizationMarkerFilter(
  personalization: CoachPersonalizationDto,
  locale: PromptLocale,
  focusLine?: string | null,
): { push(delta: string): string; flush(): string } {
  let pending = "";
  let resolved = false;

  const resolve = (): string => {
    const result = applyCoachPersonalizationMarker(
      pending,
      personalization,
      locale,
      focusLine,
    );
    pending = "";
    resolved = true;
    return result.text;
  };

  return {
    push(delta: string): string {
      if (resolved) return delta;
      pending += delta;

      const marker = MARKER_RE.exec(pending);
      if (!marker && MARKERS.some((candidate) => candidate.startsWith(pending.trimStart()))) return "";
      const lead = stripRecordedMoodLead(marker ? pending.slice(marker[0].length) : pending);
      if (isPartialRecordedMoodLead(lead)) return "";
      return resolve();
    },
    flush(): string {
      if (resolved || !pending) return "";
      return resolve();
    },
  };
}

const LIST_ITEM_RE = /^\s*(?:[-*•]|\d+[.)])\s+/m;

/** Stops a no-data reply from presenting a generic method menu as if it were personal advice. */
export function enforceNeedsInputReply(
  text: string,
  mode: CoachPersonalizationDto["mode"],
  locale: PromptLocale,
): string {
  if (mode !== CoachPersonalizationMode.NEEDS_INPUT || !LIST_ITEM_RE.test(text)) {
    return text;
  }
  return locale === "en"
    ? "What do you struggle with most so I can choose one step that fits you?"
    : "Sana uygun tek bir adım seçebilmem için en çok nerede zorlandığını söyler misin?";
}
