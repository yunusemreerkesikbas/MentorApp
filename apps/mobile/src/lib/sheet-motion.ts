/**
 * Pure motion constants and worklet-safe math for draggable sheets, lightboxes, and micro-motion.
 * Kept free of React Native / Reanimated imports so Node's `--experimental-strip-types` runner
 * tests every rule directly, while `"worklet"` directives let Reanimated invoke them on UI thread.
 */

export const SHEET_DISMISS_RATIO = 0.35;
export const SHEET_MIN_DISMISS_OFFSET = 96;
export const SHEET_MAX_DISMISS_OFFSET = 180;
export const SHEET_FLICK_VELOCITY = 900;

export const LIGHTBOX_DISMISS_RATIO = 0.22;
export const LIGHTBOX_FLICK_VELOCITY = 750;

export const PRESS_SCALE = 0.97;
export const PRESS_DURATION_MS = 120;

export const DIALOG_ENTER_SCALE = 0.95;
export const DIALOG_ENTER_MS = 200;
export const DIALOG_EXIT_MS = 150;

export const TOAST_ENTER_MS = 250;
export const TOAST_EXIT_MS = 200;

/** How long a toast stays: short notes are brief, a longer text gets time to be read. */
export const toastMs = (message: string): number => Math.max(2600, message.length * 60);

export const PROGRESS_DURATION_MS = 280;

export const STAGGER_STEP_MS = 45;
export const STAGGER_MAX_DELAY_MS = 225;

const FALLBACK_DIMENSION = 300;

/**
 * Exponential-decay projection of where a release gesture would settle.
 */
export function projectVelocity(velocity: number, decelerationRate = 0.998): number {
  "worklet";
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Damped resistance when dragging past a hard boundary (e.g. pulling a bottom sheet upward).
 */
export function rubberbandOffset(
  overshoot: number,
  dimension: number,
  constant = 0.55,
): number {
  "worklet";
  const safeDim = dimension > 0 ? dimension : FALLBACK_DIMENSION;
  return (overshoot * safeDim * constant) / (safeDim + constant * Math.abs(overshoot));
}

/**
 * Decides whether a bottom sheet release should dismiss or snap back to rest.
 * Either a downward flick or projecting past the clamped distance threshold dismisses;
 * upward drags (`translateY <= 0` without downward velocity) never dismiss.
 */
export function shouldDismissSheet(
  translateY: number,
  velocityY: number,
  sheetHeight: number,
): boolean {
  "worklet";
  if (translateY <= 0 && velocityY <= 0) return false;
  if (velocityY >= SHEET_FLICK_VELOCITY && translateY > 12) return true;
  if (translateY <= 0) return false;
  const safeHeight = sheetHeight > 0 ? sheetHeight : FALLBACK_DIMENSION;
  const threshold = Math.min(
    SHEET_MAX_DISMISS_OFFSET,
    Math.max(SHEET_MIN_DISMISS_OFFSET, safeHeight * SHEET_DISMISS_RATIO),
  );
  const projected = translateY + projectVelocity(Math.max(0, velocityY));
  return projected > threshold;
}

/**
 * Decides whether a fullscreen media lightbox drag should dismiss.
 */
export function shouldDismissLightbox(
  translateY: number,
  velocityY: number,
  viewportHeight: number,
): boolean {
  "worklet";
  if (translateY <= 0 && velocityY <= 0) return false;
  if (velocityY >= LIGHTBOX_FLICK_VELOCITY && translateY > 12) return true;
  if (translateY <= 0) return false;
  const safeHeight = viewportHeight > 0 ? viewportHeight : FALLBACK_DIMENSION * 2;
  const projected = translateY + projectVelocity(Math.max(0, velocityY));
  return projected > safeHeight * LIGHTBOX_DISMISS_RATIO;
}

/**
 * Synchronized scrim opacity `[0, 1]` as a sheet or lightbox drags downward.
 */
export function sheetBackdropOpacity(translateY: number, sheetHeight: number): number {
  "worklet";
  if (translateY <= 0) return 1;
  const safeHeight = sheetHeight > 0 ? sheetHeight : FALLBACK_DIMENSION;
  return Math.max(0, Math.min(1, 1 - translateY / safeHeight));
}

/**
 * Subtle scale-down `[0.88, 1]` as a fullscreen lightbox is pulled down toward dismissal.
 */
export function lightboxScale(translateY: number, viewportHeight: number): number {
  "worklet";
  if (translateY <= 0) return 1;
  const safeHeight = viewportHeight > 0 ? viewportHeight : FALLBACK_DIMENSION * 2;
  const ratio = Math.min(1, translateY / safeHeight);
  return Math.max(0.88, 1 - ratio * 0.12);
}

/**
 * Clamps per-section entrance stagger so lower sections never wait too long.
 */
export function clampStaggerDelay(index: number): number {
  "worklet";
  if (index <= 0) return 0;
  return Math.min(STAGGER_MAX_DELAY_MS, index * STAGGER_STEP_MS);
}
