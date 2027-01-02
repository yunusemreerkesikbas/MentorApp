/**
 * Puts a failed choice back, but only where it still shows: a later tap on the same setting stays.
 */
export function revertFailedChoice<T extends object>(current: T, patch: Partial<T>, before: T): T {
  const next = { ...current };
  for (const key of Object.keys(patch) as (keyof T)[]) {
    if (current[key] === patch[key]) next[key] = before[key];
  }
  return next;
}
