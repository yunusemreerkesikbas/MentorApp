/**
 * Repeats `run` while the tab is visible. A hidden tab asks nothing, because every request keeps the
 * database awake; on return it catches up at once if a tick was skipped. Returns the cleanup.
 */
export function pollWhileVisible(run: () => void, intervalMs: number): () => void {
  let skipped = false;
  const tick = () => {
    skipped = document.hidden;
    if (!skipped) run();
  };
  const catchUp = () => {
    if (skipped) tick();
  };
  const timer = setInterval(tick, intervalMs);
  document.addEventListener("visibilitychange", catchUp);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", catchUp);
  };
}
