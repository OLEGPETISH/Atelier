import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("Home");
  const nav = await getTranslations("Navigation");

  return (
    <footer className="site-footer">
      <div className="footer-top">
        <Link className="footer-brand" href="/">
          <span className="brand-mark" aria-hidden="true">A.</span>
          <span className="brand-word">atelier</span>
        </Link>
        <p>{t("footerLine")}</p>
        <Link className="footer-backtop" href="/" aria-label={nav("book")}>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <div className="footer-bottom">
        <span>© Atelier. {t("allRights")}</span>
        <span>{t("address")}</span>
      </div>
    </footer>
  );
}
