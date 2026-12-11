export const GOOGLE_AUTH_CALLBACK = "puhukoc://google-auth-callback";

export function canOfferGoogleSignIn(platform: string, googleEnabled: boolean, appleAvailable: boolean): boolean {
  return googleEnabled && (platform !== "ios" || appleAvailable);
}

export function googleAuthBrowserUrl(value: string, apiBaseUrl: string, id: string): string {
  const url = new URL(value);
  if (url.origin !== new URL(apiBaseUrl).origin || url.username || url.password || url.hash ||
      url.pathname !== "/v1/auth/google/mobile/browser" || url.searchParams.get("id") !== id) {
    throw new Error("Unexpected Google auth browser URL");
  }
  return url.href;
}
