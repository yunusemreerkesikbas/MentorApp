import { getTranslations } from "next-intl/server";
import {
  LEDGE,
  LEDGE_FILLED,
  PANEL_HERO,
  PANEL_HERO_TITLE,
  PANEL_MAIN_CLASS,
  PANEL_TEXT_LINK,
} from "@/components/panel/panel-styles";
import { PublicChrome } from "@/components/public-chrome";
import { setRequestLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { ACCOUNT_DELETION_SECTION } from "@/lib/account-security";

export default async function AccountDeletionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, chrome] = await Promise.all([
    getTranslations("profile.delete_account"),
    getTranslations("article"),
  ]);

  return (
    <PublicChrome loginLabel={chrome("login")} panelLabel={chrome("panel")} blogLabel={chrome("blog")}>
      <main className={PANEL_MAIN_CLASS}>
        <section className={PANEL_HERO}>
          <h1 className={PANEL_HERO_TITLE}>{t("public_title")}</h1>
          <p>{t("public_steps")}</p>
          <p>{t("description")}</p>
          <Link
            href={{ pathname: "/settings", query: { section: ACCOUNT_DELETION_SECTION } }}
            className={`${LEDGE} ${LEDGE_FILLED} self-start`}
          >
            {t("public_continue")}
          </Link>
          <a href="mailto:destek@puhukoc.com" className={`${PANEL_TEXT_LINK} self-start`}>
            {t("public_support")}
          </a>
        </section>
      </main>
    </PublicChrome>
  );
}
