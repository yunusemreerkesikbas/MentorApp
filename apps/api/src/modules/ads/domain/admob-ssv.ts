import { verify } from "node:crypto";

export interface AdmobSsvCallback {
  /** Raw query text before "&signature=" — the exact bytes Google signed. */
  message: string;
  signature: string;
  keyId: string;
  adUnit: string;
  customData: string;
  userId: string;
  transactionId: string;
}

const SIGNATURE_MARKER = "&signature=";

export function parseAdmobSsv(rawQuery: string): AdmobSsvCallback | null {
  const cut = rawQuery.indexOf(SIGNATURE_MARKER);
  if (cut < 0) return null;
  const params = new URLSearchParams(rawQuery);
  const signature = params.get("signature") ?? "";
  const keyId = params.get("key_id") ?? "";
  const adUnit = params.get("ad_unit") ?? "";
  const customData = params.get("custom_data") ?? "";
  const userId = params.get("user_id") ?? "";
  const transactionId = params.get("transaction_id") ?? "";
  if (!signature || !keyId || !adUnit || !customData || !userId || !transactionId) return null;
  return { message: rawQuery.slice(0, cut), signature, keyId, adUnit, customData, userId, transactionId };
}

export function verifyAdmobSignature(message: string, signature: string, publicKeyPem: string): boolean {
  try {
    return verify("sha256", Buffer.from(message), publicKeyPem, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}
