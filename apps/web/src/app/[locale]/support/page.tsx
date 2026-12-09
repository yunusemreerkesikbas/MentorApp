import type { ComponentProps } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  LEDGE,
  LEDGE_FILLED,
  PANEL_CARD,
  PANEL_CARD_TITLE,
  PANEL_HERO,
  PANEL_HERO_TITLE,
  PANEL_TEXT_LINK,
} from "@/components/panel/panel-styles";
import { PublicChrome } from "@/components/public-chrome";
import { PublicFooter } from "@/components/public-footer";
import { setRequestLocale } from "@/i18n/locale";
import { getPathname, Link } from "@/i18n/navigation";
import { siteUrl } from "@/lib/forum-public";

const SUPPORT_EMAIL = "destek@puhukoc.com";

/** The panel frame at reading width: a single column of short answers reads badly at 6xl. */
const PANEL_MAIN_NARROW = "mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-4 sm:px-8 lg:py-8";

type PageProps = { params: Promise<{ locale: string }> };

/** Answers only; each may point to the page that does the job. Copy lives in `support.faq.*`. */
type FaqItem =
  | { key: "cancel" | "restore" }
  | { key: "password" | "delete" | "privacy"; href: ComponentProps<typeof Link>["href"] };

const FAQ: readonly FaqItem[] = [
  { key: "cancel" },
  { key: "restore" },
  { key: "password", href: "/forgot-password" },
  { key: "delete", href: "/account-deletion" },
  { key: "privacy", href: { pathname: "/legal/[slug]", params: { slug: "gizlilik-politikasi" } } },
];

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("support");
  return {
    title: t("meta_title"),
    description: t("meta_description"),
    alternates: { canonical: `${siteUrl()}${getPathname({ locale: "tr", href: "/support" })}` },
    // The EN page is a courtesy copy, same rule as the legal and SEO pages.
    robots: locale === "en" ? { index: false, follow: true } : undefined,
  };
}

export default async function SupportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, chrome] = await Promise.all([getTranslations("support"), getTranslations("article")]);

  return (
    <PublicChrome loginLabel={chrome("login")} panelLabel={chrome("panel")} blogLabel={chrome("blog")}>
      <main className={PANEL_MAIN_NARROW}>
        <section className={PANEL_HERO}>
          <h1 className={PANEL_HERO_TITLE}>{t("title")}</h1>
          <p>{t("intro")}</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className={`${LEDGE} ${LEDGE_FILLED} self-start`}>
            {t("email_cta")}
          </a>
          <p className="text-sm text-[var(--color-secondary)]">{t("email_note", { email: SUPPORT_EMAIL })}</p>
        </section>
        <section className={`${PANEL_CARD} flex flex-col gap-5`} aria-labelledby="support-faq">
          <h2 id="support-faq" className={PANEL_CARD_TITLE}>
            {t("faq_title")}
          </h2>
          {FAQ.map((item) => (
            <div key={item.key} className="flex flex-col gap-1">
              <h3 className="text-sm font-extrabold text-[var(--color-main)]">{t(`faq.${item.key}.question`)}</h3>
              <p className="text-sm">{t(`faq.${item.key}.answer`)}</p>
              {"href" in item ? (
                <Link href={item.href} className={`${PANEL_TEXT_LINK} self-start`}>
                  {t(`faq.${item.key}.link`)}
                </Link>
              ) : null}
            </div>
          ))}
        </section>
      </main>
      <PublicFooter />
    </PublicChrome>
  );
}
