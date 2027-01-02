import type { ApiError } from "@mentor/types";

export interface ApiClientConfig {
  baseUrl: string;
  /** Returns the in-memory access token (set by the auth provider); null when logged out. */
  getAccessToken?: () => string | null;
  /** Changes on sign-out or account replacement, but stays stable across token rotation. */
  getSessionVersion?: () => number;
  /** Returns the current locale (e.g. "tr", "en"); used for Accept-Language header. */
  getLocale?: () => string;
  /** A fresh App Check proof for the next protected POST; null when the phone has none, and the API decides. */
  getAppCheckToken?: () => Promise<string | null>;
  /** Identifies client surface (`"mobile"` enables SecureStore refresh token header flow). */
  clientPlatform?: "web" | "mobile";
  /** Returns the SecureStore refresh token on mobile for `/v1/auth/refresh` and `/v1/auth/logout`. */
  getRefreshToken?: () => string | null;
  /**
   * Renews an expired session before replaying its request. On mobile it also checks whether a
   * plain authenticated 401 means the session was revoked, without replaying that operation.
   */
  refreshAccessToken?: () => Promise<boolean>;
}

let config: ApiClientConfig = { baseUrl: "" };

/** Configure once at app startup (e.g. in the web or mobile auth provider). */
export function configureApiClient(next: ApiClientConfig): void {
  config = next;
}

/** Error thrown for non-2xx responses — carries the backend's localized ApiError. */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError,
  ) {
    // The backend message is already localized → display directly (engineering-principles §5).
    super(body.message);
    this.name = "ApiClientError";
  }
}

/** Locale-aware fallback for malformed/unexpected API responses. */
const FALLBACK_MESSAGES: Record<string, string> = {
  en: "Something went sideways. Let's try again in a moment.",
  tr: "Bir şey ters gitti. Biraz sonra bir daha deneyelim.",
};

function getFallbackMessage(): string {
  const locale = config.getLocale?.() ?? "tr";
  return FALLBACK_MESSAGES[locale] ?? FALLBACK_MESSAGES["tr"]!;
}

const REFRESH_TOKEN_PATHS = new Set(["/v1/auth/refresh", "/v1/auth/logout"]);

/**
 * Fetch wrapper used by every generated operation (orval mutator).
 * - `credentials: "include"` on web → the httpOnly refresh cookie flows to /v1/auth/*.
 * - `X-Client-Platform: mobile` + `X-Refresh-Token` on mobile → SecureStore rotation.
 * - Adds the Bearer access token when available.
 * - Sends Accept-Language so the backend returns localized messages.
 */
export async function http<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await httpRaw(url, init);

  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const apiError: ApiError =
      body && typeof body === "object" && "code" in body
        ? (body as ApiError)
        : { code: "INTERNAL_ERROR", message: getFallbackMessage() };
    throw new ApiClientError(res.status, apiError);
  }
  return body as T;
}

/**
 * Same auth/locale headers as `http`, but returns the raw Response — for streaming endpoints
 * (SSE over POST) where the caller reads `res.body` incrementally. Does NOT throw on non-2xx;
 * callers that need the localized ApiError can pass the response to `throwApiClientError`.
 * `fetchImpl` lets React Native pass `expo/fetch`, whose response body streams.
 */
export async function httpRaw(url: string, init?: RequestInit, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const sessionVersion = config.getSessionVersion?.();
  const sentToken = config.getAccessToken?.() ?? null;
  const res = await send(url, init, sentToken, fetchImpl);
  if (res.status !== 401 || !sentToken || !config.refreshAccessToken) return res;
  const body: unknown = await res.clone().json().catch(() => undefined);
  if (sessionVersion !== config.getSessionVersion?.()) return res;
  const code = (body as Partial<ApiError> | undefined)?.code;
  const current = config.getAccessToken?.() ?? null;
  if (code !== "AUTH_TOKEN_EXPIRED") {
    if (config.clientPlatform === "mobile" && code === "UNAUTHORIZED" && current === sentToken && !url.startsWith("/v1/auth/")) {
      await config.refreshAccessToken();
    }
    return res;
  }
  // The auth guard rejected it before any handler ran, so resending (even a POST) is safe.
  // Another request's refresh may have landed while this one was in flight: then just resend.
  const renewed = (current !== null && current !== sentToken) || (await config.refreshAccessToken());
  return renewed && sessionVersion === config.getSessionVersion?.()
    ? send(url, init, config.getAccessToken?.() ?? null, fetchImpl)
    : res;
}

const APP_CHECK_POST_PATHS = new Set([
  "/v1/auth/login", "/v1/auth/signup", "/v1/auth/forgot-password",
  "/v1/auth/waitlist", "/v1/users/me/phone/verifications",
]);

async function send(url: string, init: RequestInit | undefined, token: string | null, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has("content-type") && init?.body)
    headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const locale = config.getLocale?.();
  if (locale) headers.set("accept-language", locale);
  if (config.clientPlatform === "mobile") {
    headers.set("x-client-platform", "mobile");
    if (config.getAppCheckToken && init?.method?.toUpperCase() === "POST" && APP_CHECK_POST_PATHS.has(url.split("?")[0]!)) {
      const proof = await config.getAppCheckToken();
      if (proof) headers.set("x-firebase-appcheck", proof);
    }
    if (REFRESH_TOKEN_PATHS.has(url)) {
      const refreshToken = config.getRefreshToken?.();
      if (refreshToken) headers.set("x-refresh-token", refreshToken);
    }
  }

  return fetchImpl(`${config.baseUrl}${url}`, {
    ...init,
    headers,
    credentials: config.clientPlatform === "mobile" ? "omit" : "include",
  });
}

/** Parse a non-2xx Response body into the localized ApiClientError (streaming callers). */
export async function throwApiClientError(res: Response): Promise<never> {
  const body: unknown = await res.json().catch(() => undefined);
  const apiError: ApiError =
    body && typeof body === "object" && "code" in body
      ? (body as ApiError)
      : { code: "INTERNAL_ERROR", message: getFallbackMessage() };
  throw new ApiClientError(res.status, apiError);
}
