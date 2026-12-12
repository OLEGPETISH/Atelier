import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SITE_NAME } from "@/lib/brand";
import { DEFAULT_SITE_CONTACTS, getSiteContacts } from "@/lib/site-contacts";
import { createClient } from "@/lib/supabase/server";

export async function SiteFooter() {
  const t = await getTranslations("Home");
  const nav = await getTranslations("Navigation");

  return (
    <footer className="site-footer">
      <div className="footer-top">
        <Link className="footer-brand" href="/">
          <span className="brand-mark" aria-hidden="true">A.</span>
          <span className="brand-word">Atelier Bloom&amp;Co</span>
        </Link>
        <p>{t("footerLine")}</p>
        <Link className="footer-backtop" href="/" aria-label={nav("book")}>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <div className="footer-bottom">
        <span>© {SITE_NAME}. {t("allRights")}</span>
        <Suspense fallback={<span>{DEFAULT_SITE_CONTACTS.address}</span>}><FooterAddress /></Suspense>
      </div>
    </footer>
  );
}

async function FooterAddress() {
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("setting_value").eq("setting_key", "contacts").eq("is_public", true).maybeSingle();
  const contacts = getSiteContacts(data?.setting_value);
  return <span>{contacts.address}</span>;
}
