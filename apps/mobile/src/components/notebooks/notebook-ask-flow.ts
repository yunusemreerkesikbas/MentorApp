import type { NotebookEntryDto, ZoneView } from "@mentor/types";

type Card = Pick<NotebookEntryDto, "reviewCount" | "communityThreadId">;

/** Web `notebook-review-panel`: a card already reviewed and missed again, not yet asked about. */
export function stuckOffer(before: Card, after: Card, solved: boolean): boolean {
  return !solved && before.reviewCount > 0 && !after.communityThreadId;
}

/** A question belongs in a question zone the student has joined. */
export function askZones(zones: readonly ZoneView[]): ZoneView[] {
  return zones.filter(zone => zone.type === "QA" && zone.myStatus === "ACTIVE");
}

export function askTitle(entry: Pick<NotebookEntryDto, "subjectName" | "topicName">, unlabelled: string): string {
  return [entry.subjectName, entry.topicName].filter(Boolean).join(" · ") || unlabelled;
}

/** The forum's own limits: a QA title is 5–200 characters, a body 1–4000. */
export function askReady(zoneId: string, title: string, body: string): boolean {
  const heading = title.trim().length;
  const text = body.trim().length;
  return Boolean(zoneId) && heading >= 5 && heading <= 200 && text >= 1 && text <= 4000;
}

/** The question is public either way, so a failed link never holds it back. */
export function linkOutcome(result: "linked" | "failed"): { toast: "linked" | "linkFailed"; openThread: true } {
  return { toast: result === "linked" ? "linked" : "linkFailed", openThread: true };
}
