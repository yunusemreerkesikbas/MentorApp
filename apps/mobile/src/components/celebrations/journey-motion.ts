export function adjacentTier(tier: number, direction: -1 | 1, last: number) {
  return Math.max(1, Math.min(last, tier + direction));
}

// Same damped sweep and travel beats as the web spotlight, with a shorter mobile entrance.
export const DROP_MS = 480;
export const SWEEP_MS = 1350;
export const REACH_MS = 250;
export const SETTLE_MS = 450;
export const SWEEP = [0.07, 0.92, 0.22, 0.75, 0.38, 0.56, 0.5];
