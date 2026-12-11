import assert from "node:assert/strict";
import { test } from "node:test";
import { profileFields, profilePatch } from "./profile-view.ts";

const user = {
  displayName: "Deniz Yılmaz",
  username: "deniz",
  email: "deniz@example.test",
  bio: null,
  website: "https://example.test",
  avatarUrl: "/v1/storage/media/public/avatars/user/avatar.jpg",
};

test("reopened profile has no changes and only changed fields are sent", () => {
  const fields = profileFields(user);
  assert.deepEqual(profilePatch(user, fields, false), {});
  assert.deepEqual(profilePatch(user, { ...fields, displayName: "  Deniz Kaya  " }, false), {
    displayName: "Deniz Kaya",
  });
});

test("email comparison is case-insensitive while a real change is submitted", () => {
  const fields = profileFields(user);
  assert.deepEqual(profilePatch(user, { ...fields, email: " DENIZ@example.test " }, false), {});
  assert.deepEqual(profilePatch(user, { ...fields, email: " NEW@example.test " }, false), {
    email: "new@example.test",
  });
});

test("clearing a public field or removing an avatar is an explicit patch", () => {
  const fields = profileFields({ ...user, bio: "Hello." });
  assert.deepEqual(profilePatch({ ...user, bio: "Hello." }, { ...fields, bio: " ", website: "" }, true), {
    bio: "", website: "", avatarStorageKey: null,
  });
});
