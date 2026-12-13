import type { AuthSession } from "@mentor/types";
import type { SecureTokenStorePort } from "./secure-token.js";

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

/**
 * Trades the stored refresh token for a new one, once per token for the whole app. Android rebuilds
 * the activity on a display or font size change and mounts a second AuthProvider in the same JS
 * runtime while the first one's request is still out; the API ends the session when a used token
 * comes back. So this must live outside the component, and it stores the new token itself: the
 * provider that asked may be gone by the time the answer arrives. Resolves to null without a token.
 */
export function createTokenRotation(store: SecureTokenStorePort, request: () => Promise<AuthSession>) {
  let inFlight: { token: string; session: Promise<AuthSession> } | null = null;

  async function exchange(token: string): Promise<AuthSession> {
    try {
      const session = await request();
      // A sign-out or another sign-in since then owns the store now.
      if (session.refreshToken && (await store.getRefreshToken()) === token) {
        await store.setRefreshToken(session.refreshToken);
      }
      return session;
    } finally {
      if (inFlight?.token === token) inFlight = null;
    }
  }

  return async function rotate(): Promise<AuthSession | null> {
    const token = await store.getRefreshToken();
    if (!token) return null;
    if (inFlight?.token !== token) inFlight = { token, session: exchange(token) };
    return inFlight.session;
  };
}
