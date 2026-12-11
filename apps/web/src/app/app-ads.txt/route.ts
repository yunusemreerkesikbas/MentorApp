import { googleSellerTxt } from "@/lib/google-seller-txt";

// The store listings name puhukoc.com as the developer website; AdMob reads app-ads.txt from there.
export const dynamic = "force-dynamic";

export function GET(): Response {
  return googleSellerTxt("ADMOB_PUBLISHER_ID");
}
