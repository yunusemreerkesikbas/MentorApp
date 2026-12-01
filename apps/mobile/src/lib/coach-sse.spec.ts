import assert from "node:assert/strict";
import { it } from "node:test";
import { CoachStreamError, createSseParser } from "./coach-sse.ts";

const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
const reply = { conversationId: "c1", reply: "Merhaba" };

it("reads two frames from one chunk as two deltas, in order", () => {
  const deltas: string[] = [];
  const parser = createSseParser((delta) => deltas.push(delta));
  parser.push(frame({ delta: "Mer" }) + frame({ delta: "haba" }));
  assert.deepEqual(deltas, ["Mer", "haba"]);
});

it("waits for a frame split across chunks and reads it once, unchanged", () => {
  const deltas: string[] = [];
  const parser = createSseParser((delta) => deltas.push(delta));
  const whole = frame({ delta: "Çalışma planın hazır" });
  parser.push(whole.slice(0, 7));
  parser.push(whole.slice(7, 20));
  assert.deepEqual(deltas, []);
  parser.push(whole.slice(20));
  assert.deepEqual(deltas, ["Çalışma planın hazır"]);
});

it("finishes with the done reply", () => {
  const parser = createSseParser(() => undefined);
  parser.push(frame({ delta: "Merhaba" }) + frame({ done: reply }));
  assert.deepEqual(parser.finish(), reply);
});

it("treats a stream with no done frame as a provider error", () => {
  const parser = createSseParser(() => undefined);
  parser.push(frame({ delta: "Yarım" }));
  assert.throws(() => parser.finish(), (error: unknown) =>
    error instanceof CoachStreamError && error.code === "AI_PROVIDER_ERROR");
});

it("throws the error frame's code", () => {
  const parser = createSseParser(() => undefined);
  assert.throws(() => parser.push(frame({ error: { code: "AI_QUOTA_EXCEEDED", message: "x" } })),
    (error: unknown) => error instanceof CoachStreamError && error.code === "AI_QUOTA_EXCEEDED");
});

it("joins a frame's data lines", () => {
  const deltas: string[] = [];
  const parser = createSseParser((delta) => deltas.push(delta));
  parser.push('data: {"delta":\ndata: "iki satır"}\n\n');
  assert.deepEqual(deltas, ["iki satır"]);
});
