import { rewriteAuthLink } from "../lib/auth-link.js";
import { GOOGLE_AUTH_CALLBACK } from "../lib/google-auth-flow.js";

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const authLink = rewriteAuthLink(path);
  if (authLink) return authLink;
  if (path !== GOOGLE_AUTH_CALLBACK) return path;
  // The browser session receives the warm link independently. A cold launch has no pending attempt.
  return initial ? "/login" : null;
}
