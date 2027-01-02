import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { webSecurityHeaders } from "./src/lib/security-headers";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Dedicated browser QA can run beside the developer's server without sharing build state.
  distDir: process.env.WEB_QA_DIST_DIR ?? ".next",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: webSecurityHeaders(process.env.NODE_ENV === "production") },
      {
        // Without this Next.js sends max-age=0 and Cloudflare asks this server again for every picture, clip and
        // sound. A replaced file needs a new name: the old one can be served for hours. Only paths with an
        // extension match: Next.js answers a missing file with no-store, but keeps this header on other 404s.
        source: "/:folder(achievements|animation|audio|img|lottie|mascot|video|visuals)/:file(.+\\.\\w+)",
        headers: [{ key: "Cache-Control", value: "public, max-age=14400, s-maxage=14400" }],
      },
    ];
  },
  turbopack: {
    resolveAlias: {
      // Workspace package `dist/` imports these; Turbopack resolves from packages/*/
      // and misses pnpm junctions. Pin to the web app install.
      "lucide-react": "./node_modules/lucide-react",
      zod: "./node_modules/zod",
    },
  },
  // Bilgi → Blog (2026-09-23). Old links, crawled URLs and the coach's "/bilgi" text keep working.
  async redirects() {
    return [
      { source: "/bilgi", destination: "/blog", permanent: true },
      { source: "/bilgi/:slug", destination: "/blog/:slug", permanent: true },
      { source: "/en/knowledge", destination: "/en/blog", permanent: true },
      { source: "/en/knowledge/:slug", destination: "/en/blog/:slug", permanent: true },
      // Gündem → Akış "Popüler" (Topluluk Tur 2, 2026-10-08): tag trends were nearly always empty.
      { source: "/topluluk/gundem", destination: "/topluluk/akis?sort=top", permanent: true },
      { source: "/en/community/trends", destination: "/en/community/feed?sort=top", permanent: true },
      // Emek panosu → Haftalık lig (Topluluk Tur 2, 2026-10-08): the address follows the new name.
      { source: "/topluluk/siralama", destination: "/topluluk/lig", permanent: true },
      { source: "/en/community/leaderboard", destination: "/en/community/league", permanent: true },
      // 8. sınıf çalışma programı → LGS hub (Sprint 3 SEO consolidation).
      { source: "/8-sinif-ders-calisma-programi", destination: "/lgs-calisma-programi", permanent: true },
      // Kısa KVKK adresi → kanonik KVKK aydınlatma metni (Sprint 7 QA).
      { source: "/yasal/kvkk", destination: "/yasal/kvkk-aydinlatma", permanent: true },
      { source: "/en/legal/kvkk", destination: "/en/legal/kvkk-aydinlatma", permanent: true },
    ];
  },
  // Tree-shake barrel named imports (Next + lucide + workspace package guidance).
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["lucide-react", "@mentor/core", "@mentor/ui", "@mentor/validation"],
  },  // Transpile workspace packages (§8 monorepo).
  transpilePackages: [
    "@mentor/core",
    "@mentor/ui",
    "@mentor/api-client",
    "@mentor/types",
    "@mentor/validation",
  ],
};

export default withNextIntl(nextConfig);
