import { foldTopic } from "./coach-mood-policy";

/** Whole phrases, never the bare word: "intihar" alone is also a sociology topic (Durkheim). */
const SERIOUS_DISTRESS_PHRASES = [
  "hiçbir şeyin anlamı yok",
  "yaşamak istemiyorum",
  "ölmek istiyorum",
  "kendime zarar",
  "kendimi öldür",
  "intihar etmek isti",
  "intihar etmeyi düşün",
  "intihar edeceğim",
  "canıma kıy",
  "nothing matters",
  "do not want to live",
  "don't want to live",
  "want to die",
  "hurt myself",
  "kill myself",
  "self harm",
  "no reason to live",
].map(foldTopic);

export function hasSeriousDistressSignal(note: string | null | undefined): boolean {
  if (!note) return false;

  const folded = foldTopic(note);
  return SERIOUS_DISTRESS_PHRASES.some((phrase) => folded.includes(phrase));
}