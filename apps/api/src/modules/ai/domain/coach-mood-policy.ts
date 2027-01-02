import { groundingFact } from "./grounding-fact";

const OWN_MOOD_TR =
  /\b(?:ruh halim\w*|ruh hali kaydim\w*|modum\w*|moralim\w*|enerjim\w*|kaygim\w*|endiseliyim|kaygiliyim|korkuyorum|panikliyorum|kotuyum|mutsuzum|canim sikkin|(?:iyi|kotu|berbat|yorgun|bunalmis|mutsuz|yalniz|keyifsiz|isteksiz) hissediyorum)\b/;
const OWN_MOOD_EN =
  /\b(?:my (?:mood|energy|feelings|anxiety)|i (?:feel|felt|am feeling|m feeling) (?:good|bad|better|worse|low|down|sad|tired|lonely|anxious|worried|overwhelmed|unmotivated)|i (?:am|m) (?:worried|anxious|sad|scared|overwhelmed|struggling emotionally))\b/;

/** Lower case, no Turkish diacritics, no punctuation: many students type without them on a phone. */
export function foldTopic(message: string): string {
  return message
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Match what the student says about their own mood, independently of greeting keywords. */
export function isOwnMoodTopic(message: string): boolean {
  const folded = foldTopic(message);
  return OWN_MOOD_TR.test(folded) || OWN_MOOD_EN.test(folded);
}

export function isCoachIdentityQuestion(message: string): boolean {
  return /\b(?:kimsin|adin ne|kendini tanit|who are you|what s your name|what is your name|introduce yourself)\b/.test(foldTopic(message));
}

const RECORDED_MOOD_LEADS = (["tr", "en"] as const).flatMap((locale) =>
  [1, 2, 3, 4, 5].flatMap((moodLevel) =>
    groundingFact({ signal: "MOOD", locale, moodLevel }) ?? [],
  ),
);

/** Remove the old fixed check-in heading from a coach reply, keeping the response itself. */
export function stripRecordedMoodLead(text: string): string {
  let rest = text.trimStart();
  let lead = RECORDED_MOOD_LEADS.find((line) => rest.startsWith(line));
  while (lead) {
    rest = rest.slice(lead.length).trimStart();
    lead = RECORDED_MOOD_LEADS.find((line) => rest.startsWith(line));
  }
  return rest;
}

export function isPartialRecordedMoodLead(text: string): boolean {
  return RECORDED_MOOD_LEADS.some((line) => line.startsWith(text));
}
