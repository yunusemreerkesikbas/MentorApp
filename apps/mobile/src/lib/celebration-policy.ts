/**
 * Holds reward celebrations and suppresses Coin UI on protected surfaces:
 * - `/coach`: Guardrail §4 #3 ("never put coin in the chat zone").
 * - `study-session`, `weekly-recap`, `/notebook`: active focus/story/sheet flows.
 */
export function isCelebrationHeldPath(pathname: string): boolean {
  return (
    pathname === "/coach" ||
    pathname.startsWith("/coach/") ||
    pathname.includes("study-session") ||
    pathname.includes("weekly-recap") ||
    pathname === "/notebook"
  );
}

export function canPresentRewards(pathname: string, economyEnabled: boolean): boolean {
  return economyEnabled && !isCelebrationHeldPath(pathname);
}

export function shouldShowHeaderCoin(
  pathname: string,
  economyEnabled: boolean,
  isCoachUser: boolean,
): boolean {
  return !isCoachUser && economyEnabled && pathname !== "/coach" && !pathname.startsWith("/coach/");
}
