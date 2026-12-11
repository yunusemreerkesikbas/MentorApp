import type { AuthSession } from "@mentor/types";

/** A refresh belongs to the session that started it, even while a new session is being installed. */
export function createAuthSessionScope() {
  let version = 0;
  let inFlight: Promise<AuthSession | null> | null = null;

  return {
    getVersion: () => version,
    invalidate() {
      inFlight = null;
      return ++version;
    },
    refresh(run: (startedAt: number) => Promise<AuthSession | null>): Promise<AuthSession | null> {
      if (inFlight) return inFlight;
      const startedAt = version;
      const task = run(startedAt)
        .then((result) => startedAt === version ? result : null)
        .catch((error: unknown) => {
          if (startedAt === version) throw error;
          return null;
        })
        .finally(() => {
          if (inFlight === task) inFlight = null;
        });
      inFlight = task;
      return task;
    },
  };
}
