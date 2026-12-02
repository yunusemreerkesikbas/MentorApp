import assert from "node:assert/strict";
import { test } from "node:test";
import type { NotebookPageDoc } from "@mentor/types";
import { NOTEBOOK_MAX_PAGES } from "@mentor/validation";
import { askReady, askTitle, askZones, linkOutcome, stuckOffer } from "../components/notebooks/notebook-ask-flow.ts";
import { appendStroke, bookFace, deskArrival, placeLabel, turnTarget, deskBookPose, bookThickness, dueChipCount, shadeHex, tapeColor, editNotebookInk, nextPageIndex, readPageParam, newWriting, replacePageItem, strokeCoordinates } from "./notebooks-view.ts";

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
test("editing a block retains other layers, paper geometry and web ink", () => {
  const first = newWriting(blank, "first", "#111111");
  const ink = [{ id: "ink", tool: "pen" as const, color: "#111111", opacity: 1, size: 6, points: [1,2,0.5,3,4,0.5] }];
  const image = { ...first, id: "photo", kind: "image" as const, frame: "none" as const, storageKey: "private-photo", z: 9 };
  const doc: NotebookPageDoc = { ...blank, ink, items: [image, first] };
  const edit = replacePageItem(doc, { ...first, text: "My note" });
  assert.equal(edit.items[0], image);
  assert.equal(edit.ink, ink);
  assert.equal(first.text, "");
  assert.equal(newWriting(edit, "next", "#111111").z, 10);
});
test("ink uses design-space coordinates and skips pressure channels", () => {
  assert.equal(strokeCoordinates([0, 3, 0.4, 7, 10, 0.7]), "0,3 7,10");
});

test("ink stops at the shared page budget even while the pen stays active", () => {
  const stroke = { id: "ink", tool: "pen" as const, color: "#111111", opacity: 1, size: 6, points: [1,2,0.5,3,4,0.5,5,6,0.5] };
  const first = appendStroke(blank, stroke, 2, 5);
  const second = appendStroke(first, stroke, 2, 5);
  assert.equal(second.ink[1]?.points.length, 6);
  assert.equal(appendStroke(second, stroke, 2, 100), second);
  assert.equal(appendStroke(second, stroke, 4, 5), second);
});

const pen = { id: "first", tool: "pen" as const, color: "#111111", opacity: 1, size: 6, points: [1, 2, 0.5, 3, 4, 0.5] };
const marker = { ...pen, id: "second", tool: "marker" as const, size: 20 };

test("one eraser gesture removes only the hit strokes and undo restores their order", () => {
  const writing = newWriting(blank, "writing", "#111111");
  const doc: NotebookPageDoc = { ...blank, paper: "grid", items: [writing], ink: [pen, marker, { ...pen, id: "third" }] };
  const initial = { doc, past: [], future: [] };
  const erased = editNotebookInk(initial, { type: "erase", ids: new Set(["first", "third"]) });
  assert.deepEqual(erased.doc.ink, [marker]);
  assert.equal(erased.doc.items, doc.items);
  assert.equal(erased.doc.paper, "grid");
  const undone = editNotebookInk(erased, { type: "undo" });
  assert.equal(undone.doc.ink, doc.ink);
  assert.equal(editNotebookInk(undone, { type: "redo" }).doc.ink, erased.doc.ink);
});

test("redo restores drawing and a new ink edit discards the redo branch", () => {
  const initial = { doc: blank, past: [], future: [] };
  const drawn = editNotebookInk(initial, { type: "draw", stroke: pen });
  const undone = editNotebookInk(drawn, { type: "undo" });
  assert.equal(undone.doc.ink, blank.ink);
  assert.equal(editNotebookInk(undone, { type: "erase", ids: new Set(["missing"]) }), undone);
  assert.deepEqual(editNotebookInk(undone, { type: "redo" }).doc.ink, [pen]);
  const replaced = editNotebookInk(undone, { type: "draw", stroke: marker });
  assert.equal(editNotebookInk(replaced, { type: "redo" }), replaced);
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
