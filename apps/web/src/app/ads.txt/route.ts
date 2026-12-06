import { googleSellerTxt } from "@/lib/google-seller-txt";

// Environment-backed public metadata, independent of locale and visitor identity.
export const dynamic = "force-dynamic";

export function GET(): Response {
  return googleSellerTxt("GOOGLE_ADS_PUBLISHER_ID");
}
