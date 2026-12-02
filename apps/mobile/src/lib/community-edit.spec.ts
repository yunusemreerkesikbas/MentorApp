import assert from "node:assert/strict";
import test from "node:test";
import { communityContentActions, communityEditPatch } from "./community-edit.ts";

test("uses the server's edit permission and offers pin only for moderated threads", () => {
  assert.deepEqual(communityContentActions(undefined, "thread"), { canEdit: false, canPin: false });
  assert.deepEqual(communityContentActions({ canEdit: true, canModerate: false }, "post"), { canEdit: true, canPin: false });
  assert.deepEqual(communityContentActions({ canEdit: false, canModerate: true }, "thread"), { canEdit: false, canPin: true });
  assert.deepEqual(communityContentActions({ canEdit: false, canModerate: true }, "post"), { canEdit: false, canPin: false });
});

test("thread edits patch only changed fields and can clear an optional title", () => {
  const original = { kind: "thread" as const, title: "Draft title", body: "Existing body" };
  assert.deepEqual(communityEditPatch(original, { title: " Updated title ", body: " Existing body " }), { title: "Updated title" });
  assert.deepEqual(communityEditPatch(original, { title: "", body: "New body" }), { body: "New body", title: null });
  assert.equal(communityEditPatch(original, { title: "Draft title", body: "Existing body" }), null);
  assert.equal(communityEditPatch(original, { title: "Tiny", body: "Existing body" }), null);
});

test("comment and answer edits send only a validated body", () => {
  const original = { kind: "post" as const, body: "Original reply" };
  assert.deepEqual(communityEditPatch(original, { body: " Changed reply ", title: "Ignored" }), { body: "Changed reply" });
  assert.equal(communityEditPatch(original, { body: " Original reply ", title: "" }), null);
  assert.equal(communityEditPatch(original, { body: "  ", title: "" }), null);
});
