import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { consumeAuthNotice, peekAuthNotice, setAuthNotice } from "./auth-notice.ts";

describe("auth notice store", () => {
  it("stores, peeks, and consumes a single-use reauth notice", () => {
    consumeAuthNotice();
    assert.equal(peekAuthNotice(), null);

    setAuthNotice({ reason: "reauth", message: "Güvenlik için yeniden giriş yap." });
    assert.deepEqual(peekAuthNotice(), {
      reason: "reauth",
      message: "Güvenlik için yeniden giriş yap.",
    });

    const consumed = consumeAuthNotice();
    assert.deepEqual(consumed, {
      reason: "reauth",
      message: "Güvenlik için yeniden giriş yap.",
    });
    assert.equal(peekAuthNotice(), null);
    assert.equal(consumeAuthNotice(), null);
  });
});
