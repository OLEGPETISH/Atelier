import Image from "next/image";
import { Suspense } from "react";
import { ArrowUpRight, Check, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { WorkCatalog } from "@/components/work-catalog";
import { getActiveCategories, getPublishedWorks } from "@/lib/public/works";
import { createClient } from "@/lib/supabase/server";
import { getSiteContacts } from "@/lib/site-contacts";

const sections = ["works", "services", "team", "contacts"] as const;
export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    sections.map((section) => ({ locale, section })),
  );
}

async function SectionContent({
  params,
}: PageProps<"/[locale]/[section]">) {
  await connection();
  const { locale: localeParam, section } = await params;
  const locale = routing.locales.find((supported) => supported === localeParam) ?? routing.defaultLocale;
  if (!(sections as readonly string[]).includes(section)) notFound();
  setRequestLocale(locale);

  const copy = await getTranslations("Sections");
  const home = await getTranslations("Home");
  const page = section as (typeof sections)[number];

  return (
    <main className="subpage content-width">
      <div className="subpage-heading">
        <p className="eyebrow"><span />ATELIER BLOOM&amp;CO · {page.toUpperCase()}</p>
        <h1>{copy(`${page}Title`)}</h1>
        <p>{copy(`${page}Text`)}</p>
      </div>

      {page === "works" && <PublishedWorkCatalog locale={locale} />}

      {page === "services" && (
        <>
          <PublicServiceList locale={locale} home={home} />
          <p className="price-note"><Check size={17} />{copy("priceNote")}</p>
        </>
      )}

      {page === "team" && (
        <PublicTeamList locale={locale} copy={copy} home={home} />
      )}

      {page === "contacts" && (
        <ContactDetails home={home} locale={locale} />
      )}

      <Link className="underlined-link subpage-back" href="/">{copy("backHome")}<ArrowUpRight size={16} /></Link>
    </main>
  );
}

async function PublicServiceList({ locale, home }: { locale: (typeof routing.locales)[number]; home: Awaited<ReturnType<typeof getTranslations>> }) {
  const supabase = await createClient();
  const { data } = await supabase.from("services").select("id, service_translations(locale, title, description)").eq("is_active", true).order("sort_order").limit(30);
  const services = (data ?? []) as unknown as { id: string; service_translations: { locale: string; title: string; description: string }[] }[];
  if (services.length) {
    return <div className="subpage-services">{services.map((service, index) => {
      const translation = service.service_translations.find((row) => row.locale === locale)
        ?? service.service_translations.find((row) => row.locale === "ru")
        ?? service.service_translations[0];
      if (!translation) return null;
      return <article className="subpage-service" key={service.id}><span>{String(index + 1).padStart(2, "0")}</span><div><h2>{translation.title}</h2><p>{translation.description}</p></div><ArrowUpRight size={19} /></article>;
    })}</div>;
  }
  const placeholders = [["serviceOne", "serviceOneText"], ["serviceTwo", "serviceTwoText"], ["serviceThree", "serviceThreeText"]] as const;
  return <div className="subpage-services">{placeholders.map(([title, body], index) => <article className="subpage-service" key={title}><span>{String(index + 1).padStart(2, "0")}</span><div><h2>{home(title)}</h2><p>{home(body)}</p></div><ArrowUpRight size={19} /></article>)}</div>;
}

async function ContactDetails({ home, locale }: { home: Awaited<ReturnType<typeof getTranslations>>; locale: string }) {
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("setting_value").eq("setting_key", "contacts").eq("is_public", true).maybeSingle();
  const settings = getSiteContacts(data?.setting_value);
  const phoneValue = settings.phone;
  const phoneHref = phoneValue.replace(/[^+\d]/g, "");
  const whatsappValue = settings.whatsapp.replace(/\D/g, "");
  const telegramValue = settings.telegram.trim();
  const telegramHandle = telegramValue.replace(/^https:\/\/t\.me\//, "").replace(/^@/, "");
  const telegramHref = telegramValue.startsWith("https://t.me/") ? telegramValue : `https://t.me/${telegramHandle}`;
  const telegramLabel = telegramHandle.startsWith("+") ? telegramHandle : `@${telegramHandle}`;
  const address = settings.address;
  const hours = settings.hours;
  const pending = await home("contactDataPending");
  return <div className="contact-page-card">
    <p>{await home("contactBody")}</p>
    <div className="contact-detail-grid">
      <div><Phone size={19} /><span>{await home("contactPhone")}</span>{phoneHref ? <a href={`tel:${phoneHref}`}>{phoneValue}</a> : <small>{pending}</small>}</div>
      <div><MessageCircle size={19} /><span>{await home("contactWhatsApp")}</span>{whatsappValue ? <a href={`https://wa.me/${whatsappValue}`} rel="noreferrer" target="_blank">WhatsApp</a> : <small>{pending}</small>}</div>
      <div><Send size={19} /><span>{await home("contactTelegram")}</span>{telegramHandle ? <a href={telegramHref} rel="noreferrer" target="_blank">{telegramLabel}</a> : <small>{pending}</small>}</div>
      <div><MapPin size={19} /><span>{await home("contactAddress")}</span><small>{address || pending}</small></div>
    </div>
    {hours && <p className="contact-hours"><b>{localeLabel(locale)}</b> {hours}</p>}
  </div>;
}

function localeLabel(locale: string) {
  return locale === "ro" ? "Program:" : locale === "en" ? "Hours:" : "График:";
}

async function PublicTeamList({ locale, copy, home }: { locale: (typeof routing.locales)[number]; copy: Awaited<ReturnType<typeof getTranslations>>; home: Awaited<ReturnType<typeof getTranslations>> }) {
  const supabase = await createClient();
  const { data } = await supabase.from("team_members")
    .select("id, photo_path, team_member_translations(locale, name, specialization, description)")
    .eq("is_active", true).order("sort_order").limit(30);
  const members = (data ?? []) as unknown as {
    id: string; photo_path: string | null;
    team_member_translations: { locale: string; name: string; specialization: string; description: string }[];
  }[];
  if (!members.length) {
    return <div className="team-placeholder-card">
      <div className="team-placeholder-image"><Image alt="Иллюстративное фото рабочего процесса" fill sizes="(max-width: 760px) 100vw, 42vw" src="https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1000&q=85" /></div>
      <div><p className="eyebrow"><span />ATELIER BLOOM&amp;CO</p><h2>{await home("teamRole")}</h2><p>{await home("teamBody")}</p><p className="demo-note">{await copy("comingSoon")}</p></div>
    </div>;
  }
  return <div className="public-team-grid">{members.map((member) => {
    const translation = member.team_member_translations.find((row) => row.locale === locale)
      ?? member.team_member_translations.find((row) => row.locale === "ru")
      ?? member.team_member_translations[0];
    if (!translation) return null;
    const photo = member.photo_path?.startsWith("https://")
      ? member.photo_path
      : member.photo_path
        ? supabase.storage.from("atelier-team").getPublicUrl(member.photo_path).data.publicUrl
        : null;
    return <article className="public-team-card" key={member.id}>
      <div className="public-team-photo">{photo ? <Image alt={translation.name} fill sizes="(max-width: 760px) 90vw, 30vw" src={photo} /> : <span>A.</span>}</div>
      <p className="eyebrow"><span />{translation.specialization}</p><h2>{translation.name}</h2><p>{translation.description}</p>
    </article>;
  })}</div>;
}

async function PublishedWorkCatalog({ locale }: { locale: (typeof routing.locales)[number] }) {
  const [publishedWorks, categories] = await Promise.all([
    getPublishedWorks(locale),
    getActiveCategories(locale),
  ]);
  return <WorkCatalog publishedWorks={publishedWorks.map((work) => ({
    id: work.id,
    slug: work.slug,
    title: work.title,
    categorySlug: work.categorySlug,
    categoryName: work.categoryName,
    image: work.images[0] ?? null,
  }))} categories={categories} />;
}

export default function SectionPage(props: PageProps<"/[locale]/[section]">) {
  return <Suspense fallback={<div aria-label="Загружаем страницу" className="admin-loading">Загружаем…</div>}><SectionContent {...props} /></Suspense>;
}
