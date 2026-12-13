import assert from "node:assert/strict";
import { test } from "node:test";
import type { NotebookPageDoc } from "@mentor/types";
import { createNoteItem } from "@mentor/core/notebook-layout";
import { NOTEBOOK_MAX_PAGES } from "@mentor/validation";
import { askReady, askTitle, askZones, linkOutcome, stuckOffer } from "../components/notebooks/notebook-ask-flow.ts";
import { bookBackStep, bookFace, bookThickness, contentsRow, deskArrival, deskBookPose, dockTools, dueChipCount, entryCard, entryDue, fitPage, layerTools, nextPageIndex, placeLabel, readPageParam, shadeHex, tapeColor, turnTarget, withoutCard, withoutGoneCards, photoItem, growLine, strokePoints, activeFilters, matchesEntry, placeCards } from "./notebooks-view.ts";

const blank: NotebookPageDoc = { version: 1, paper: "plain", items: [], ink: [] };

test("contents append after the highest written page including sparse notebooks", () => {
  assert.equal(nextPageIndex([]), 0);
  assert.equal(nextPageIndex([{ pageIndex: 8 }, { pageIndex: 1 }]), 9);
});
test("page links accept zero-based indices and reject malformed or out-of-range values", () => {
  assert.equal(readPageParam("0"), 0);
  assert.equal(readPageParam("14"), 14);
  assert.equal(readPageParam(String(NOTEBOOK_MAX_PAGES - 1)), NOTEBOOK_MAX_PAGES - 1);
  assert.equal(readPageParam(String(NOTEBOOK_MAX_PAGES)), null);
  for (const value of [undefined, "", "-1", "1.5", "1abc", "9007199254740993"]) assert.equal(readPageParam(value), null);
});
test("the due chip shows only on the mistake book with something due", () => {
  assert.equal(dueChipCount(undefined), null);
  assert.equal(dueChipCount({ kind: "MISTAKE", dueCount: 0 }), null);
  assert.equal(dueChipCount({ kind: "MISTAKE" }), null);
  assert.equal(dueChipCount({ kind: "MISTAKE", dueCount: 3 }), 3);
  assert.equal(dueChipCount({ kind: "CUSTOM", dueCount: 3 }), null);
});

const card = (over: Partial<{ reviewCount: number; communityThreadId: string | null; subjectName: string | null; topicName: string | null }> = {}) =>
  ({ reviewCount: 0, communityThreadId: null, subjectName: null, topicName: null, ...over }) as never;
test("the community is offered on the second miss only, like the web", () => {
  assert.equal(stuckOffer(card(), card({ reviewCount: 1 }), false), false);
  assert.equal(stuckOffer(card({ reviewCount: 1 }), card({ reviewCount: 2 }), false), true);
  assert.equal(stuckOffer(card({ reviewCount: 1 }), card({ reviewCount: 2 }), true), false);
  assert.equal(stuckOffer(card({ reviewCount: 1 }), card({ reviewCount: 2, communityThreadId: "t1" }), false), false);
});
test("a question goes only to joined question zones", () => {
  const zone = (id: string, type: string, myStatus: string | null) => ({ id, type, myStatus }) as never;
  assert.deepEqual(askZones([]), []);
  assert.deepEqual(askZones([zone("a", "QA", "ACTIVE"), zone("b", "CHAT", "ACTIVE"), zone("c", "QA", null), zone("d", "QA", "PENDING")])
    .map((z: { id: string }) => z.id), ["a"]);
});
test("the title starts from the card label", () => {
  assert.equal(askTitle(card({ subjectName: "Fizik", topicName: "Optik" }), "Etiketsiz"), "Fizik · Optik");
  assert.equal(askTitle(card({ subjectName: "Fizik" }), "Etiketsiz"), "Fizik");
  assert.equal(askTitle(card(), "Etiketsiz"), "Etiketsiz");
});
test("a question needs a zone, a 5-200 character title and a body", () => {
  assert.equal(askReady("z", "Fizik · Optik", "Takıldım"), true);
  assert.equal(askReady("", "Fizik · Optik", "Takıldım"), false);
  assert.equal(askReady("z", " Din ", "Takıldım"), false);
  assert.equal(askReady("z", "x".repeat(201), "Takıldım"), false);
  assert.equal(askReady("z", "Fizik · Optik", "  "), false);
  assert.equal(askReady("z", "Fizik · Optik", "x".repeat(4001)), false);
});
test("a failed link still opens the posted question", () => {
  assert.deepEqual(linkOutcome("linked"), { toast: "linked", openThread: true });
  assert.deepEqual(linkOutcome("failed"), { toast: "linkFailed", openThread: true });
});

const summary = (over: Record<string, unknown> = {}) => ({ id: "b1", kind: "MISTAKE", examId: null, subjectRef: null, subjectName: null,
  title: "Yanlış Defterim", cover: { color: "navy", material: "cloth" }, pageCount: 4, dueCount: 0, updatedAt: "", ...over }) as never;
const tt = (key: string, params?: Record<string, unknown>) => `${key}:${JSON.stringify(params ?? {})}`;
test("book face: a due mistake notebook gets its sticky note and one tab per due card", () => {
  const face = bookFace(summary({ dueCount: 3 }), tt);
  assert.equal(face.dueLabel, 'deskDue:{"count":3}');
  assert.equal(face.tabs, 3);
  assert.equal(face.meta, 'pages:{"n":4}');
  assert.equal(face.tape, null);
});
test("book face: nothing due means no note and no tabs; tabs stop at five", () => {
  assert.equal(bookFace(summary(), tt).dueLabel, null);
  assert.equal(bookFace(summary(), tt).tabs, 0);
  assert.equal(bookFace(summary({ dueCount: 9 }), tt).tabs, 5);
});
test("book face: a subject notebook wears its subject tape and never the due marks", () => {
  const face = bookFace(summary({ kind: "CUSTOM", subjectName: "Tarih", subjectRef: "tarih", dueCount: 2, title: "Tarih" }), tt);
  assert.deepEqual(face.tape, { key: "tarih", name: "Tarih" });
  assert.equal(face.dueLabel, null);
  assert.equal(face.tabs, 0);
});
test("book face: an untitled book falls back to the cover title", () => {
  assert.equal(bookFace(summary({ title: null }), tt).title, "coverTitle:{}");
});
test("desk arithmetic matches the web desk", () => {
  assert.equal(bookThickness(0), 2.6);
  assert.equal(bookThickness(100), 7.2);
  assert.equal(shadeHex("#33415c", -0.35), "#212a3c");
  assert.equal(tapeColor("tarih"), tapeColor("tarih"));
});

test("desk pose: a book keeps its pose, never lies square, and spins less when lifted", () => {
  const rest = deskBookPose("b1", false);
  assert.deepEqual(deskBookPose("b1", false), rest);
  assert.ok(Math.abs(rest.rotateZ) >= 1 && Math.abs(rest.rotateZ) <= 5);
  assert.equal(rest.rotateX, 34);
  const lifted = deskBookPose("b1", true);
  assert.ok(Math.abs(lifted.rotateZ) < Math.abs(rest.rotateZ));
  assert.ok(lifted.rotateX < rest.rotateX);
});

test("turning: cover, contents, then the written pages; nothing past either end", () => {
  assert.equal(turnTarget("cover", 1, 0), "contents");
  assert.equal(turnTarget("cover", -1, 3), null);
  assert.equal(turnTarget("contents", -1, 3), "cover");
  assert.equal(turnTarget("contents", 1, 0), null);
  assert.equal(turnTarget("contents", 1, 3), 0);
  assert.equal(turnTarget(0, -1, 3), "contents");
  assert.equal(turnTarget(1, 1, 3), 2);
  assert.equal(turnTarget(2, 1, 3), null);
});
test("the pager names where the book is open", () => {
  assert.equal(placeLabel("cover", tt), "cover:{}");
  assert.equal(placeLabel("contents", tt), "contents:{}");
  assert.equal(placeLabel(0, tt), 'page:{"n":1}');
});

test("the notebook the form just made waits off the desk, then opens (first custom) or drops", () => {
  const mistake = { id: "m", kind: "MISTAKE" };
  const first = { id: "a", kind: "CUSTOM" };
  const second = { id: "b", kind: "CUSTOM" };
  assert.deepEqual(deskArrival(null, [mistake, first], false), { kind: "idle" });
  // Either order: the list may refresh before or after the form closes.
  assert.deepEqual(deskArrival("a", [mistake], true), { kind: "idle" });
  assert.deepEqual(deskArrival("a", [mistake], false), { kind: "idle" });
  assert.deepEqual(deskArrival("a", [mistake, first], true), { kind: "hold", id: "a" });
  assert.deepEqual(deskArrival("a", [mistake, first], false), { kind: "open", id: "a" });
  assert.deepEqual(deskArrival("b", [mistake, first, second], true), { kind: "hold", id: "b" });
  assert.deepEqual(deskArrival("b", [mistake, first, second], false), { kind: "drop", id: "b" });
});

test("a page always fits its space and keeps the A4 shape", () => {
  assert.deepEqual(fitPage({ width: 366, height: 600 }), { width: 366, height: 517 });
  assert.deepEqual(fitPage({ width: 336, height: 400 }), { width: 283, height: 400 });
  assert.deepEqual(fitPage({ width: 336, height: -20 }), { width: 0, height: 0 });
});

test("a contents row is named by its note, topic, subject, what lies on it, then its number", () => {
  const t = (key: string, params?: Record<string, string | number>) => [key, ...Object.values(params ?? {})].join(" ");
  const page = { pageIndex: 4, noteTitle: null, topicName: null, subjectRef: null, subjectName: null, entryCount: 0, dueCount: 0, stickerCount: 0, inkCount: 0 };
  const title = (over: Partial<typeof page> | Record<string, string | number>) => contentsRow({ ...page, ...over }, t).title;
  assert.equal(title({ noteTitle: "Problemler", topicName: "B\u00f6lme" }), "Problemler");
  assert.equal(title({ topicName: "B\u00f6lme", subjectName: "Matematik" }), "B\u00f6lme");
  assert.equal(title({ subjectName: "Matematik", entryCount: 2 }), "Matematik");
  assert.equal(title({ entryCount: 2, inkCount: 1 }), "contentsCards 2");
  assert.equal(title({ inkCount: 1, stickerCount: 1 }), "contentsInk");
  assert.equal(title({ stickerCount: 1 }), "contentsStickers");
  assert.equal(title({}), "page 5");
});

test("a contents row carries its number, its reviews and the colour of its subject", () => {
  const t = (key: string) => key;
  const page = { pageIndex: 0, noteTitle: "Kuvvet", topicName: null, subjectRef: null, subjectName: null, entryCount: 1, dueCount: 2, stickerCount: 0, inkCount: 0 };
  assert.deepEqual(contentsRow(page, t), { title: "Kuvvet", number: 1, due: 2, dot: "#d8cdb8" });
  assert.equal(contentsRow({ ...page, subjectRef: "fizik" }, t).dot, tapeColor("fizik"));
});

test("tools per notebook and per thing on the page", () => {
  assert.deepEqual(dockTools("MISTAKE"), ["add", "index", "sticker", "paper", "draw", "note"]);
  assert.deepEqual(dockTools("CUSTOM"), ["photo", "sticker", "paper", "draw", "note"]);
  assert.deepEqual(layerTools("text"), ["edit", "font", "color", "front", "remove"]);
  assert.deepEqual(layerTools("entry"), ["study", "front", "remove"]);
  assert.deepEqual(layerTools("image"), ["enlarge", "front", "remove"]);
  assert.deepEqual(layerTools("sticker"), ["duplicate", "front", "remove"]);
});

test("back peels a page one layer at a time: panel, pen tray, selection, then the notebook", () => {
  const page = { panelOpen: true, drawing: true, selectedId: "a" };
  assert.equal(bookBackStep(page), "closePanel");
  assert.equal(bookBackStep({ ...page, panelOpen: false }), "stopDrawing");
  assert.equal(bookBackStep({ ...page, panelOpen: false, drawing: false }), "deselect");
  assert.equal(bookBackStep({ panelOpen: false, drawing: false, selectedId: null }), "leave");
});

test("a card deleted from the notebook leaves the page too: the server refuses a page that still holds it", () => {
  const card = { ...createNoteItem("a", "x", []), kind: "entry" as const, entryId: "e1" };
  const gone = { ...card, id: "b", entryId: "e2" };
  const doc: NotebookPageDoc = { ...blank, items: [card, gone, createNoteItem("c", "Not", [])] };
  assert.deepEqual(withoutGoneCards(doc, [{ id: "e1" }]).items.map(item => item.id), ["a", "c"]);
  assert.equal(withoutGoneCards(doc, [{ id: "e1" }, { id: "e2" }]), doc);
});

test("a card is due from its review moment until it has healed", () => {
  const now = Date.parse("2026-12-12T10:00:00Z");
  assert.equal(entryDue({ status: "ACTIVE", nextReviewAt: "2026-12-12T09:59:00Z" }, now), true);
  assert.equal(entryDue({ status: "ACTIVE", nextReviewAt: "2026-12-13T00:00:00Z" }, now), false);
  assert.equal(entryDue({ status: "HEALED", nextReviewAt: null }, now), false);
});

test("a card's writing grows and shrinks with the card, and keeps only the note lines that fit", () => {
  const usual = entryCard({ width: 799, height: 300 });
  assert.equal(usual.unit, 1);
  assert.equal(usual.noteLines, 2);
  assert.equal(Math.round(entryCard({ width: 799 / 2, height: 150 }).unit * 100), 50);
  assert.ok(entryCard({ width: 480, height: 500 }).noteLines > 3);
  assert.equal(entryCard({ width: 799, height: 120 }).noteLines, 0);
});

test("a card deleted from here goes from the open page by name", () => {
  const card = { ...createNoteItem("a", "x", []), kind: "entry" as const, entryId: "e1" };
  const doc: NotebookPageDoc = { ...blank, items: [card] };
  assert.deepEqual(withoutCard(doc, "e1").items, []);
  assert.equal(withoutCard(doc, "e2"), doc);
});

test("a page photo keeps its shape, fits the page and lands in its middle, on top", () => {
  const under = { ...createNoteItem("n", "Not", []), z: 4 };
  const wide = photoItem("p", { key: "k", uri: "file:///a.jpg", width: 4000, height: 2000 }, [under]);
  assert.deepEqual([wide.width, wide.height, wide.x, wide.z], [640, 320, 220, 5]);
  const tall = photoItem("p", { key: "k", uri: "file:///a.jpg", width: 1000, height: 4000 }, []);
  assert.deepEqual([tall.width, tall.height], [160, 640]);
  const unknown = photoItem("p", { key: "k", uri: "file:///a.jpg", width: 0, height: 0 }, []);
  assert.deepEqual([unknown.width, unknown.height], [640, 640]);
});

test("an erasing finger is followed in steps no longer than the eraser", () => {
  assert.deepEqual(strokePoints(null, { x: 5, y: 5 }, 10), [{ x: 5, y: 5 }]);
  const steps = strokePoints({ x: 0, y: 0 }, { x: 30, y: 40 }, 10);
  assert.equal(steps.length, 5);
  assert.deepEqual(steps.at(-1), { x: 30, y: 40 });
});

test("a running line is a whole path from its first sample on, also after it was wiped under the finger", () => {
  assert.equal(growLine("", 10, 20.04), "M10.0 20.0L10.0 20.0");
  assert.equal(growLine(growLine("", 10, 20), 0.00000001, 30), "M10.0 20.0L10.0 20.0L0.0 30.0");
});

test("the list's search reads topic, subject, notes and error type, whatever the Turkish casing", () => {
  const entry = { subjectName: "TYT Türkçe", topicName: "İŞÇİ hakları", note: "Kökü atladım", solutionNote: "Önce kökü bul" };
  for (const query of ["işçi", "İŞÇİ", " türkçe ", "KÖKÜ", "önce", "dikkat", "isci", "turkce", "koku"]) assert.equal(matchesEntry(entry, query, "Biliyordum, dikkat hatası"), true, query);
  assert.equal(matchesEntry(entry, "fizik", "Biliyordum, dikkat hatası"), false);
  assert.equal(matchesEntry(entry, "  ", "Biliyordum, dikkat hatası"), true, "an empty search hides nothing");
  // An English note typed under Turkish rules would turn "I" into "ı" and never be found again.
  assert.equal(matchesEntry({ subjectName: null, topicName: null, note: "ISSUE", solutionNote: null }, "issue", ""), true);
});
test("filters that came with a link and have no chip of their own show as chips that can go", () => {
  assert.deepEqual(activeFilters({}), []);
  assert.deepEqual(activeFilters({ subjectRef: "tyt-matematik", status: "ACTIVE", errorType: "TIME" }), []);
  assert.deepEqual(activeFilters({ examId: "e1", mockExamId: "m1", revisit: "true", days: "30" }).map(chip => chip.key), ["examId", "mockExamId", "revisit"]);
  // The window belongs to the missed-again filter and leaves with it.
  assert.deepEqual(activeFilters({ revisit: "true", days: "30" })[0]?.without, { revisit: undefined, days: undefined });
});
test("cards put on a page land in free spots until the page is full", () => {
  const ids = () => { let n = 0; return () => `item-${(n += 1)}`; };
  const two = placeCards(blank, [{ id: "a", aspect: null }, { id: "b", aspect: 1.5 }], ids());
  assert.equal(two.limit, null);
  assert.deepEqual(two.items.map(item => item.kind === "entry" && item.entryId), ["a", "b"]);
  const [first, second] = two.items;
  assert.ok(first && second && second.y >= first.y + first.height, "the second card lies below the first one");
  const many = placeCards(blank, Array.from({ length: 14 }, (_, n) => ({ id: `e${n}`, aspect: null })), ids());
  assert.equal(many.items.length, 12);
  assert.equal(many.limit, "entries");
});
test("a card already on the page is not put there twice", () => {
  const { items } = placeCards(blank, [{ id: "a", aspect: null }], () => "i1");
  assert.deepEqual(placeCards({ ...blank, items }, [{ id: "a", aspect: null }], () => "i2"), { items: [], limit: null });
});
