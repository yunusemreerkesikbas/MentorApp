"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MediaImage as Image } from "@/components/media-image";
import {
  Check,
  FlipHorizontal2,
  Maximize2,
  MessageCircleQuestion,
  Pencil,
  Repeat,
  Undo2,
  X,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useTranslations } from "next-intl";
import type { NotebookEntryDto } from "@mentor/types";
import { NOTEBOOK_NOTE_MAX_LENGTH } from "@mentor/validation";
import { Link } from "@/i18n/navigation";
import { FormError } from "@/components/form";
import { NotebookCompactButton } from "@/components/notebook/notebook-compact-button";
import { SWIPE_THRESHOLD_PX, swipeVerdict } from "@mentor/core/notebook-review-deck";

/**
 * One card in the review deck: question on the front, context on the back, answered by swiping it
 * away or by the buttons the panel puts underneath.
 *
 * The flip is not decoration. Everything on the back — subject, topic, error type, review count —
 * used to sit *on top of* the photo, permanently visible, which meant the student read "Permütasyon
 * · Dikkat hatası" before they read the question. That is a spoiler in a screen whose only purpose
 * is unaided recall: a review that hands over half the answer measures recognition, not retrieval.
 * Front face carries the question and nothing else; the context is one tap away for whoever wants
 * it, and flipping is never required to answer.
 *
 * The box is a fixed 4:5 for every entry, not the photo's own aspect ratio. Two faces have to share
 * one footprint or flipping resizes the card mid-turn, and a deck whose cards are all different
 * shapes cannot show a stack behind the top one. The photo is `object-contain` on the card's own
 * surface, so the leftover space reads as card margin rather than the black letterbox bars a fixed
 * portrait box used to produce — and the zoom control hands the full-bleed view to
 * `NotebookImageLightbox`, which already exists for exactly that.
 *
 * ponytail: the card is a `div` with an `onClick`, not a `button`. It contains its own controls
 * (zoom, flip) and a link on the back; nesting those inside a button is invalid HTML and breaks
 * keyboard order. The flip toggle beside it is the keyboard path — tap-to-flip is the pointer
 * shortcut, never the only way in.
 */

export interface NotebookReviewCardProps {
  entry: NotebookEntryDto;
  /** Answer in flight — freezes the gesture so one card cannot be answered twice. */
  busy: boolean;
  onSolved: () => void;
  onMissed: () => void;
  /** Full-size preview; null for a text-only entry, which has no photo to open. */
  onZoom: (() => void) | null;
  /** Persists the note edited on the back; rejects so the field can show its own failure. */
  onNoteSave: (note: string | null) => Promise<void>;
  /** Same contract for the answer the student recorded. */
  onSolutionNoteSave: (note: string | null) => Promise<void>;
  /** Full-size answer photo; null when this card has no solution photo. */
  onSolutionZoom: (() => void) | null;
  /**
   * Space turns the card. Off while something layered over the deck (the lightbox) or an answer in
   * flight owns the moment, so the key cannot turn a card nobody is looking at.
   */
  shortcuts: boolean;
}

/**
 * Tight enough that the card visibly foreshortens as it turns — the same reasoning (and roughly the
 * same value) as the notebook's own page turn, where a far perspective flattened the arc into a wipe.
 */
const FLIP_PERSPECTIVE_PX = 1400;

/** Pointer travel past which a gesture is a drag, so the click that follows it must not flip. */
const TAP_SLOP_PX = 4;

/** Where the verdict labels start fading in — early enough to read as a hint, not a verdict yet. */
const LABEL_START_PX = 36;

/**
 * One width for everything the deck stacks vertically — card, stack card, action bar, list — so the
 * modal never changes width as the student moves between them. Capped by viewport height as well as
 * width: at `60vh` wide the 4:5 box lands at 75vh tall, leaving room for the actions underneath.
 */
export const REVIEW_CARD_WIDTH = "w-[min(92vw,26rem,60vh)]";

/**
 * The card's footprint, shared with the stack card the panel draws behind it — one deck means one
 * box, and a second copy of these numbers is a deck that drifts out of alignment on the next edit.
 */
export const REVIEW_CARD_BOX = `aspect-[4/5] ${REVIEW_CARD_WIDTH}`;

export function NotebookReviewCard({
  entry,
  busy,
  onSolved,
  onMissed,
  onZoom,
  onNoteSave,
  onSolutionNoteSave,
  onSolutionZoom,
  shortcuts,
}: NotebookReviewCardProps) {
  const t = useTranslations("notebook");
  const reduceMotion = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  /** A caret is in the note field: the card must stop answering and stop turning under it. */
  const [editing, setEditing] = useState(false);
  /**
   * The question photo failed to load. Without this the front was a blank white card with a
   * browser broken-image glyph in the corner: nothing to recall, and no hint which mistake it was.
   * The card falls back to the text-only front, which at least names the subject.
   */
  const [photoFailed, setPhotoFailed] = useState(false);
  const hasPhoto = Boolean(entry.url) && !photoFailed;

  useEffect(() => {
    if (!shortcuts || editing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      // A focused control inside the deck already answers Space with its own click; turning the
      // card as well would make the flip button a double flip and "Çözebildim" an answer plus a
      // turn. Focus left *outside* the dialog (the shelf button that opened the deck keeps it) is
      // the opposite case: the key is ours, and letting it through would press that button again.
      if (target?.closest("button, a") && target.closest('[role="dialog"]')) return;
      event.preventDefault();
      setFlipped((current) => !current);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing, shortcuts]);

  /**
   * A drag ends with a click on the same element, which would flip the card the student just
   * answered. Set while the pointer travels, cleared when a fresh one goes down.
   */
  const dragMoved = useRef(false);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-9, 0, 9]);
  const missedOpacity = useTransform(
    x,
    [-SWIPE_THRESHOLD_PX, -LABEL_START_PX],
    [1, 0],
  );
  const solvedOpacity = useTransform(
    x,
    [LABEL_START_PX, SWIPE_THRESHOLD_PX],
    [0, 1],
  );

  const draggable = !reduceMotion && !busy && !editing;

  return (
    <motion.div
      className={`relative ${REVIEW_CARD_BOX} touch-pan-y overflow-hidden rounded-[var(--radius-card)]`}
      style={{
        x,
        rotate,
        // `--color-surface`, not `--color-bg`: on the dark theme the two are #1a1d24 and #12141a,
        // and the card sits on an 85%-black scrim — at `bg` it dissolves into the backdrop with no
        // edge at all. The hairline is the same one `NotebookEntryCard` draws, and it is what gives
        // the card a border in the dark theme where the shadow cannot.
        backgroundColor: "var(--color-surface)",
        border:
          "1px solid color-mix(in srgb, var(--color-main) 10%, transparent)",
        boxShadow: "var(--shadow-card)",
        perspective: reduceMotion ? undefined : FLIP_PERSPECTIVE_PX,
        cursor: draggable ? "grab" : "default",
      }}
      drag={draggable ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.55}
      dragSnapToOrigin
      whileDrag={{ cursor: "grabbing" }}
      onPointerDown={() => {
        dragMoved.current = false;
      }}
      onDrag={(_, info) => {
        if (Math.abs(info.offset.x) > TAP_SLOP_PX) dragMoved.current = true;
      }}
      onDragEnd={(_, info) => {
        const verdict = swipeVerdict(info.offset.x, info.velocity.x);
        if (verdict === "solved") onSolved();
        if (verdict === "missed") onMissed();
      }}
      onClick={() => {
        if (dragMoved.current || busy || editing) return;
        setFlipped((current) => !current);
      }}
    >
      {reduceMotion ? (
        // No 3D at all rather than a slower turn: a card rotating through 180° is the motion being
        // opted out of, and only one face is ever mounted so the hidden one cannot take focus.
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={flipped ? "back" : "front"}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {flipped ? (
              <CardBack
                entry={entry}
                onNoteSave={onNoteSave}
                onSolutionNoteSave={onSolutionNoteSave}
                onSolutionZoom={onSolutionZoom}
                onEditing={setEditing}
              />
            ) : (
              <CardFront entry={entry} photo={hasPhoto} onPhotoError={() => setPhotoFailed(true)} />
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <motion.div
          className="absolute inset-0"
          style={{ transformStyle: "preserve-3d" }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Both faces stay mounted so the turn has something to show on the way round; `inert`
              keeps the one facing away out of the tab order and away from screen readers. */}
          <div
            className="absolute inset-0"
            style={{ backfaceVisibility: "hidden" }}
            inert={flipped}
          >
            <CardFront entry={entry} photo={hasPhoto} onPhotoError={() => setPhotoFailed(true)} />
          </div>
          <div
            className="absolute inset-0"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
            inert={!flipped}
          >
            <CardBack
              entry={entry}
              onNoteSave={onNoteSave}
              onSolutionNoteSave={onSolutionNoteSave}
              onSolutionZoom={onSolutionZoom}
              onEditing={setEditing}
            />
          </div>
        </motion.div>
      )}

      {/* Controls sit outside the turning element: one flip toggle and one zoom button in the DOM
          instead of a duplicate pair per face, which would put a focusable control behind the card. */}
      <div className="absolute right-2 top-2 flex gap-1.5">
        {onZoom && hasPhoto && !flipped ? (
          <CardControl
            label={t("review_zoom")}
            onClick={() => {
              dragMoved.current = false;
              onZoom();
            }}
          >
            <Maximize2 aria-hidden size={17} strokeWidth={2.25} />
          </CardControl>
        ) : null}
        <CardControl
          label={flipped ? t("review_flip_back") : t("review_flip")}
          pressed={flipped}
          onClick={() => setFlipped((current) => !current)}
        >
          {flipped ? (
            <Undo2 aria-hidden size={17} strokeWidth={2.25} />
          ) : (
            <FlipHorizontal2 aria-hidden size={17} strokeWidth={2.25} />
          )}
        </CardControl>
      </div>

      {/* The verdict a release would produce right now, as colour and a glyph. It used to be the
          button's own words stamped on the card — but the words are already on the buttons two
          inches below, and reading a label mid-flick is slower than seeing the card go green. The
          icons are the same pair the buttons carry, which is what ties the gesture to them. */}
      {draggable ? (
        <>
          <SwipeCue
            side="left"
            opacity={missedOpacity}
            tint="var(--color-main)"
            fill="var(--color-surface)"
            ink="var(--color-main)"
          >
            <X aria-hidden size={30} strokeWidth={2.5} />
          </SwipeCue>
          <SwipeCue
            side="right"
            opacity={solvedOpacity}
            tint="var(--color-success)"
            fill="var(--color-success)"
            ink="var(--color-btn-label)"
          >
            <Check aria-hidden size={32} strokeWidth={3} />
          </SwipeCue>
        </>
      ) : null}
    </motion.div>
  );
}

/**
 * One side's swipe feedback: the card washed in the verdict's colour with its icon on top, both
 * fading in together as the drag crosses the hint zone.
 *
 * ponytail: the wash is a plain tinted overlay, not a gradient or a border animation. It reads at a
 * glance from the corner of the eye, which is the only place anyone looks while flicking a card.
 */
function SwipeCue({
  side,
  opacity,
  tint,
  fill,
  ink,
  children,
}: {
  side: "left" | "right";
  opacity: MotionValue<number>;
  /** Colour washed over the whole card. */
  tint: string;
  /** Badge background — outlined for a miss, solid for a solve, same as the buttons. */
  fill: string;
  ink: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      aria-hidden
      style={{ opacity }}
      className="pointer-events-none absolute inset-0"
    >
      <div
        className="absolute inset-0 rounded-[var(--radius-card)]"
        style={{
          backgroundColor: `color-mix(in srgb, ${tint} 22%, transparent)`,
        }}
      />
      <div
        className={`absolute top-1/2 flex size-16 -translate-y-1/2 items-center justify-center rounded-full ${
          side === "left" ? "left-4 -rotate-6" : "right-4 rotate-6"
        }`}
        style={{
          backgroundColor: fill,
          color: ink,
          border: `2px solid color-mix(in srgb, ${tint} 45%, transparent)`,
        }}
      >
        {children}
      </div>
    </motion.div>
  );
}

/** Small round control on the card surface — same shape whichever face is up. */
function CardControl({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className="group relative flex">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full outline-none transition-transform duration-150 hover:scale-105 focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--color-surface) 80%, transparent)",
          color: "var(--color-main)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        {children}
      </button>
      {/* Below and right-aligned. Above would hang off the card onto the backdrop; centred would
          be clipped, because these sit in the top-*right* corner of a card that is `overflow-hidden`
          and the label is wider than the 44px button it belongs to. Same contract as the deck
          buttons' — the accessible name is the `aria-label`, this is decoration for pointer users. */}
      <span
        aria-hidden
        className="pointer-events-none absolute right-0 top-full z-10 mt-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none"
        style={{
          backgroundColor: "var(--color-surface)",
          color: "var(--color-main)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

/**
 * The question, and only the question.
 *
 * A text-only entry has no photo to show, so its subject line stands in as the prompt — there is
 * nothing else that could identify which mistake this is. That is a weaker front than a photo's,
 * and it is the best this entry can do.
 *
 * Exported for the list's fan (`NotebookReviewFanCard`), which shows every card by this same front:
 * the card that shrinks into the hand has to be the card that was on screen.
 */
export function CardFront({
  entry,
  photo,
  onPhotoError,
  priority = true,
}: {
  entry: NotebookEntryDto;
  /** False for a text-only entry and for a photo that failed to load — both get the text front. */
  photo: boolean;
  onPhotoError: () => void;
  /** The review card's photo is the screen; the fan's are a dozen at once and can wait their turn. */
  priority?: boolean;
}) {
  const t = useTranslations("notebook");
  const label = entry.topicName ?? entry.subjectName;

  // No tint behind a photo. The tint exists to answer "which face is up" before the text does — and
  // on a photo card that question is already answered by the content: one face is a photograph, the
  // other is writing. What it added instead was a coloured frame the photo has to fight, and a hard
  // band where the photo's own white met it. Only the text-only front, where both faces are words
  // and colour is the *only* thing telling them apart, keeps it.
  if (photo && entry.url) {
    return (
      <Image
        src={entry.url}
        onError={onPhotoError}
        alt=""
        fill
        sizes="(max-width: 640px) 92vw, 26rem"
        className="object-contain"
        priority={priority}
        // The bucket host is not in `images.remotePatterns` — the app configures none — so the
        // optimizer refuses it and `next/image` throws on render. Every other notebook photo
        // (entry card, lightbox, add panel) has always passed `unoptimized` for this reason;
        // this one was rewritten from a plain `<img>` and lost it.
        unoptimized
      />
    );
  }

  return (
    <div
      className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center"
      style={{ backgroundColor: "var(--color-accent-soft)" }}
    >
      {/* `secondary-text` is #666 and this face is now #C3D9FD: 3.9:1, under the 4.5 DESIGN.md
          requires for readable copy. Mixed down from `main` instead, which lands well clear of it
          on both themes and still reads as the quieter of the two lines. */}
      <MessageCircleQuestion
        aria-hidden
        size={28}
        style={{
          color: "color-mix(in srgb, var(--color-main) 72%, transparent)",
        }}
      />
      <span
        className="text-lg font-bold text-balance"
        style={{ color: "var(--color-main)" }}
      >
        {label ?? t("card_unlabelled")}
      </span>
      <p
        className="text-sm"
        style={{
          color: "color-mix(in srgb, var(--color-main) 72%, transparent)",
        }}
      >
        {entry.url ? t("review_photo_failed") : t("review_question")}
      </p>
    </div>
  );
}

/**
 * What this mistake was: the labels the student wrote when they filed it, plus the community
 * answer if one is waiting. The answer link is the only thing on either face they can act on
 * right now, so it gets the accent and the bottom of the card to itself.
 *
 * Three bands, not a top-aligned stack. The labels are four short lines and the card is a fixed
 * 4:5 box, so stacking everything at the top left roughly seventy percent of the face empty and
 * made the note — the one thing here the student writes — a thin row lost in it. The note now takes
 * the space instead: a well that grows to fill whatever the header does not use, which is also what
 * makes "add a note" read as somewhere to write rather than a link someone forgot to style.
 */
function CardBack({
  entry,
  onNoteSave,
  onSolutionNoteSave,
  onSolutionZoom,
  onEditing,
}: {
  entry: NotebookEntryDto;
  onNoteSave: (note: string | null) => Promise<void>;
  onSolutionNoteSave: (note: string | null) => Promise<void>;
  onSolutionZoom: (() => void) | null;
  onEditing: (editing: boolean) => void;
}) {
  const t = useTranslations("notebook");
  // "Ders · Konu", not one or the other. The back used to show `topicName ?? subjectName`, which
  // meant a labelled card said "Permütasyon" and never named the subject it belongs to — the one
  // piece of context a student flips the card for when a topic name alone is ambiguous.
  const label =
    [entry.subjectName, entry.topicName].filter(Boolean).join(" · ") || null;
  const answered = entry.communityAnsweredAt && entry.communityThreadId;

  return (
    // Plain surface, against the front's tint. A flashcard whose two faces are the same colour
    // gives the turn nothing to land on: mid-flip the card goes edge-on and the only way to know
    // which side came up is to read it. Colour answers that before the text does — and it is the
    // front that carries the tint, because the front is the one you are *asked* to look at.
    <div
      // `pt-16`: the deck's "1 / 5" chip and the flip control both sit on the card's top edge, and
      // at `p-5` the title ran underneath them ("Etiketsiz" lost its first letters to the chip).
      className="flex size-full flex-col gap-4 overflow-y-auto px-5 pb-5 pt-16"
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <div className="flex flex-col gap-2">
        <span
          className="text-lg font-bold text-balance"
          style={{ color: "var(--color-main)" }}
        >
          {label ?? t("card_unlabelled")}
        </span>

        {/* One pill shape for both, so the row reads as one band of metadata. Only the error type
            is tinted — it is the classification the student chose; the review count is a fact
            about the card, and giving it the same colour would make two things look equally
            meaningful when they are not. */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
            // The app's selected-blue, not the lavender chip: the deck's only other colours are the
            // blue CTA family and the success green, and lavender was the one hue from outside it.
            style={{
              color: "var(--play-selected-ink)",
              backgroundColor: "var(--play-selected)",
            }}
          >
            {t(`error_type.${entry.errorType}`)}
          </span>
          {entry.reviewCount > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
              style={{
                color: "var(--color-secondary)",
                border: "1px solid color-mix(in srgb, var(--color-main) 12%, transparent)",
              }}
            >
              <Repeat aria-hidden size={12} />
              {t("card_review_count", { count: entry.reviewCount })}
            </span>
          ) : null}
        </div>
      </div>

      {/* The answer, above the note: it is what the student came to the back of the card for, and
          the note is their commentary on it. Absent entirely when there is no solution — a card
          filed without the answer key is the normal case, not a card missing something. */}
      <SolutionBand
        entry={entry}
        onZoom={onSolutionZoom}
        onSave={onSolutionNoteSave}
        onEditing={onEditing}
      />

      <EditableField
        value={entry.note}
        addLabel={t("review_note_add")}
        editLabel={t("review_note_edit")}
        placeholder={t("review_note_placeholder")}
        grow
        onSave={onNoteSave}
        onEditing={onEditing}
      />

      {answered ? (
        <Link
          href={{
            pathname: "/community/question/[threadId]",
            params: { threadId: entry.communityThreadId! },
          }}
          onClick={(event) => event.stopPropagation()}
          className="mt-auto inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[var(--radius-card)] px-3 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
          style={{
            color: "var(--color-main)",
            backgroundColor: "var(--color-accent-soft)",
          }}
        >
          {t("review_community_answer")}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * An editable block of the student's own writing on the card back — the note, and the solution.
 *
 * The note used to be write-once, filled in when the card was filed. But the moment a card catches
 * you a second time is the moment you actually learn what went wrong — and until now there was
 * nowhere to put that. Review is when the note is born, not when the entry is; the same is true of
 * the answer, which is why one component serves both.
 *
 * ponytail: explicit save, not save-on-blur. This sits on a card that can be swiped away or flipped
 * out from under it; blurring is one of the ways the text disappears, so it cannot also be the way
 * it is committed.
 */
function EditableField({
  value,
  addLabel,
  editLabel,
  placeholder,
  grow,
  onSave,
  onEditing,
}: {
  value: string | null;
  addLabel: string;
  editLabel: string;
  placeholder: string;
  /** Only one field per face may take the leftover height, or they fight over it. */
  grow?: boolean;
  onSave: (next: string | null) => Promise<void>;
  onEditing: (editing: boolean) => void;
}) {
  const t = useTranslations("notebook");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function open() {
    setDraft(value ?? "");
    setFailed(false);
    setEditing(true);
    // The card owns drag and flip; both have to stand down while a caret is in here, or the first
    // gesture inside the textarea answers the card or turns it face-away mid-sentence.
    onEditing(true);
  }

  function close() {
    setEditing(false);
    onEditing(false);
  }

  /**
   * Only a field with something in it (or a caret in it) takes the leftover height. Two empty
   * wells used to fill the whole back, so a card with nothing recorded yet read as a form to fill
   * in rather than the answer side of a flashcard.
   */
  const fills = grow && (editing || Boolean(value));
  const wellClass = `flex min-h-0 flex-col rounded-[var(--radius-card)] p-3 ${
    fills ? "flex-1" : ""
  }`;
  // No grey fill: an empty well is a dashed outline that reads as "write here", a filled one a
  // hairline box on the card's own surface. The warm grey clashed with the deck's blue family.
  const empty = !editing && !value;
  const wellStyle = {
    backgroundColor: "transparent",
    border: empty
      ? "1.5px dashed color-mix(in srgb, var(--play-selected-ink) 35%, transparent)"
      : "1px solid color-mix(in srgb, var(--color-main) 12%, transparent)",
  } as const;

  if (!editing) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          open();
        }}
        className={`${wellClass} group w-full cursor-pointer gap-2 text-left outline-none transition-colors duration-150 hover:border-[color-mix(in_srgb,var(--color-main)_20%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none`}
        style={wellStyle}
      >
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold"
          style={{ color: value ? "var(--color-secondary)" : "var(--play-selected-ink)" }}
        >
          <Pencil aria-hidden size={12} />
          {value ? editLabel : addLabel}
        </span>
        {/* Empty, the well is just its one-line label; the prompt text waits in the textarea. */}
        {value ? (
          <span
            className="overflow-y-auto text-sm text-pretty"
            style={{ color: "var(--color-body)" }}
          >
            {value}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <div
      className={`flex min-h-0 flex-col gap-2 ${fills ? "flex-1" : ""}`}
      onClick={(event) => event.stopPropagation()}
    >
      <textarea
        autoFocus
        maxLength={NOTEBOOK_NOTE_MAX_LENGTH}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label={editLabel}
        placeholder={placeholder}
        className={`${wellClass} min-h-24 resize-none text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]`}
        style={{ ...wellStyle, color: "var(--color-main)" }}
      />
      {failed ? <FormError message={t("error_note_save")} /> : null}
      <div className="flex gap-2">
        <NotebookCompactButton
          busy={busy}
          onClick={() => {
            setBusy(true);
            setFailed(false);
            const trimmed = draft.trim();
            void onSave(trimmed.length > 0 ? trimmed : null)
              .then(close)
              .catch(() => setFailed(true))
              .finally(() => setBusy(false));
          }}
        >
          {t("review_note_save")}
        </NotebookCompactButton>
        <NotebookCompactButton
          variant="secondary"
          disabled={busy}
          onClick={close}
        >
          {t("review_note_cancel")}
        </NotebookCompactButton>
      </div>
    </div>
  );
}

/**
 * The answer the student recorded, on the back of the card where a flashcard's answer belongs.
 *
 * Both halves are optional and shown independently: a photographed answer key with no words, a
 * one-line "should have equalised the denominators" with no photo, or a photo the student later
 * annotates. Nothing here is generated — the notebook's photo categorises, it never solves
 * (AGENTS.md §4) — so an empty band is an invitation to write, not a gap waiting on a model.
 *
 * The photo is a short strip rather than a contained square: the card back also has to hold the
 * note, and a solution photo that takes half the face pushes the writing area off the bottom. The
 * zoom control hands the readable version to `NotebookImageLightbox`, which is where anyone
 * actually reads an answer key.
 */
function SolutionBand({
  entry,
  onZoom,
  onSave,
  onEditing,
}: {
  entry: NotebookEntryDto;
  onZoom: (() => void) | null;
  onSave: (note: string | null) => Promise<void>;
  onEditing: (editing: boolean) => void;
}) {
  const t = useTranslations("notebook");

  return (
    // ponytail: no "ÇÖZÜM" heading over this. The well below already says "çözümü düzenle", so the
    // label repeated it — and a tiny tracked-uppercase kicker is the one piece of chrome this card
    // does not need, on a face that is already fighting for vertical room.
    <div className="flex shrink-0 flex-col gap-2">
      {entry.solutionUrl && onZoom ? (
        <button
          type="button"
          aria-label={t("review_solution_zoom")}
          onClick={(event) => {
            event.stopPropagation();
            onZoom();
          }}
          className="relative h-24 w-full cursor-pointer overflow-hidden rounded-[var(--radius-card)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
          style={{ backgroundColor: "var(--color-surface-container)" }}
        >
          <Image
            src={entry.solutionUrl}
            alt=""
            fill
            sizes="26rem"
            className="object-cover"
            unoptimized
          />
          <span
            aria-hidden
            className="absolute bottom-1.5 right-1.5 flex size-7 items-center justify-center rounded-full"
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--color-surface) 80%, transparent)",
              color: "var(--color-main)",
            }}
          >
            <Maximize2 size={13} />
          </span>
        </button>
      ) : null}

      <EditableField
        value={entry.solutionNote}
        addLabel={t("review_solution_add")}
        editLabel={t("review_solution_edit")}
        placeholder={t("review_solution_placeholder")}
        onSave={onSave}
        onEditing={onEditing}
      />
    </div>
  );
}
