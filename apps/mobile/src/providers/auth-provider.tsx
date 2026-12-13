import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthSession, AuthUser } from "@mentor/types";
import type { LoginInput, SignupInput } from "@mentor/validation";
import {
  ApiClientError,
  authControllerLogin,
  authControllerLogout,
  authControllerRefresh,
  authControllerSignup,
  configureApiClient,
} from "@mentor/api-client";
import { createAuthSessionScope, createTokenRotation } from "../lib/auth-session-scope.js";
import { setCrashReportingUser } from "../lib/crash-reporting.js";
import { mobileMediaImageSource, type MobileMediaImageSource } from "../lib/media-image-source.js";
import { getApiBaseUrl } from "../lib/env.js";
import { unregisterCachedPushToken } from "../lib/push-notifications.js";
import { clearActiveSession, setActiveSessionOwner } from "../lib/session-store.js";
import {
  createSecureTokenStore,
  getCachedRefreshToken,
} from "../lib/secure-token.js";
import { markWelcomeSeen } from "../lib/welcome-seen.js";
import { useLocale } from "./i18n-provider.js";
import { clearSessionCache } from "../lib/session-cache.js";

/** `unreachable`: a stored session exists but the API could not be reached to restore it. */
export type AuthStatus = "loading" | "authenticated" | "anonymous" | "unreachable";

const RESTORE_TIMEOUT_MS = 12_000;
const RETRY_AFTER_NETWORK_ERROR_MS = 30_000;

/** fetch has no timeout of its own; without one a silent server keeps the cold-start skeleton up forever. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Only the server rejecting the token ends a session; throttling and dropped connections do not. */
function isSessionRejected(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 429
  );
}

export interface AuthContextValue {
  getSessionVersion: () => number;
  status: AuthStatus;
  user: AuthUser | null;
  mediaImageSource: (url: string | null | undefined) => MobileMediaImageSource | undefined;
  /** Re-run session restore after `unreachable`. */
  retryRestore: () => void;
  refreshSession: () => Promise<AuthUser | null>;
  acceptSession: (session: AuthSession) => Promise<AuthUser>;
  login: (input: LoginInput) => Promise<AuthUser>;
  signup: (input: SignupInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUserFromServer: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const secureTokenStore = createSecureTokenStore(SecureStore);
const rotateSession = createTokenRotation(secureTokenStore, () =>
  withTimeout(authControllerRefresh() as unknown as Promise<AuthSession>, RESTORE_TIMEOUT_MS),
);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionScope] = useState(createAuthSessionScope);
  const accessTokenRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const installingVersionRef = useRef<number | null>(null);
  const logoutInFlightRef = useRef<Promise<void> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silentRefreshRef = useRef<() => Promise<AuthSession | null>>(async () => null);
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const localeRef = useRef(locale);
  localeRef.current = locale;

  // Configure @mentor/api-client synchronously before children or effects issue requests.
  useMemo(() => {
    configureApiClient({
      baseUrl: getApiBaseUrl(),
      clientPlatform: "mobile",
      ...(process.env.EXPO_PUBLIC_APP_CHECK_ENABLED === "true" ? {
        getAppCheckToken: async () => (await import("../lib/firebase-app-check.js")).freshAppCheckToken(),
      } : {}),
      getAccessToken: () => accessTokenRef.current,
      getSessionVersion: sessionScope.getVersion,
      getRefreshToken: () => getCachedRefreshToken(),
      getLocale: () => localeRef.current,
      // The refresh timer does not run in the background; this catches the requests on return.
      refreshAccessToken: async () => (await silentRefreshRef.current()) !== null,
    });
  }, [sessionScope]);

  const clearSession = useCallback(async () => {
    sessionScope.invalidate();
    accessTokenRef.current = null;
    activeUserIdRef.current = null;
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const tokenCleared = secureTokenStore.clearRefreshToken();
    // Everything cached belongs to the account that just left; the next one must not see it.
    clearSessionCache(queryClient);
    // A running session kept for "come back to it" is this account's too; gone before anyone else signs in.
    setActiveSessionOwner(null);
    setUser(null);
    setStatus("anonymous");
    await Promise.all([tokenCleared, clearActiveSession()]);
  }, [queryClient, sessionScope]);

  const applySession = useCallback((session: AuthSession, version: number) => {
    if (sessionScope.getVersion() !== version) return false;
    accessTokenRef.current = session.accessToken;
    activeUserIdRef.current = session.user.id;
    setActiveSessionOwner(session.user.id);
    // Someone who has signed in has met the app: after a sign-out the welcome opens on its last slide.
    markWelcomeSeen();
    setUser(session.user);
    setStatus("authenticated");
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(
      () => void silentRefreshRef.current(),
      Math.max((session.expiresIn - 60) * 1000, 30_000),
    );
    return true;
  }, [sessionScope]);

  const silentRefresh = useCallback(async (): Promise<AuthSession | null> => {
    if (logoutInFlightRef.current || installingVersionRef.current === sessionScope.getVersion()) return null;
    return sessionScope.refresh(async (version) => {
      try {
        const session = await rotateSession();
        if (sessionScope.getVersion() !== version) return null;
        if (!session) {
          await clearSession();
          return null;
        }
        return applySession(session, version) ? session : null;
      } catch (error) {
        if (sessionScope.getVersion() !== version) return null;
        if (isSessionRejected(error)) {
          await clearSession();
          return null;
        }
        // Network trouble: keep the stored token. Signed-in users stay where they are and we
        // try again shortly; a cold start shows a retry screen instead of logging them out.
        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        if (accessTokenRef.current) {
          refreshTimerRef.current = setTimeout(
            () => void silentRefreshRef.current(),
            RETRY_AFTER_NETWORK_ERROR_MS,
          );
        } else {
          setStatus("unreachable");
        }
        return null;
      }
    });
  }, [applySession, clearSession, sessionScope]);

  useEffect(() => {
    silentRefreshRef.current = silentRefresh;
  }, [silentRefresh]);

  // A crash report carries the account id only, so a support request can be matched to it.
  const userId = user?.id ?? null;
  useEffect(() => {
    setCrashReportingUser(userId ? { id: userId } : null);
  }, [userId]);

  useEffect(() => {
    void silentRefresh();
    return () => {
      // An answer still on its way belongs to the provider that replaces this one.
      sessionScope.invalidate();
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [sessionScope, silentRefresh]);

  const setUserFromServer = useCallback((next: AuthUser) => {
    if (next.id !== activeUserIdRef.current || logoutInFlightRef.current) return;
    // Settings re-seeds the user from this query; a stale copy (or a fetch still in flight) would undo the save.
    void queryClient.cancelQueries({ queryKey: ["users", "me"] });
    queryClient.setQueryData(["users", "me"], next);
    setUser(next);
    setStatus("authenticated");
  }, [queryClient]);

  const acceptSession = useCallback(async (session: AuthSession) => {
    if (logoutInFlightRef.current) await logoutInFlightRef.current.catch(() => {});
    const version = sessionScope.invalidate();
    installingVersionRef.current = version;
    accessTokenRef.current = null;
    activeUserIdRef.current = null;
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    clearSessionCache(queryClient);
    try {
      if (session.refreshToken) await secureTokenStore.setRefreshToken(session.refreshToken);
      if (!applySession(session, version)) throw new Error("Session superseded");
      return session.user;
    } finally {
      if (installingVersionRef.current === version) installingVersionRef.current = null;
    }
  }, [applySession, queryClient, sessionScope]);

  const logout = useCallback(() => {
    if (logoutInFlightRef.current) return logoutInFlightRef.current;
    sessionScope.invalidate();
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const task = (async () => {
      try {
        await unregisterCachedPushToken().catch(() => {});
        await authControllerLogout();
      } finally {
        try {
          await clearSession();
        } finally {
          logoutInFlightRef.current = null;
        }
      }
    })();
    logoutInFlightRef.current = task;
    return task;
  }, [clearSession, sessionScope]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      getSessionVersion: sessionScope.getVersion,
      mediaImageSource: (url) => mobileMediaImageSource(url, getApiBaseUrl(), accessTokenRef.current),
      retryRestore: () => {
        setStatus("loading");
        void silentRefreshRef.current();
      },
      refreshSession: async () => {
        const session = await silentRefreshRef.current();
        return session?.user ?? null;
      },
      acceptSession,
      login: async (input) => {
        const session = (await authControllerLogin(input)) as unknown as AuthSession;
        return acceptSession(session);
      },
      signup: async (input) => {
        const session = (await authControllerSignup(input)) as unknown as AuthSession;
        return acceptSession(session);
      },
      logout,
      setUserFromServer,
    }),
    [status, user, acceptSession, logout, setUserFromServer, sessionScope],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
