import { Image } from "expo-image";
import type { MobileMediaImageSource } from "../../lib/media-image-source.js";

/** A card waits this long to learn its photo's shape, then takes a written card's. */
const PATIENCE_MS = 4_000;

/** Width over height of a stored photo, or null when there is none to measure. */
export function photoAspect(source: MobileMediaImageSource | undefined): Promise<number | null> {
  if (!source) return Promise.resolve(null);
  const measured = Image.loadAsync(source, { maxWidth: 400 }).then(image => {
    const aspect = image.width > 0 && image.height > 0 ? image.width / image.height : null;
    image.release();
    return aspect;
  }, () => null);
  return Promise.race([measured, new Promise<null>(resolve => setTimeout(resolve, PATIENCE_MS, null))]);
}
