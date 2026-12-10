import sharp from "sharp";
import { ValidationFailedError } from "../../common/errors/domain-error";

/** Bake orientation into pixels and discard embedded EXIF, XMP and other metadata. */
export async function sanitizeUpload(bytes: Buffer, contentType: string, maxBytes: number): Promise<Buffer> {
  if (!contentType.startsWith("image/")) return bytes;
  let stored: Buffer;
  try {
    stored = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().toBuffer();
  } catch {
    throw new ValidationFailedError({ reason: "invalid_upload_content" });
  }
  if (stored.length > maxBytes) throw new ValidationFailedError({ reason: "image_too_large" });
  return stored;
}
