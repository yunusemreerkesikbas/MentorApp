/**
 * The Google seller line of `ads.txt` (web, AdSense) and `app-ads.txt` (mobile, AdMob). Each reads its
 * own publisher id: the two accounts need not share one. Blank publishes nothing (404), never a placeholder.
 */
export function googleSellerTxt(envName: "GOOGLE_ADS_PUBLISHER_ID" | "ADMOB_PUBLISHER_ID"): Response {
  const publisherId = process.env[envName]?.trim();
  if (!publisherId) return new Response("Not configured\n", { status: 404 });
  if (!/^pub-\d{16}$/.test(publisherId)) throw new Error(`Invalid ${envName}`);
  return new Response(`google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
