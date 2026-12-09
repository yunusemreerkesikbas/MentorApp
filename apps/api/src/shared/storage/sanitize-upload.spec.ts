import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { sanitizeUpload } from "./sanitize-upload";

describe("image upload privacy", () => {
  it("removes embedded metadata from a JPEG before storage", async () => {
    const input = await sharp({ create: { width: 8, height: 4, channels: 3, background: "white" } })
      .jpeg().withExif({ IFD0: { Artist: "Synthetic private author" } }).toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const output = await sanitizeUpload(input, "image/jpeg", 4096);
    const image = await sharp(output).metadata();
    expect(image).toMatchObject({ format: "jpeg", width: 8, height: 4 });
    expect(image.exif).toBeUndefined();
    await expect(sanitizeUpload(input, "image/jpeg", 1)).rejects.toThrow();
  });
});
