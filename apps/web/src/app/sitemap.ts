import type { MetadataRoute } from "next";
import { EXAM_TYPES } from "@mentor/types";
import { getPathname } from "@/i18n/navigation";
import { communityDiscoveryUrl, fetchDiscoveryQuestions, questionUrl, siteUrl } from "@/lib/forum-public";
import { blogUrl } from "@/lib/blog-url";
import { fetchInfoArticlesByFamily, infoArticleUrl } from "@/lib/content-api";
import { publishedLegalDocs } from "@/lib/legal";
import { PUBLIC_REVALIDATE_SECONDS } from "@/lib/public-cache";

/** Sitemap: canonical public content only. Best-effort if the API is down. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    // The landing, the coach page, and product-led SEO landing pages, Turkish only: their English copies are noindex.
    { url: `${siteUrl()}/`, changeFrequency: "weekly", priority: 1 },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/for-coaches" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/pomodoro-timer" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/yks-study-program" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/tyt-study-program" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/lgs-study-program" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/mistake-notebook" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl()}${getPathname({ locale: "tr", href: "/study-app" })}`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // Only FINAL documents — a DRAFT is noindex, so advertising it would contradict the page.
    ...publishedLegalDocs().map((doc) => ({
      url: `${siteUrl()}${getPathname({ locale: "tr", href: { pathname: "/legal/[slug]" as const, params: { slug: doc.slug } } })}`,
      lastModified: new Date(doc.updatedAt),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    // The public blog hub per exam (TR); topic and page views canonicalise to them. Listed because the
    // exam switch is a tab bar now, not links a crawler follows.
    ...EXAM_TYPES.map((family) => ({
      url: blogUrl(family),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
  try {
    const [questions, ...articlePages] = await Promise.allSettled([
      fetchDiscoveryQuestions(),
      ...EXAM_TYPES.map((family) =>
        fetchInfoArticlesByFamily(family, 1, 100, { revalidate: PUBLIC_REVALIDATE_SECONDS }),
      ),
    ]);
    const selected = questions.status === "fulfilled" ? questions.value : [];
    if (selected.length > 0) {
      entries.push({ url: communityDiscoveryUrl(), changeFrequency: "weekly", priority: 0.7 });
    }
    for (const r of selected) {
      entries.push({
        url: questionUrl(r.id),
        lastModified: new Date(r.updatedAt),
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    for (const article of articlePages.flatMap((page) =>
      page.status === "fulfilled" ? page.value.items : [],
    )) {
      entries.push({
        url: infoArticleUrl(article.slug),
        lastModified: new Date(article.updatedAt),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  } catch {
    // Unexpected build-time failure → keep the always-valid legal entries.
  }
  return entries;
}
