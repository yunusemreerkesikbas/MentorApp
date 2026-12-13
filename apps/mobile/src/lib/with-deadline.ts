/** Long enough for a weak connection, short enough that nobody gives up on the app first. */
const DEADLINE_MS = 20_000;

/**
 * fetch has no timeout of its own on a phone, so one silent connection keeps its screen waiting for good.
 * The server can still have taken a request that was given up on, so it must bear being sent again.
 */
export function withDeadline<T>(send: (signal: AbortSignal) => Promise<T>, ms = DEADLINE_MS): Promise<T> {
  const controller = new AbortController();
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error("no answer in time"));
    }, ms);
    send(controller.signal).then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
