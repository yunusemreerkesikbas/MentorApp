import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SWIPE_FLICK_MIN_PX,
  SWIPE_THRESHOLD_PX,
  SWIPE_VELOCITY_PX_PER_S,
  bySubject,
  nearestReturnDays,
  nextUnansweredIndex,
  reviewFeedback,
  swipeVerdict,
} from "../dist/notebook-review-deck.js";

/** Well under every threshold — a drag that should never answer on its own. */
const SLOW = 0;

describe("swipeVerdict", () => {
  it("answers on distance alone, in the direction travelled", () => {
    assert.equal(swipeVerdict(SWIPE_THRESHOLD_PX, SLOW), "solved");
    assert.equal(swipeVerdict(-SWIPE_THRESHOLD_PX, SLOW), "missed");
  });

  it("leaves a short drag unanswered", () => {
    assert.equal(swipeVerdict(SWIPE_THRESHOLD_PX - 1, SLOW), null);
    assert.equal(swipeVerdict(-(SWIPE_THRESHOLD_PX - 1), SLOW), null);
    assert.equal(swipeVerdict(0, SLOW), null);
  });

  it("answers a fast flick before it reaches the distance threshold", () => {
    assert.equal(swipeVerdict(SWIPE_FLICK_MIN_PX, SWIPE_VELOCITY_PX_PER_S), "solved");
    assert.equal(swipeVerdict(-SWIPE_FLICK_MIN_PX, -SWIPE_VELOCITY_PX_PER_S), "missed");
  });

  it("ignores a fast twitch that never travelled — the tail of a tap", () => {
    assert.equal(swipeVerdict(SWIPE_FLICK_MIN_PX - 1, SWIPE_VELOCITY_PX_PER_S * 4), null);
  });

  it("ignores a flick being reeled back in", () => {
    // Card is 60px to the right but travelling left at speed: the student is cancelling.
    assert.equal(swipeVerdict(60, -SWIPE_VELOCITY_PX_PER_S * 2), null);
  });

  it("still answers a far drag that is being pulled back", () => {
    // Past the distance threshold the gesture already read as an answer; velocity cannot undo it.
    assert.equal(swipeVerdict(SWIPE_THRESHOLD_PX + 40, -SWIPE_VELOCITY_PX_PER_S), "solved");
  });
});

describe("nextUnansweredIndex", () => {
  const deck = ["a", "b", "c", "d"];

  it("walks forward to the next card that has no answer yet", () => {
    assert.equal(nextUnansweredIndex(deck, new Set(), 0), 1);
    assert.equal(nextUnansweredIndex(deck, new Set(["b"]), 0), 2);
  });

  it("wraps back for a card the student jumped past", () => {
    // They started at "c", answered it, and "a"/"b" are still waiting at the top of the deck.
    assert.equal(nextUnansweredIndex(deck, new Set(["c", "d"]), 2), 0);
  });

  it("ends the deck only when every card has been answered", () => {
    assert.equal(nextUnansweredIndex(deck, new Set(["a", "b", "c"]), 2), 3);
    assert.equal(nextUnansweredIndex(deck, new Set(deck), 2), -1);
  });

  it("survives an index past the end of the deck", () => {
    assert.equal(nextUnansweredIndex(deck, new Set(["a"]), 99), 1);
    assert.equal(nextUnansweredIndex([], new Set(), 0), -1);
  });
});

describe("bySubject", () => {
  const card = (id: string, subjectName: string | null) => ({
    id,
    subjectName,
  });

  it("groups a subject's cards together without reordering within the group", () => {
    assert.deepEqual(bySubject([
        card("a", "Matematik"),
        card("b", "Tarih"),
        card("c", "Matematik"),
        card("d", "Tarih"),
      ]).map((entry) => entry.id), ["a", "c", "b", "d"]);
  });

  it("keeps first-seen subject order and gives the unlabelled ones their own group", () => {
    assert.deepEqual(bySubject([
        card("a", "Tarih"),
        card("b", null),
        card("c", "Matematik"),
        card("d", null),
        card("e", "Tarih"),
      ]).map((entry) => entry.id), ["a", "e", "b", "d", "c"]);
  });
});

describe("reviewFeedback", () => {
  const NOW = new Date("2026-08-22T09:00:00.000Z");
  const inDays = (days: number) =>
    new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  it("quotes the days the server actually scheduled", () => {
    assert.deepEqual(reviewFeedback({ status: "ACTIVE", nextReviewAt: inDays(7) }, NOW), { kind: "due", days: 7 });
  });

  it("reports a healed card instead of a date it no longer has", () => {
    assert.deepEqual(reviewFeedback({ status: "HEALED", nextReviewAt: null }, NOW), { kind: "healed" });
  });

  it("says nothing when the card is due again today or already overdue", () => {
    assert.equal(reviewFeedback({ status: "ACTIVE", nextReviewAt: inDays(0) }, NOW), null);
    assert.equal(reviewFeedback({ status: "ACTIVE", nextReviewAt: inDays(-3) }, NOW), null);
  });

  it("says nothing for an active card with no schedule at all", () => {
    assert.equal(reviewFeedback({ status: "ACTIVE", nextReviewAt: null }, NOW), null);
  });

  it("rounds across a clock that is a few hours off the exact interval", () => {
    // The ladder stores "now + 2 days"; the student reads it 3 hours later.
    const stored = new Date(
      NOW.getTime() + 2 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const later = new Date(NOW.getTime() + 3 * 60 * 60 * 1000);
    assert.deepEqual(reviewFeedback({ status: "ACTIVE", nextReviewAt: stored }, later), {
      kind: "due",
      days: 2,
    });
  });
});

describe("nearestReturnDays", () => {
  const NOW = new Date("2026-08-22T09:00:00.000Z");
  const inDays = (days: number) =>
    new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  it("picks the soonest scheduled card and skips healed ones", () => {
    assert.equal(nearestReturnDays(
        [
          { status: "ACTIVE", nextReviewAt: inDays(7) },
          { status: "HEALED", nextReviewAt: null },
          { status: "ACTIVE", nextReviewAt: inDays(4) },
        ],
        NOW,
      ), 4);
  });

  it("has nothing to say when no card is scheduled", () => {
    assert.equal(nearestReturnDays([{ status: "HEALED", nextReviewAt: null }], NOW), null);
  });
});
