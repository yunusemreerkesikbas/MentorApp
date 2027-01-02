/**
 * The "update the app" screen: the API names the oldest store build it still supports
 * (`minimumBuild` in `GET /v1/app/availability`, config `mobile.min_build.*`, 0 = off).
 * Whatever cannot be read counts as supported, so a mistake never locks a working phone.
 */
export function isBuildSupported(build: string | null, minimum: number | undefined): boolean {
  const current = Number(build);
  return !minimum || !build || !Number.isInteger(current) || current >= minimum;
}

/**
 * Signed out there is no way around it: the refused requests are the sign-in forms themselves.
 * An open session keeps working, so a signed-in student may close it, and it never covers an
 * app they are already `inside` of.
 */
export function updateScreenFor({ supported, status, inside }: {
  supported: boolean;
  status: "loading" | "authenticated" | "anonymous" | "unreachable";
  inside: boolean;
}): "locked" | "dismissible" | null {
  if (supported) return null;
  if (status === "anonymous") return "locked";
  return status === "authenticated" && !inside ? "dismissible" : null;
}
