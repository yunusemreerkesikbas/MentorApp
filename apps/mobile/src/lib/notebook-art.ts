import blurDay from "../../assets/notebooks/blur-day.webp";
import blurNight from "../../assets/notebooks/blur-night.webp";
import coverCloth from "../../assets/notebooks/cover-cloth.webp";
import coverKraft from "../../assets/notebooks/cover-kraft.webp";
import coverLeather from "../../assets/notebooks/cover-leather.webp";
import coverMatte from "../../assets/notebooks/cover-matte.webp";
import roomDay from "../../assets/notebooks/room-day.webp";
import roomNight from "../../assets/notebooks/room-night.webp";
import sun from "../../assets/notebooks/sun.webp";
import woodDay from "../../assets/notebooks/wood-day.webp";
import woodNight from "../../assets/notebooks/wood-night.webp";

/** The web notebook's textures, baked by `scripts/bake-notebook-textures.mjs`. Never edited by hand. */
export const notebookArt = {
  wood: { day: woodDay, night: woodNight },
  /** The whole room, out of focus: behind a closed notebook. */
  room: { day: roomDay, night: roomNight },
  /** The desk alone, out of focus: behind an open one. */
  blur: { day: blurDay, night: blurNight },
  /** Transparent, laid over the cover's own colour. */
  cover: { cloth: coverCloth, kraft: coverKraft, leather: coverLeather, matte: coverMatte },
  /** The window's light on the wood, by day. */
  sun,
} as const;
