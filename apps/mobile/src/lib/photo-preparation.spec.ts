import assert from "node:assert/strict";
import { test } from "node:test";
import { preparePhoto } from "./photo-preparation.ts";

const small = { uri: "file:///tmp/photo.png", width: 900, height: 600, mimeType: "image/png" };
const limits = { maxBytes: 100, maxEdge: 2048 };
const converted = { ...small, uri: "file:///tmp/converted.jpg", mimeType: "image/jpeg" };

test("preserves small compatible images without encoding", async () => {
  assert.equal(await preparePhoto(small, limits, () => 100, async () => assert.fail()), small);
});

test("keeps WebP in notebooks but converts it for avatars", async () => {
  const webp = { ...small, mimeType: "image/webp" };
  assert.equal(await preparePhoto(webp, { ...limits, allowWebp: true }, () => 50, async () => assert.fail()), webp);
  assert.equal(await preparePhoto(webp, limits, () => 50, async () => converted), converted);
});

test("converts HEIC, oversized files and high-resolution camera images before requesting a ticket", async () => {
  for (const photo of [
    { ...small, mimeType: "image/heic" },
    { ...small, width: 8000, height: 6000 },
    { ...small, uri: "file:///tmp/large.png" },
  ]) {
    const result = await preparePhoto(photo, limits, file => file.uri.endsWith("large.png") ? 101 : 50,
      async (uri, edge) => {
        assert.equal(uri, photo.uri);
        assert.equal(edge, limits.maxEdge);
        return converted;
      });
    assert.deepEqual(result, converted);
  }
});

test("never returns an empty or still oversized converted file", async () => {
  await assert.rejects(preparePhoto(small, limits, () => 0, async () => assert.fail()), /empty_photo/);
  await assert.rejects(preparePhoto(small, limits, file => file === converted ? 0 : 101, async () => converted), /empty_photo/);
  await assert.rejects(preparePhoto(small, limits, () => 101, async () => converted), /photo_too_large/);
});
