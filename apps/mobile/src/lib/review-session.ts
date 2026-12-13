import { nearestReturnDays } from "@mentor/core/notebook-review-deck";
import type { NotebookEntryDto } from "@mentor/types";

export type AnswerRequest = { id: string; solved: boolean; reviewId: string };
/**
 * What an answer is sent as. The server files one review per id and refuses the id with another answer,
 * so pressing the same button again after a failure repeats the request, and the other button is a new one.
 */
export function createAnswerRequest(previous: AnswerRequest | null, id: string, solved: boolean, newId: () => string): AnswerRequest {
  return previous?.id === id && previous.solved === solved ? previous : { id, solved, reviewId: newId() };
}

type Line<Key extends string> = { key: Key; values: Record<string, number> };
/** The closing words of a deck (web `DonePanel`). With nothing solved it says what comes next instead of a score. */
export function deckSummary(total: number, outcomes: readonly { entry: Pick<NotebookEntryDto, "status" | "nextReviewAt">; solved: boolean }[], now: Date): {
  title: "doneTitle" | "leftTitle";
  line: Line<"doneSummary" | "doneNone" | "doneNoneOne" | "leftSummary">;
  next: Line<"doneNext" | "doneNextOne"> | null;
  healed: Line<"doneHealed" | "doneHealedOne"> | null;
} {
  const answered = outcomes.length;
  const solved = outcomes.filter(outcome => outcome.solved).length;
  const healed = outcomes.filter(outcome => outcome.entry.status === "HEALED").length;
  const left = answered < total;
  const days = !left && solved ? nearestReturnDays(outcomes.map(outcome => outcome.entry), now) : null;
  return {
    title: left ? "leftTitle" : "doneTitle",
    line: left ? { key: "leftSummary", values: { answered, skipped: total - answered } }
      : solved ? { key: "doneSummary", values: { total, solved } }
        : { key: answered === 1 ? "doneNoneOne" : "doneNone", values: { count: answered } },
    next: days === null ? null : { key: days === 1 ? "doneNextOne" : "doneNext", values: { days } },
    healed: healed ? { key: healed === 1 ? "doneHealedOne" : "doneHealed", values: { count: healed } } : null,
  };
}
