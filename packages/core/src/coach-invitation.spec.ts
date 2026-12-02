import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  coachInvitationAppLink,
  coachInvitationCodeFromWebPath,
  coachInvitationWebLink,
  parseCoachInvitationCode,
} from "./coach-invitation.ts";

const code = "MENTOR-KOC-012345ABCDEF";

describe("coach invitation links", () => {
  it("keeps the canonical web fallback in either locale", () => {
    assert.equal(coachInvitationWebLink(code, "tr"), `https://puhukoc.com/kocluk-daveti?code=${code}`);
    assert.equal(coachInvitationWebLink(code, "en"), `https://puhukoc.com/en/coach-invitation?code=${code}`);
  });

  it("puts only a normalized coach code into the native route", () => {
    assert.equal(coachInvitationAppLink(code.toLowerCase()), `puhukoc://coach-invitation?code=${code}`);
    for (const value of [undefined, [code], `${code}&next=/settings`, "https://example.com", "PUHU-TEST2345"]) {
      assert.equal(parseCoachInvitationCode(value), null);
      assert.equal(coachInvitationAppLink(value), null);
    }
  });

  it("reads the code from the internal web auth destination alone", () => {
    assert.equal(coachInvitationCodeFromWebPath(`/coach-invitation?code=${code}`), code);
    assert.equal(coachInvitationCodeFromWebPath(`/coach-invitation?code=${code}&code=${code}`), null);
    assert.equal(coachInvitationCodeFromWebPath(`/dashboard?code=${code}`), null);
    assert.equal(coachInvitationCodeFromWebPath(`//example.com/coach-invitation?code=${code}`), null);
  });
});
