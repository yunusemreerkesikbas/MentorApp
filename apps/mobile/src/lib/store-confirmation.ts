import type { SubscriptionView } from "@mentor/types";

/**
 * Waiting for the store's word after its subscription sheet (on iOS the sheet returns as soon as it
 * opens; the store tells RevenueCat seconds later). It lives outside the Premium page on purpose:
 * a student who closes the page mid-wait still gets the change, and PremiumMomentsHost turns it
 * into the right moment.
 */
export type StoreAwaitEvent = "started" | "moved" | "gave-up";
type Listener = (event: StoreAwaitEvent) => void;

const listeners = new Set<Listener>();
let current: { stop: () => void } | null = null;

const emit = (event: StoreAwaitEvent) => listeners.forEach((listener) => listener(event));

export const isAwaitingStore = (): boolean => current !== null;

export function subscribeStoreAwait(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Renewal switched, or Premium came or went: what the student did in the store's sheet. */
export function storeMoved(before: SubscriptionView | null | undefined, next: SubscriptionView): boolean {
  return (
    next.subscription?.cancelAtPeriodEnd !== before?.subscription?.cancelAtPeriodEnd ||
    next.entitlement.isPremium !== before?.entitlement.isPremium
  );
}

export function awaitStoreConfirmation(options: {
  before: SubscriptionView | null | undefined;
  sync: () => Promise<SubscriptionView>;
  apply: (next: SubscriptionView) => void;
  isCurrent?: () => boolean;
  canRead?: () => boolean;
  pollMs: number;
  limitMs: number;
}): void {
  current?.stop();
  const expiresAt = Date.now() + options.limitMs;
  let inFlight = false;
  let done = false;
  const finish = (event: StoreAwaitEvent) => {
    if (done) return;
    done = true;
    clearInterval(timer);
    clearTimeout(deadline);
    current = null;
    emit(event);
  };
  const read = async () => {
    if (done) return;
    if (Date.now() >= expiresAt || options.isCurrent?.() === false) return finish("gave-up");
    if (inFlight || options.canRead?.() === false) return;
    inFlight = true;
    try {
      const next = await options.sync();
      if (done) return;
      if (Date.now() >= expiresAt || options.isCurrent?.() === false) return finish("gave-up");
      options.apply(next);
      if (storeMoved(options.before, next)) finish("moved");
    } catch {
      // The next tick asks again.
    } finally {
      inFlight = false;
    }
  };
  const timer = setInterval(() => void read(), options.pollMs);
  const deadline = setTimeout(() => finish("gave-up"), options.limitMs);
  current = { stop: () => finish("gave-up") };
  emit("started");
  void read();
}
