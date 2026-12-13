"use client";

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
import { useLocale } from "next-intl";
import type { AuthSession, AuthUser } from "@mentor/types";
import {
  authControllerLogin,
  authControllerLogout,
  authControllerRefresh,
  authControllerSignup,
  configureApiClient,
} from "@mentor/api-client";
import type { LoginInput, SignupInput } from "@mentor/validation";
import { apiBaseUrl } from "./api-base";
import { getAuthSessionCoordinator, SessionSupersededError } from "./auth-session-coordinator";

type Status = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: Status;
  user: AuthUser | null;
  login: (input: LoginInput) => Promise<AuthUser>;
  signup: (input: SignupInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Sync in-memory user after profile PATCH (greeting, examType, etc.). */
  setUserFromServer: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Access token lives ONLY in memory (XSS can't read httpOnly refresh cookie; we never
 * persist tokens to storage). On mount we attempt a silent refresh — the cookie decides.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionVersionRef = useRef(0);
  // Breaks the applySession ↔ silentRefresh cycle (timer calls through the ref).
  const silentRefreshRef = useRef<() => void>(() => {});
  const locale = useLocale();

  const clearSession = useCallback(() => {
    sessionVersionRef.current += 1;
    accessTokenRef.current = null;
    setUser(null);
    setStatus("anonymous");
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
  }, []);

  const setUserFromServer = useCallback((next: AuthUser) => {
    sessionVersionRef.current += 1;
    setUser(next);
    setStatus("authenticated");
  }, []);

  const applySession = useCallback((session: AuthSession) => {
    sessionVersionRef.current += 1;
    accessTokenRef.current = session.accessToken;
    setUser(session.user);
    setStatus("authenticated");
    // Schedule a silent refresh slightly before expiry.
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(
      () => silentRefreshRef.current(),
      Math.max((session.expiresIn - 60) * 1000, 30_000),
    );
  }, []);

  const silentRefresh = useCallback(async () => {
    const startedAtVersion = sessionVersionRef.current;
    try {
      const session = await getAuthSessionCoordinator().refresh(
        () => authControllerRefresh() as unknown as Promise<AuthSession>,
      );
      if (sessionVersionRef.current === startedAtVersion) applySession(session);
    } catch (error) {
      // This tab signs out on any failure. After a lost answer the cookie usually still works
      // (the API accepts it until its successor is used), so a reload restores the session.
      if (!(error instanceof SessionSupersededError) && sessionVersionRef.current === startedAtVersion) clearSession();
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    silentRefreshRef.current = () => void silentRefresh();
  }, [silentRefresh]);

  // Configure before the mount-effect silent refresh below; operation calls read the latest ref lazily.
  useEffect(() => {
    configureApiClient({
      baseUrl: apiBaseUrl(),
      getAccessToken: () => accessTokenRef.current,
      getLocale: () => locale,
    });
  }, [locale]);

  // Cross-tab messages carry invalidation only, never access credentials.
  useEffect(() => {
    const unsubscribe = getAuthSessionCoordinator().subscribe((event) => {
      clearSession();
      if (event === "session-changed") {
        // A changed cookie is unresolved, not anonymous: defer public/ad eligibility until refresh.
        setStatus("loading");
        silentRefreshRef.current();
      }
    });
    silentRefreshRef.current();
    return () => {
      unsubscribe();
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login: async (input) => {
        const coordinator = getAuthSessionCoordinator();
        const session = await coordinator.mutate(async () => {
          const next = await authControllerLogin(input) as unknown as AuthSession;
          coordinator.announce("session-changed");
          return next;
        });
        applySession(session);
        return session.user;
      },
      signup: async (input) => {
        const coordinator = getAuthSessionCoordinator();
        const session = await coordinator.mutate(async () => {
          const next = await authControllerSignup(input) as unknown as AuthSession;
          coordinator.announce("session-changed");
          return next;
        });
        applySession(session);
        return session.user;
      },
      logout: async () => {
        const coordinator = getAuthSessionCoordinator();
        coordinator.announce("logout");
        try {
          // Propagate a failed server logout: the refresh cookie may still be live, so
          // the caller must surface it (retry) rather than report a clean sign-out.
          await coordinator.mutate(() => authControllerLogout());
        } finally {
          // Repeat after the server responds so tabs opened during logout also clear.
          coordinator.announce("logout");
        }
      },
      setUserFromServer,
    }),
    [status, user, applySession, setUserFromServer],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
