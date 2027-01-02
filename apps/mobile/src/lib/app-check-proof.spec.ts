import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { proofOrNull } from "./app-check-proof.ts";

describe("proofOrNull", () => {
  it("returns the phone's proof", async () => {
    const errors: unknown[] = [];
    assert.equal(await proofOrNull(async () => "proof", (error) => errors.push(error)), "proof");
    assert.deepEqual(errors, []);
  });

  it("gives up and reports why when the phone cannot make a proof", async () => {
    const failure = new Error("no Google Play services");
    const errors: unknown[] = [];
    assert.equal(await proofOrNull(() => Promise.reject(failure), (error) => errors.push(error)), null);
    assert.deepEqual(errors, [failure]);
  });

  it("gives up and reports it when the proof never comes", async () => {
    const errors: unknown[] = [];
    assert.equal(await proofOrNull(() => new Promise<string>(() => {}), (error) => errors.push(error), 5), null);
    assert.match(String(errors[0]), /timed out/);
  });
});
