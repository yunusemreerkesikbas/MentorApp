export function rewriteAuthLink(path: string): string | null {
  const candidate = path.replace(/^puhukoc:\/\/(?!\/)/, "puhukoc:///");
  const match = /^(?:https:\/\/puhukoc\.com|exps?:\/\/[^/?#]+\/--|puhukoc:\/\/)?(\/sifre-sifirla|\/eposta-dogrula)(\?[^#]*)?(?:#.*)?$/.exec(candidate);
  if (!match) return null;

  const screen = match[1] === "/sifre-sifirla" ? "/reset-password" : "/verify-email";
  try {
    // The platform parsers disagree on malformed percent escapes.
    decodeURIComponent(match[2] ?? "");
    const [token, duplicate] = new URLSearchParams(match[2]).getAll("token");
    return token && duplicate === undefined ? `${screen}?token=${encodeURIComponent(token)}` : screen;
  } catch {
    return screen;
  }
}

export function isAuthLinkScreen(path: string): boolean {
  return path === "/reset-password" || path === "/verify-email";
}

export function startAuthRequest<T>(request: { current: Promise<T> | null }, run: () => Promise<T>): Promise<T> {
  return (request.current ??= run());
}
