import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { NotebookPageDoc, NotebookPaper } from "@mentor/types";
import { createPageSaver } from "./notebook-saver.ts";

const doc = (paper: NotebookPaper = "ruled"): NotebookPageDoc => ({ version: 1, paper, items: [], ink: [] });
/** Lets every promise already settled run its followers. */
const settle = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

/** A server that answers when told to. */
function fakeServer() {
  const calls: { page: number; doc: NotebookPageDoc; ok: () => Promise<void>; refuse: () => Promise<void> }[] = [];
  const put = (page: number, sent: NotebookPageDoc) => new Promise<string>((resolve, reject) => {
    calls.push({ page, doc: sent,
      ok: () => { resolve(`page ${page}`); return settle(); },
      refuse: () => { reject(new Error("offline")); return settle(); } });
  });
  return { calls, put };
}

function setup() {
  const server = fakeServer();
  const landed: [number, string][] = [];
  const saver = createPageSaver({ put: server.put, onSaved: (page, answer) => { landed.push([page, answer]); } });
  return { ...server, landed, saver };
}

describe("createPageSaver", () => {
  beforeEach(() => { mock.timers.enable({ apis: ["setTimeout"] }); });
  afterEach(() => { mock.timers.reset(); });

  it("saves once, 900 ms after the last change", async () => {
    const { saver, calls, landed } = setup();
    saver.change(0, doc("grid"));
    mock.timers.tick(600);
    const last = doc("dotted");
    saver.change(0, last);
    mock.timers.tick(899);
    await settle();
    assert.equal(calls.length, 0);
    assert.equal(saver.snapshot(), "saving");
    mock.timers.tick(1);
    await settle();
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.doc, last);
    await calls[0]!.ok();
    assert.equal(saver.snapshot(), "saved");
    assert.deepEqual(landed, [[0, "page 0"]]);
  });

  it("saves at once when the page is turned, one save at a time", async () => {
    const { saver, calls } = setup();
    saver.change(0, doc("grid"));
    const left = saver.flush();
    await settle();
    assert.equal(calls.length, 1);
    saver.change(1, doc("plain"));
    const leftAgain = saver.flush();
    await settle();
    assert.equal(calls.length, 1);
    await calls[0]!.ok();
    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.page, 1);
    await calls[1]!.ok();
    assert.equal(await left, true);
    assert.equal(await leftAgain, true);
  });

  it("shows the newer local copy when the student comes back, not the server's", async () => {
    const { saver, calls } = setup();
    const old = doc();
    const next = doc("grid");
    assert.equal(saver.open(0, old), old);
    saver.change(0, next);
    assert.equal(saver.open(0, old), next);
    const left = saver.flush();
    await settle();
    assert.equal(saver.open(0, old), next, "still the local one while the save is on its way");
    await calls[0]!.ok();
    await left;
    const fresh = doc("plain");
    assert.equal(saver.open(0, fresh), fresh);
  });

  it("never lets an older answer stand in for a newer edit", async () => {
    const { saver, calls } = setup();
    saver.change(0, doc("grid"));
    mock.timers.tick(900);
    await settle();
    const newer = doc("dotted");
    saver.change(0, newer);
    await calls[0]!.ok();
    assert.equal(saver.snapshot(), "saving");
    assert.equal(saver.open(0, doc()), newer);
    mock.timers.tick(900);
    await settle();
    assert.equal(calls[1]!.doc, newer);
    await calls[1]!.ok();
    assert.equal(saver.snapshot(), "saved");
  });

  it("stops on a refused save until a change or a retry, while other pages go on", async () => {
    const { saver, calls } = setup();
    saver.change(0, doc("grid"));
    mock.timers.tick(900);
    await settle();
    await calls[0]!.refuse();
    assert.equal(saver.snapshot(), "error");
    mock.timers.tick(60_000);
    await settle();
    assert.equal(calls.length, 1);

    saver.change(1, doc("plain"));
    mock.timers.tick(900);
    await settle();
    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.page, 1);
    await calls[1]!.ok();
    assert.equal(saver.snapshot(), "error");

    const again = saver.retry();
    await settle();
    assert.equal(saver.snapshot(), "saving");
    assert.equal(calls[2]!.page, 0);
    await calls[2]!.ok();
    assert.equal(await again, true);
    assert.equal(saver.snapshot(), "saved");
  });

  it("tries a refused page again once it is edited", async () => {
    const { saver, calls } = setup();
    saver.change(0, doc("grid"));
    mock.timers.tick(900);
    await settle();
    await calls[0]!.refuse();
    saver.change(0, doc("dotted"));
    assert.equal(saver.snapshot(), "saving");
    mock.timers.tick(900);
    await settle();
    assert.equal(calls.length, 2);
  });

  it("says no to a flush only when a page could not be saved", async () => {
    const { saver, calls } = setup();
    assert.equal(await saver.flush(), true);
    saver.change(0, doc("grid"));
    const left = saver.flush();
    await settle();
    await calls[0]!.refuse();
    assert.equal(await left, false);
  });

  it("drops what is unsaved on discard", async () => {
    const { saver, calls } = setup();
    saver.change(0, doc("grid"));
    saver.discard();
    mock.timers.tick(5_000);
    await settle();
    assert.equal(calls.length, 0);
    assert.equal(saver.snapshot(), "saved");
    const server = doc();
    assert.equal(saver.open(0, server), server);
  });

  it("tells its listeners when the status changes", async () => {
    const { saver, calls } = setup();
    const seen: string[] = [];
    const stop = saver.subscribe(() => seen.push(saver.snapshot()));
    saver.change(0, doc("grid"));
    const left = saver.flush();
    await settle();
    await calls[0]!.ok();
    await left;
    stop();
    saver.change(0, doc("plain"));
    assert.equal(seen[0], "saving");
    assert.equal(seen.at(-1), "saved");
  });
});
