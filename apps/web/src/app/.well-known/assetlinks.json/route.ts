/**
 * Android App Links: invite links open the app (`android.intentFilters` in apps/mobile).
 * `ANDROID_APP_CERT_SHA256` lists the signing certificates' SHA-256 fingerprints, comma-separated
 * (Play app signing key, and the upload key for builds installed outside Play). Unset: no app is
 * verified and links stay in the browser.
 */
export function GET() {
  const fingerprints = (process.env.ANDROID_APP_CERT_SHA256 ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const statements = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: {
            namespace: "android_app",
            package_name: "com.puhukoc.app",
            sha256_cert_fingerprints: fingerprints,
          },
        },
      ]
    : [];
  return Response.json(statements, { headers: { "Cache-Control": "public, max-age=3600" } });
}
