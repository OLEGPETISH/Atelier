import { ArrowUpRight, Menu } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SITE_NAME } from "@/lib/brand";
import { LanguageSwitcher } from "./language-switcher";

export async function SiteHeader() {
  const t = await getTranslations("Navigation");

  return (
    <header className="site-header">
      <Link aria-label={`${SITE_NAME} — главная`} className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">A.</span>
        <span className="brand-word">Atelier Bloom&amp;Co</span>
      </Link>

      <nav aria-label="Основная навигация" className="main-nav">
        <Link href="/works">{t("works")}</Link>
        <Link href="/services">{t("services")}</Link>
        <Link href="/team">{t("team")}</Link>
        <Link href="/contacts">{t("contacts")}</Link>
      </nav>

      <details className="mobile-menu">
        <summary aria-label="Открыть меню"><Menu size={20} strokeWidth={1.5} /></summary>
        <nav aria-label="Мобильная навигация">
          <Link href="/works">{t("works")}</Link>
          <Link href="/services">{t("services")}</Link>
          <Link href="/team">{t("team")}</Link>
          <Link href="/contacts">{t("contacts")}</Link>
        </nav>
      </details>

      <div className="header-actions">
        <LanguageSwitcher />
        <Link className="header-contact" href="/contacts">
          <span>{t("book")}</span>
          <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
