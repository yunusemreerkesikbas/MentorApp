import assert from "node:assert/strict";
import { it } from "node:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { patchSavedChoices, savedChoices } from "./saved-choices.ts";

type Settings = { tone: string; memory: string };
const KEY = ["coach", "profile"];
const START: Settings = { tone: "BALANCED", memory: "GRANTED" };

/** A server whose answers the test gives by hand, in the order the saves arrive. */
function setup() {
  const client = new QueryClient();
  client.setQueryData(KEY, START);
  const open: { patch: Partial<Settings>; ok: (stored?: Partial<Settings>) => void; fail: () => void }[] = [];
  const failures: unknown[] = [];
  /** One settings window. A reopened window is a new one. */
  const openWindow = () => new MutationObserver(client, savedChoices<Settings, Partial<Settings>>(client, {
    queryKey: KEY,
    save: (patch) => new Promise((resolve, reject) => {
      open.push({ patch, ok: (stored = patch) => resolve(stored), fail: () => reject(new Error("offline")) });
    }),
    apply: (data, patch) => ({ ...data, ...patch }),
    onFail: () => failures.push(1),
  }));
  const pick = (window: ReturnType<typeof openWindow>, patch: Partial<Settings>) => {
    void window.mutate(patch).catch(() => undefined);
    return tick();
  };
  return { client, open, failures, openWindow, pick, shown: () => client.getQueryData<Settings>(KEY) };
}
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

it("shows a choice at once and takes a failed one back", async () => {
  const { open, failures, openWindow, pick, shown } = setup();
  await pick(openWindow(), { tone: "GENTLE" });
  assert.equal(shown()?.tone, "GENTLE");
  open[0]!.fail();
  await tick();
  assert.deepEqual(shown(), START);
  assert.equal(failures.length, 1);
});

it("keeps the last choice when an earlier, equal one fails", async () => {
  const { open, openWindow, pick, shown } = setup();
  const window = openWindow();
  for (const tone of ["GENTLE", "DIRECT", "GENTLE"]) await pick(window, { tone });
  open[0]!.fail();
  await tick();
  assert.equal(shown()?.tone, "GENTLE");
});

it("takes a failed choice back in a window opened again during a save", async () => {
  const { open, openWindow, pick, shown } = setup();
  await pick(openWindow(), { tone: "GENTLE" });
  await pick(openWindow(), { memory: "DECLINED" });
  assert.deepEqual(shown(), { tone: "GENTLE", memory: "DECLINED" });
  open[0]!.ok();
  await tick();
  open[1]!.fail();
  await tick();
  assert.deepEqual(shown(), { tone: "GENTLE", memory: "GRANTED" });
});

it("shows the value the server stored", async () => {
  const { open, openWindow, pick, shown } = setup();
  await pick(openWindow(), { tone: "gentle" });
  open[0]!.ok({ tone: "GENTLE" });
  await tick();
  assert.equal(shown()?.tone, "GENTLE");
});

it("does not bring back what was deleted during a save", async () => {
  const { client, open, openWindow, pick, shown } = setup();
  await pick(openWindow(), { tone: "GENTLE" });
  patchSavedChoices<Settings>(client, KEY, (data) => ({ ...data, memory: "" }));
  assert.equal(shown()?.memory, "");
  open[0]!.fail();
  await tick();
  assert.deepEqual(shown(), { tone: "BALANCED", memory: "" });
});
