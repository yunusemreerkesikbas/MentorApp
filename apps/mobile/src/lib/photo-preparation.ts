export type DevicePhoto = { uri: string; mimeType: string; width: number; height: number };
export type PhotoLimits = { maxBytes: number; maxEdge: number; allowWebp?: boolean };

/** Keep readable originals. The upload ticket must describe the actual bytes after conversion. */
export async function preparePhoto(
  photo: DevicePhoto,
  limits: PhotoLimits,
  sizeOf: (photo: DevicePhoto) => number,
  encodeJpeg: (uri: string, maxEdge: number) => Promise<DevicePhoto>,
): Promise<DevicePhoto> {
  const bytes = sizeOf(photo);
  if (!bytes) throw new Error("empty_photo");
  const supported = photo.mimeType === "image/jpeg" || photo.mimeType === "image/png" ||
    (limits.allowWebp && photo.mimeType === "image/webp");
  if (supported && bytes <= limits.maxBytes && Math.max(photo.width, photo.height) <= limits.maxEdge) {
    return photo;
  }
  const converted = await encodeJpeg(photo.uri, limits.maxEdge);
  const encodedBytes = sizeOf(converted);
  if (!encodedBytes) throw new Error("empty_photo");
  if (encodedBytes > limits.maxBytes) throw new Error("photo_too_large");
  return converted;
}
