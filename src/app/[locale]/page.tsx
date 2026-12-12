import Image from "next/image";
import { Suspense } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Scissors,
  Sparkles,
  Shirt,
} from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getPublishedWorks } from "@/lib/public/works";
import { getSiteContacts } from "@/lib/site-contacts";
import { createClient } from "@/lib/supabase/server";

const photos = {
  hero: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85",
  detail: "https://images.unsplash.com/photo-1752946253753-7cd0b421e081?auto=format&fit=crop&w=1000&q=85",
  workOne: "https://images.unsplash.com/photo-1551232864-3f0890e580d9?auto=format&fit=crop&w=1000&q=85",
  workTwo: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85",
  workThree: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=1000&q=85",
  team: "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1200&q=85",
};

const services = [
  { key: "serviceOne", text: "serviceOneText", icon: Shirt, number: "01" },
  { key: "serviceTwo", text: "serviceTwoText", icon: Scissors, number: "02" },
  { key: "serviceThree", text: "serviceThreeText", icon: Sparkles, number: "03" },
] as const;

export default async function HomePage({
  params,
}: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");

  return (
    <main>
      <section className="hero-section">
        <div className="hero-copy">
          <p className="eyebrow"><span />{t("eyebrow")}</p>
          <h1>{t("title")}</h1>
          <p className="hero-intro">{t("intro")}</p>
          <div className="hero-links">
            <Link className="button button-dark" href="/works">
              {t("viewWorks")}<ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <a className="text-link" href="#about">{t("storyLink")}</a>
          </div>
          <div className="hero-caption">
            <span className="caption-rule" />
            <span>{t("sideNote")}</span>
          </div>
        </div>
        <div className="hero-visual">
          <Image
            alt="Демонстрационная фотография образа в одежде"
            className="hero-image"
            fill
            priority
            sizes="(max-width: 800px) 100vw, 56vw"
            src={photos.hero}
          />
          <div className="hero-image-shade" />
          <span className="hero-image-label">ATELIER BLOOM&amp;CO · MADE WITH CARE</span>
          <div className="hero-stamp" aria-hidden="true">
            <span>ATELIER BLOOM&amp;CO</span><span>✳</span><span>MADE WITH CARE</span>
          </div>
          <a className="scroll-note" href="#about"><ArrowDown size={14} />{t("scroll")}</a>
        </div>
      </section>

      <div className="atelier-ribbon" aria-label="Atelier Bloom&Co">
        <span>MADE TO FEEL LIKE YOU</span><i>✳</i><span>MADE TO LAST</span><i>✳</i>
        <span>MADE WITH CARE</span><i>✳</i><span>MADE TO FEEL LIKE YOU</span>
      </div>

      <section className="intro-section content-width" id="about">
        <div className="intro-photo-wrap">
          <Image alt="Мастер работает за швейной машиной" className="intro-photo" fill sizes="(max-width: 800px) 86vw, 34vw" src={photos.detail} />
          <span className="photo-index">01 — 03</span>
        </div>
        <div className="intro-copy">
          <p className="eyebrow"><span />{t("introEyebrow")}</p>
          <h2>{t("introTitle")}</h2>
          <p className="body-copy">{t("introBody")}</p>
          <div className="atelier-facts">
            <Suspense fallback={<div><span className="fact-number">—</span><span>{t("since")}</span></div>}>
              <HomeServiceCount label={t("since")} />
            </Suspense>
            <div><span className="fact-symbol">✳</span><span>{t("craft")}</span></div>
          </div>
          <Link className="round-link" href="/team" aria-label={t("teamLink")}><ArrowUpRight size={20} /></Link>
        </div>
      </section>

      <section className="services-section">
        <div className="content-width">
          <div className="section-heading services-heading">
            <div><p className="eyebrow"><span />{t("serviceEyebrow")}</p><h2>{t("serviceTitle")}</h2></div>
            <p className="heading-note">{t("introBody")}</p>
          </div>
          <Suspense fallback={<div className="service-grid" aria-hidden="true" />}><HomeServiceCards locale={locale} t={t} /></Suspense>
        </div>
      </section>

      <section className="works-section content-width">
        <div className="section-heading works-heading">
          <div><p className="eyebrow"><span />{t("worksEyebrow")}</p><h2>{t("worksTitle")}</h2></div>
          <Link className="underlined-link" href="/works">{t("worksLink")}<ArrowUpRight size={16} /></Link>
        </div>
        <Suspense fallback={<div className="works-grid" aria-hidden="true" />}><HomeFeaturedWorks locale={locale} t={t} /></Suspense>
      </section>

      <Suspense fallback={<div className="team-section" aria-hidden="true" />}><HomeTeamFeature locale={locale} t={t} /></Suspense>

      <section className="quote-section content-width">
        <span className="quote-mark">“</span>
        <blockquote>{t("quote")}</blockquote>
        <span className="quote-credit">ATELIER BLOOM&amp;CO · MADE WITH CARE</span>
      </section>

      <section className="contact-section" id="contacts">
        <div className="contact-inner content-width">
          <div><p className="eyebrow"><span />{t("contactEyebrow")}</p><h2>{t("contactTitle")}</h2></div>
          <Suspense fallback={<div className="contact-copy" aria-hidden="true" />}><HomeContactActions t={t} /></Suspense>
        </div>
        <div className="contact-watermark" aria-hidden="true">atelier bloom&amp;co</div>
      </section>
    </main>
  );
}

async function HomeFeaturedWorks({ locale, t }: { locale: string; t: Awaited<ReturnType<typeof getTranslations>> }) {
  const supportedLocale = routing.locales.find((item) => item === locale) ?? routing.defaultLocale;
  const published = (await getPublishedWorks(supportedLocale)).slice(0, 3);
  if (!published.length) {
    const demo = [
      { image: photos.workOne, name: "workOne", type: "workOneType", slug: "linen-story", cls: "work-card-tall" },
      { image: photos.workTwo, name: "workTwo", type: "workTwoType", slug: "second-life", cls: "work-card-short" },
      { image: photos.workThree, name: "workThree", type: "workThreeType", slug: "perfect-fit", cls: "work-card-tall" },
    ];
    return <div className="works-grid">{demo.map((work, index) => <Link className={`work-card ${work.cls}`} href={`/works/${work.slug}`} key={work.slug}><div className="work-image-wrap"><Image alt={`Визуальный пример работы Atelier Bloom&Co ${index + 1}`} className="work-image" fill sizes="(max-width: 800px) 90vw, 30vw" src={work.image} /><span className="concept-tag">{t("visualExample")}</span><span className="work-open"><ArrowUpRight size={18} /></span></div><div className="work-card-caption"><div><h3>{t(work.name)}</h3><span>{t(work.type)}</span></div><span>0{index + 1}</span></div></Link>)}</div>;
  }
  return <div className="works-grid">{published.map((work, index) => <Link className={`work-card ${index === 1 ? "work-card-short" : "work-card-tall"}`} href={`/works/${work.slug}`} key={work.id}><div className="work-image-wrap">{work.images[0] && <Image alt={work.title} className="work-image" fill sizes="(max-width: 800px) 90vw, 30vw" src={work.images[0]} />}<span className="work-open"><ArrowUpRight size={18} /></span></div><div className="work-card-caption"><div><h3>{work.title}</h3><span>{work.categoryName}</span></div><span>0{index + 1}</span></div></Link>)}</div>;
}

async function HomeServiceCards({ locale, t }: { locale: string; t: Awaited<ReturnType<typeof getTranslations>> }) {
  const supportedLocale = routing.locales.find((item) => item === locale) ?? routing.defaultLocale;
  const supabase = await createClient();
  const { data } = await supabase.from("services").select("id, service_translations(locale, title, description)").eq("is_active", true).order("sort_order").limit(30);
  const records = (data ?? []) as unknown as { id: string; service_translations: { locale: string; title: string; description: string }[] }[];
  if (records.length) return <div className="service-grid">{records.map((service, index) => {
    const translation = service.service_translations.find((row) => row.locale === supportedLocale)
      ?? service.service_translations.find((row) => row.locale === "ru")
      ?? service.service_translations[0];
    if (!translation) return null;
    const Icon = [Shirt, Scissors, Sparkles][index % 3];
    return <Link className="service-card" href="/services" key={service.id}><div className="service-card-top"><span>{String(index + 1).padStart(2, "0")}</span><Icon size={21} strokeWidth={1.3} /></div><h3>{translation.title}</h3><p>{translation.description}</p><span className="service-arrow"><ArrowUpRight size={18} /></span></Link>;
  })}</div>;
  return <div className="service-grid">{services.map(({ key, text, icon: Icon, number }) => <Link className="service-card" href="/services" key={key}><div className="service-card-top"><span>{number}</span><Icon size={21} strokeWidth={1.3} /></div><h3>{t(key)}</h3><p>{t(text)}</p><span className="service-arrow"><ArrowUpRight size={18} /></span></Link>)}</div>;
}

async function HomeServiceCount({ label }: { label: string }) {
  const supabase = await createClient();
  const { count, error } = await supabase.from("services")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true);
  return <div><span className="fact-number">{error || count === null ? "—" : String(count).padStart(2, "0")}</span><span>{label}</span></div>;
}

async function HomeTeamFeature({ locale, t }: { locale: string; t: Awaited<ReturnType<typeof getTranslations>> }) {
  const supportedLocale = routing.locales.find((item) => item === locale) ?? routing.defaultLocale;
  const supabase = await createClient();
  const { data } = await supabase.from("team_members").select("photo_path, team_member_translations(locale, name, specialization, description)").eq("is_active", true).order("sort_order").limit(1).maybeSingle();
  const translations = data?.team_member_translations as { locale: string; name: string; specialization: string; description: string }[] | undefined;
  const member = translations?.find((row) => row.locale === supportedLocale) ?? translations?.find((row) => row.locale === "ru") ?? translations?.[0];
  const photo = data?.photo_path?.startsWith("https://") ? data.photo_path : data?.photo_path ? supabase.storage.from("atelier-team").getPublicUrl(data.photo_path).data.publicUrl : null;
  return <section className="team-section">
    <div className="team-photo-wrap"><Image alt={member?.name ?? "Иллюстрация мастерской и творческого процесса"} className="team-photo" fill sizes="(max-width: 800px) 100vw, 52vw" src={photo ?? photos.team} /><span className="team-photo-note">THE HANDS BEHIND THE WORK</span></div>
    <div className="team-copy"><p className="eyebrow"><span />{t("teamEyebrow")}</p><h2>{member?.name ?? t("teamTitle")}</h2><p className="body-copy">{member?.description || t("teamBody")}</p><div className="team-signature"><span className="signature-mark">A.</span><span><b>Atelier Bloom&amp;Co</b><small>{member?.specialization || t("teamRole")}</small></span></div><Link className="underlined-link" href="/team">{t("teamLink")}<ArrowRight size={16} /></Link></div>
  </section>;
}

async function HomeContactActions({ t }: { t: Awaited<ReturnType<typeof getTranslations>> }) {
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("setting_value").eq("setting_key", "contacts").eq("is_public", true).maybeSingle();
  const contacts = getSiteContacts(data?.setting_value);
  const phone = contacts.phone;
  const whatsapp = contacts.whatsapp.replace(/\D/g, "");
  const address = contacts.address;
  const hours = contacts.hours;
  return <div className="contact-copy"><p>{t("contactBody")}</p><Link className="button button-light" href="/contacts">{t("contactButton")}<ArrowUpRight size={16} /></Link><span className="contact-placeholder">{phone || (whatsapp ? `WhatsApp: ${whatsapp}` : "")} {address && `· ${address}`} {hours && `· ${hours}`}{!phone && !whatsapp && !address && !hours && `${t("address")} · ${t("hours")}`}</span></div>;
}
