import * as SecureStore from "expo-secure-store";
import { inviteCodeSchema } from "@mentor/validation";

// The web's sessionStorage `pending-referral`: a friend's code, remembered when the visitor taps a
// button on the invite link and redeemed once onboarding is over. The server judges the redeem.
const KEY = "mentor.pending-referral.v1";

/** The canonical code for what a link carries, or null when it is not an invite code at all. */
export function readInviteCode(raw: string | undefined): string | null {
  let value = raw ?? "";
  try {
    value = decodeURIComponent(value);
  } catch {
    // A stray "%" stays as it is and fails the schema below.
  }
  const parsed = inviteCodeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function rememberPendingReferral(code: string): void {
  try {
    SecureStore.setItem(KEY, code);
  } catch {
    // Lost: the code is on screen and can still be typed into Ayarlar.
  }
}

/** Reads and forgets the remembered code, so it is redeemed at most once. */
export function consumePendingReferral(): string | null {
  try {
    const code = SecureStore.getItem(KEY);
    if (code) void SecureStore.deleteItemAsync(KEY);
    return readInviteCode(code ?? undefined);
  } catch {
    return null;
  }
}
