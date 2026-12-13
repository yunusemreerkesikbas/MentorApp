import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { ChecklistMinimalisticIcon } from "@solar-icons/react-native/linear/checklist-minimalistic";
import { CloseIcon } from "@solar-icons/react-native/linear/close";
import { Pen2Icon } from "@solar-icons/react-native/linear/pen-2";
import { bySubject, nextUnansweredIndex, reviewFeedback } from "@mentor/core/notebook-review-deck";
import type { NotebookEntryDto } from "@mentor/types";
import { NOTEBOOK_NOTE_MAX_LENGTH } from "@mentor/validation";
import { fetchNotebookEntries, fetchNotebookEntry, reviewNotebookEntry, updateNotebookEntry, type MistakeScope } from "../../lib/analysis-api.js";
import { haptics } from "../../lib/haptics.js";
import { newRequestId } from "../../lib/request-id.js";
import { createAnswerRequest, type AnswerRequest } from "../../lib/review-session.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { apiMessage, NotebookEntryEditForm } from "../analysis/mistake-entry-forms.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, TextField } from "../ui/index.js";
import { AnswerButton, DeckDone, DeckNote, DeckScene, DeckSlot, GlassButton, useReturns } from "./deck-scene.js";
import { EntryRow } from "./entry-row.js";
import { stuckOffer } from "./notebook-ask-flow.js";
import { NotebookAskPanel } from "./notebook-ask-panel.js";
import { NotebookLightbox } from "./notebook-page.js";
import { DECK_PAPER, DECK_RADIUS, ReviewCard } from "./review-card.js";
import { useNotebookTaxonomy } from "./use-notebook-taxonomy.js";

/** What is studied: what is due, what an analysis asks for, cards ticked in the list, or one card. */
export type DeckSource = { kind: "due" } | { kind: "focus"; scope: MistakeScope } | { kind: "cards"; entries: NotebookEntryDto[] } | { kind: "card"; id: string };
type LayerProps = {
  examId?: string;
  /** Where the last button leads: the notebook, or the analysis that sent the student here. */
  closeLabel: string;
  onChanged: () => void; onDeleted: (id: string) => void; onClose: () => void;
};
/** How long the line about the card just answered stays: the web's time, and a little more to read it on a phone. */
const SAID_MS = 2800;

/** Web `NotebookReviewPanel` and `NotebookFocusReview` in one: the cards are fetched once and stay as they were dealt. */
export function ReviewLayer({ source, ...props }: LayerProps & { source: DeckSource }) {
  return source.kind === "cards" ? <ReviewDeck entries={source.entries} {...props} /> : <FetchedDeck source={source} {...props} />;
}

function FetchedDeck({ source, ...props }: LayerProps & { source: Exclude<DeckSource, { kind: "cards" }> }) {
  const t = useTranslations("notebooks");
  // `turn` deals again: answered cards have left the due list, so its first page holds the next ones.
  const [deal, setDeal] = useState({ early: false, page: 1, turn: 0 });
  const cards = useQuery({
    // Its own key: an answer refreshes everything under "notebook", and that must not deal the cards again.
    queryKey: ["review-deck", source, deal], staleTime: Infinity, gcTime: 0,
    queryFn: async () => {
      if (source.kind === "card") return { entries: [await fetchNotebookEntry(source.id)], more: false };
      const scope = source.kind === "focus" ? source.scope : {};
      const due = deal.early || scope.revisit ? {} : { due: "true", sort: "review" } as const;
      const { items, total, page, pageSize } = await fetchNotebookEntries({ ...scope, status: scope.status ?? "ACTIVE", ...due }, deal.page);
      return { entries: items, more: page * pageSize < total };
    },
  });
  if (cards.data?.entries.length) return (
    <ReviewDeck key={JSON.stringify(deal)} entries={cards.data.entries} {...props}
      onMore={cards.data.more ? () => setDeal(old => old.early ? { ...old, page: old.page + 1 } : { ...old, turn: old.turn + 1 }) : undefined} />
  );
  const single = source.kind === "card";
  const early = !single && !deal.early && !(source.kind === "focus" && source.scope.revisit);
  return (
    <DeckScene title={t(single ? "deckSingle" : "review")} onClose={props.onClose}>
      <DeckSlot under={0}>
        {cards.isPending ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: DECK_RADIUS, backgroundColor: DECK_PAPER.front }}>
            <ActivityIndicator accessibilityLabel={t("review")} size="large" color={DECK_PAPER.icon} />
          </View>
        ) : cards.isError ? (
          <DeckNote title={t("deckLoadError")}>
            <Button label={t("retry")} onPress={() => void cards.refetch()} />
            <Button variant="secondary" label={props.closeLabel} onPress={props.onClose} />
          </DeckNote>
        ) : (
          <DeckNote title={t(early ? "noDueTitle" : "noCardsTitle")} body={t(early ? "noDue" : "noCards")}>
            {early ? <Button label={t("early")} onPress={() => setDeal({ early: true, page: 1, turn: 0 })} /> : null}
            <Button variant="secondary" label={props.closeLabel} onPress={props.onClose} />
          </DeckNote>
        )}
      </DeckSlot>
    </DeckScene>
  );
}

type Sheet = { kind: "list" | "edit" } | { kind: "note" | "solution"; id: string } | { kind: "ask"; id: string; intro: boolean };

function ReviewDeck({ entries, examId, closeLabel, onMore, onChanged, onDeleted, onClose }: LayerProps & { entries: readonly NotebookEntryDto[]; onMore?: () => void }) {
  const t = useTranslations("notebooks");
  const returns = useReturns();
  const router = useRouter();
  const { space, touchTargets } = useThemeTokens();
  const [cards, setCards] = useState(() => bySubject(entries));
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<{ id: string; solved: boolean }[]>([]);
  const [done, setDone] = useState(false);
  /** A card already answered, opened again to look at. */
  const [looking, setLooking] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<1 | -1 | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [posting, setPosting] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const request = useRef<AnswerRequest | null>(null);
  const stuck = useRef<string | null>(null);
  // A note put away unsaved is still there when its sheet is opened again.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const taxonomy = useNotebookTaxonomy(examId);

  const ids = cards.map(card => card.id);
  const answered = new Set(outcomes.map(outcome => outcome.id));
  const left = cards.length - answered.size;
  const byId = (id: string) => cards.find(card => card.id === id);
  const card = looking ? byId(looking) : done ? undefined : cards[index];
  const replace = (updated: NotebookEntryDto) => setCards(old => old.map(each => each.id === updated.id ? updated : each));

  const send = useMutation({
    mutationFn: ({ id, solved, reviewId }: AnswerRequest) => reviewNotebookEntry(id, solved, reviewId),
    onSuccess: (updated, { id, solved }) => {
      const before = byId(id);
      request.current = null;
      if (before && stuckOffer(before, updated, solved)) stuck.current = id;
      haptics.success();
      replace(updated);
      setOutcomes(old => [...old, { id, solved }]);
      setSaid(reviewFeedback(updated)?.kind === "healed" ? t("deckHealed") : returns(updated));
      setLeaving(solved ? 1 : -1);
      onChanged();
    },
    onError: () => haptics.error(),
  });
  const busy = send.isPending || leaving !== null;
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  const answer = (solved: boolean) => {
    if (!card || busy) return;
    setSaid(null);
    request.current = createAnswerRequest(request.current, card.id, solved, newRequestId);
    send.mutate(request.current);
  };
  const gone = () => {
    if (leaving === null) return;
    setLeaving(null);
    const next = nextUnansweredIndex(ids, answered, index);
    if (next < 0) setDone(true); else setIndex(next);
    if (stuck.current) setSheet({ kind: "ask", id: stuck.current, intro: true });
    stuck.current = null;
  };
  const jump = (to: number) => { send.reset(); setSaid(null); setIndex(to); };
  const step = (way: 1 | -1) => {
    let to = index;
    do to = (to + way + cards.length) % cards.length; while (answered.has(cards[to]!.id));
    jump(to);
  };
  const close = () => {
    if (busy) return;
    if (looking) setLooking(null);
    // Leaving half way through says what was done and what still waits.
    else if (!done && outcomes.length) setDone(true);
    else onClose();
  };
  const pick = (id: string) => {
    setSheet(null);
    if (answered.has(id)) return setLooking(id);
    setLooking(null);
    setDone(false);
    jump(ids.indexOf(id));
  };

  const sheetCard = sheet && "id" in sheet ? byId(sheet.id) : undefined;
  const failed = send.isError ? apiMessage(send.error) ?? t("deckError") : null;
  return (
    <DeckScene title={!card ? t("review") : looking || cards.length === 1 ? t("deckSingle") : t("deckCounter", { current: index + 1, total: cards.length })} disabled={busy} onClose={close}
      action={!card ? null : cards.length > 1 ? <GlassButton label={t("deckCards")} Icon={ChecklistMinimalisticIcon} disabled={busy} onPress={() => setSheet({ kind: "list" })} />
        : <GlassButton label={t("deckEdit")} Icon={Pen2Icon} disabled={busy} onPress={() => setSheet({ kind: "edit" })} />}>
      <DeckSlot under={card && !looking ? left - 1 : 0} tall={!card}>
        {card ? <ReviewCard key={card.id} entry={card} answerable={!looking} busy={busy} leaving={leaving} onAnswer={answer} onGone={gone} onZoom={setPhoto}
          onNote={kind => setSheet({ kind, id: card.id })} onCommunity={id => router.push({ pathname: "/(app)/community-thread", params: { id, kind: "question" } } as never)}
          onAsk={looking || cards.length === 1 ? () => setSheet({ kind: "ask", id: card.id, intro: false }) : undefined} />
          : <DeckDone total={cards.length} outcomes={outcomes.flatMap(({ id, solved }) => { const entry = byId(id); return entry ? [{ entry, solved }] : []; })}
            closeLabel={closeLabel} onOpen={setLooking} onMore={onMore} onClose={onClose} />}
      </DeckSlot>
      {card && !looking ? <>
        {/* Always there, so the card does not move when the line about the last one comes and goes. */}
        <View style={{ minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: 24 }}>
          {left > 1 ? <GlassButton label={t("deckPrev")} Icon={AltArrowLeftIcon} disabled={busy} onPress={() => step(-1)} /> : null}
          <AppText accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: "center", fontSize: 14, lineHeight: 20, fontWeight: "800", color: "#fff" }}>{failed ?? said ?? ""}</AppText>
          {left > 1 ? <GlassButton label={t("next")} Icon={AltArrowRightIcon} disabled={busy} onPress={() => step(1)} /> : null}
        </View>
        <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 24, paddingTop: 12 }}>
          <AnswerButton label={t("deckMissed")} Icon={CloseIcon} disabled={busy} sending={send.isPending && !send.variables.solved} onPress={() => answer(false)}
            style={{ backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.6)" }} />
          <AnswerButton label={t("deckSolved")} Icon={CheckIcon} disabled={busy} sending={send.isPending && send.variables.solved} onPress={() => answer(true)}
            style={{ backgroundColor: DECK_PAPER.solved, boxShadow: `0px 4px 0px ${DECK_PAPER.solvedEdge}` }} />
        </View>
      </> : null}

      {sheet?.kind === "list" ? (
        <FormSheet visible title={t("deckCardsTitle")} closeLabel={t("close")} onClose={() => setSheet(null)}>
          <View>{cards.map(entry => <EntryRow key={entry.id} entry={entry} badge={answered.has(entry.id) ? t("deckAnswered") : null} onOpen={({ id }) => pick(id)} />)}</View>
        </FormSheet>
      ) : null}
      {sheet?.kind === "edit" && card ? (
        <FormSheet visible title={t("deckEdit")} closeLabel={t("close")} onClose={() => setSheet(null)}>
          <NotebookEntryEditForm entry={card} taxonomy={taxonomy} onSaved={saved => { replace(saved); setSheet(null); onChanged(); }} onDeleted={() => onDeleted(card.id)} />
        </FormSheet>
      ) : null}
      {sheetCard && (sheet?.kind === "note" || sheet?.kind === "solution") ? (
        <NoteSheet entry={sheetCard} which={sheet.kind} draft={drafts[sheet.kind + sheetCard.id]}
          onSaved={saved => { setDrafts(({ [sheet.kind + saved.id]: _, ...others }) => others); replace(saved); setSheet(null); onChanged(); }}
          onClose={text => { setDrafts(old => ({ ...old, [sheet.kind + sheetCard.id]: text })); setSheet(null); }} />
      ) : null}
      {sheetCard && sheet?.kind === "ask" ? (
        <FormSheet visible title={t("stuckAsk")} closeLabel={t("close")} closeDisabled={posting} onClose={() => setSheet(null)}>
          <NotebookAskPanel entry={sheetCard} intro={sheet.intro} onSkip={() => setSheet(null)} onPostingChange={setPosting}
            onPosted={threadId => { if (threadId) replace({ ...sheetCard, communityThreadId: threadId }); setSheet(null); }} />
        </FormSheet>
      ) : null}
      {photo ? <NotebookLightbox uri={photo} close={() => setPhoto(null)} /> : null}
    </DeckScene>
  );
}

/** Web's note on the back of the card. Saved by hand; put away unsaved, what was written is kept. */
function NoteSheet({ entry, which, draft, onSaved, onClose }: {
  entry: NotebookEntryDto; which: "note" | "solution"; draft?: string; onSaved: (entry: NotebookEntryDto) => void; onClose: (text: string) => void;
}) {
  const t = useTranslations("notebooks");
  const { space } = useThemeTokens();
  const saved = (which === "note" ? entry.note : entry.solutionNote) ?? "";
  const [text, setText] = useState(draft ?? saved);
  const written = text.trim() || null;
  const save = useMutation({
    mutationFn: () => updateNotebookEntry(entry.id, which === "note" ? { note: written } : { solutionNote: written }),
    onSuccess: updated => { haptics.success(); onSaved(updated); },
    onError: () => haptics.error(),
  });
  const label = t(which === "note" ? "addNote" : "addSolutionNote");
  return (
    <FormSheet visible title={label} closeLabel={t("close")} closeDisabled={save.isPending} onClose={() => onClose(text)}
      footer={<View style={{ gap: space.sm }}>
        {save.isError ? <AppText accessibilityLiveRegion="polite" tone="danger">{apiMessage(save.error) ?? t("noteError")}</AppText> : null}
        <Button label={t("noteSave")} loading={save.isPending} disabled={(written ?? "") === saved} onPress={() => save.mutate()} />
      </View>}>
      <TextField hideLabel multiline label={label} placeholder={t(which === "note" ? "noteHint" : "solutionHint")} maxLength={NOTEBOOK_NOTE_MAX_LENGTH} value={text} onChangeText={setText}
        style={{ minHeight: 120, paddingVertical: 12, textAlignVertical: "top", borderWidth: 1.5 }} />
    </FormSheet>
  );
}
