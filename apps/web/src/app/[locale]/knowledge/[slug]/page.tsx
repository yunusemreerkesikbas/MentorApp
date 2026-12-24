import { setRequestLocale } from "@/i18n/locale";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import type { ExamType } from "@mentor/types";
import {
  fetchInfoArticleBySlug,
  fetchInfoArticlesByFamily,
  infoArticleUrl,
} from "@/lib/content-api";
import { pickMessages, ROUTE_MESSAGE_SCOPES } from "@/i18n/scoped-messages";
import { blogUrl } from "@/lib/blog-url";
import { siteUrl } from "@/lib/forum-public";
import { readingMinutes } from "@/lib/reading-time";
import { jsonLdHtml } from "@/lib/json-ld";
import {
  buildArticleStructuredData,
  buildBreadcrumbStructuredData,
} from "@/lib/structured-data";
import { PUBLIC_REVALIDATE_SECONDS } from "@/lib/public-cache";
import { ArticleContent } from "./_components/article-content";
import { BlogShell } from "../_components/blog-shell";
import { BLOG_MEMBER_BOOTSTRAP_SCRIPT } from "../_components/blog-ui";
import { PublicFooter } from "@/components/public-footer";

// PUBLIC_REVALIDATE_SECONDS, written out because Next reads this value without running the file.
export const revalidate = 21600;

type PageProps = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const article = await fetchInfoArticleBySlug(slug);
  if (!article) {
    const translate = await getTranslations("article");
    return { title: translate("not_found_title") };
  }
  const title = article.metaTitle ?? `${article.title} | PuhuKoç Blog`;
  const description = article.metaDescription ?? undefined;
  const canonical = infoArticleUrl(article.slug);
  const origin = siteUrl();
  const fallbackImage = `${origin}/img/brand/puhukoc-og-${locale === "en" ? "en" : "tr"}.png`;
  const image = article.coverImage
    ? {
        url: article.coverImage.url,
        width: article.coverImage.width,
        height: article.coverImage.height,
        alt: article.coverImage.alt,
      }
    : undefined;
  return {
    title,
    description,
    alternates: { canonical },
    robots: locale === "en" ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      type: "article",
      url: canonical,
      siteName: "PuhuKoç",
      locale: locale === "en" ? "en_US" : "tr_TR",
      images: image ? [image] : [{ url: fallbackImage, alt: "PuhuKoç" }],
      publishedTime: article.publishedAt ?? undefined,
      modifiedTime: article.updatedAt,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: [image?.url ?? fallbackImage],
    },
  };
}

export default async function PublicArticlePage({ params }: PageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [article, translate, messages, requestHeaders] = await Promise.all([
    fetchInfoArticleBySlug(slug),
    getTranslations("article"),
    getMessages(),
    headers(),
  ]);
  if (!article) notFound();

  const verifiedLabel = new Date(article.verifiedAt).toLocaleDateString(
    locale,
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  );
  const publishedLabel = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  const updatedLabel = new Date(article.updatedAt).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  // The exam card fetches its own calendar inside a Suspense boundary, so the post never waits on it.
  const relatedPage = await fetchInfoArticlesByFamily(article.family, 1, 4, {
    excludeSlug: article.slug,
    revalidate: PUBLIC_REVALIDATE_SECONDS,
  });
  const sameCategory = relatedPage.items.filter(
    (item) => item.category === article.category,
  );
  const related = (sameCategory.length > 0 ? sameCategory : relatedPage.items).slice(
    0,
    3,
  );
  const canonical = infoArticleUrl(article.slug);
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  const origin = siteUrl();
  const articleJsonLd = buildArticleStructuredData({
    article,
    canonical,
    siteOrigin: origin,
    publisherLogoUrl: `${origin}/img/brand/puhukoc-apple-icon.png`,
  });
  const breadcrumbJsonLd = buildBreadcrumbStructuredData({
    homeName: "PuhuKoç",
    homeUrl: origin,
    trail: [{ name: translate("blog"), url: blogUrl(article.family as ExamType) }],
    pageName: article.title,
    pageUrl: canonical,
  });

  return (
    <NextIntlClientProvider
      messages={pickMessages(messages, ROUTE_MESSAGE_SCOPES.article)}
    >
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: BLOG_MEMBER_BOOTSTRAP_SCRIPT }} />
      <BlogShell loginLabel={translate("login")} panelLabel={translate("panel")}>
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(articleJsonLd) }}
        />
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbJsonLd) }}
        />
        <ArticleContent
          article={article}
          related={related}
          locale={locale}
          verifiedLabel={verifiedLabel}
          publishedLabel={publishedLabel}
          updatedLabel={updatedLabel}
          readingMinutes={readingMinutes(article.body, article.bodyFormat)}
        />
        <PublicFooter wide />
      </BlogShell>
    </NextIntlClientProvider>
  );
}
