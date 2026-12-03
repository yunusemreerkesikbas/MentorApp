import type { Request } from "express";

/**
 * Strict mobile client check shared between origin/Turnstile guards.
 * Browsers attach `Origin` on cross-site POSTs and cannot spoof `X-Client-Platform`
 * without CORS preflight; absent `Origin` and `Cookie` ensures no ambient browser session.
 */
export function isStrictMobileRequest(req: Pick<Request, "headers"> | undefined): boolean {
  return Boolean(
    req &&
      req.headers["x-client-platform"] === "mobile" &&
      req.headers.origin === undefined &&
      req.headers.cookie === undefined,
  );
}
