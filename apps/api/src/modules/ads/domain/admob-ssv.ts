import { verify } from "node:crypto";

export interface AdmobSsvCallback {
  /** Percent-decoded query text before &signature= — what Google signs (Tink RewardedAdsVerifier). */
  message: string;
  signature: string;
  keyId: string;
  adUnit: string;
  customData: string;
  userId: string;
  transactionId: string;
}

const SIGNATURE_MARKER = "&signature=";

/** Data fields come only from the signed (decoded) part, never from the unsigned tail. */
function signedFields(message: string): Map<string, string> | null {
  const fields = new Map<string, string>();
  for (const pair of message.split("&")) {
    const eq = pair.indexOf("=");
    const key = eq < 0 ? pair : pair.slice(0, eq);
    if (fields.has(key)) return null;
    fields.set(key, eq < 0 ? "" : pair.slice(eq + 1));
  }
  return fields;
}

export function parseAdmobSsv(rawQuery: string): AdmobSsvCallback | null {
  const cut = rawQuery.indexOf(SIGNATURE_MARKER);
  if (cut < 0) return null;
  let message: string;
  try {
    message = decodeURIComponent(rawQuery.slice(0, cut));
  } catch {
    return null;
  }
  const fields = signedFields(message);
  if (!fields) return null;
  const tail = new URLSearchParams(rawQuery.slice(cut + 1));
  const signature = tail.get("signature") ?? "";
  const keyId = tail.get("key_id") ?? "";
  const adUnit = fields.get("ad_unit") ?? "";
  const customData = fields.get("custom_data") ?? "";
  const userId = fields.get("user_id") ?? "";
  const transactionId = fields.get("transaction_id") ?? "";
  // user_id/custom_data stay optional here: AdMob's "Verify URL" probe is signed but carries neither.
  if (!signature || !keyId || !adUnit || !transactionId) return null;
  return { message, signature, keyId, adUnit, customData, userId, transactionId };
}

export function verifyAdmobSignature(message: string, signature: string, publicKeyPem: string): boolean {
  try {
    return verify("sha256", Buffer.from(message), publicKeyPem, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}

/**
 * The rewarded-unit allow-list from env. Entries may be the full `ca-app-pub-…/digits` form or the
 * digits alone; AdMob's callback `ad_unit` is the digits, so both are reduced to them.
 */
export function parseAllowedRewardedUnits(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((entry) => entry.trim().split("/").pop()?.trim() ?? "")
    .filter(Boolean);
}
