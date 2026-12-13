import assert from "node:assert/strict";
import test from "node:test";
import { withDeadline } from "./with-deadline.ts";

test("an answer in time comes through and the request is left alone", async () => {
  let signal: AbortSignal | undefined;
  assert.equal(await withDeadline(async s => { signal = s; return "ok"; }, 20), "ok");
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(signal?.aborted, false);
});

test("a server that never answers is given up on and the request is cancelled", async () => {
  let signal: AbortSignal | undefined;
  await assert.rejects(withDeadline(s => { signal = s; return new Promise(() => {}); }, 10));
  assert.equal(signal?.aborted, true);
});

test("a refusal keeps its own error", async () => {
  const refusal = new Error("409");
  await assert.rejects(withDeadline(() => Promise.reject(refusal), 20), refusal);
});
