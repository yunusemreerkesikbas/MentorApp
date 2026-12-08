import assert from "node:assert/strict";
import { it } from "node:test";
import { copyCoachReply } from "./copy-coach-reply.ts";

it("copies the exact displayed Puhu reply, including punctuation and line breaks", async () => {
  const text = "Bugün küçük başlayalım.\nİlk hedefin 25 dakika.";
  let clipboard = "";

  assert.equal(await copyCoachReply(text, async (value) => {
    clipboard = value;
    return true;
  }), true);
  assert.equal(clipboard, text);
});

it("keeps the previous clipboard for a blank or streaming-empty reply", async () => {
  assert.equal(await copyCoachReply(" \n", async () => {
    assert.fail("A blank reply must not write to the clipboard");
  }), false);
});

it("reports failure when the native clipboard rejects the write", async () => {
  assert.equal(await copyCoachReply("Puhu", async () => false), false);
  assert.equal(await copyCoachReply("Puhu", async () => {
    throw new Error("clipboard unavailable");
  }), false);
});
