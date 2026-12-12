import Image from "next/image";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { demoWorks } from "@/data/demo-works";
import { getPublishedWorkBySlug, getPublishedWorks } from "@/lib/public/works";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    demoWorks.map((work) => ({ locale, slug: work.slug })),
  );
}

async function WorkDetailContent({
  params,
}: PageProps<"/[locale]/works/[slug]">) {
  await connection();
  const { locale: localeParam, slug } = await params;
  const locale = routing.locales.find((supported) => supported === localeParam) ?? routing.defaultLocale;
  setRequestLocale(locale);

  const home = await getTranslations("Home");
  const catalog = await getTranslations("Catalog");
  const publishedWork = await getPublishedWorkBySlug(locale, slug);
  if (publishedWork) {
    const relatedWorks = (await getPublishedWorks(locale)).filter((item) => item.id !== publishedWork.id).slice(0, 3);
    return (
      <main className="content-width work-detail-page">
        <Link className="underlined-link detail-back" href="/works"><ArrowLeft size={15} />{catalog("backToWorks")}</Link>
        <div className="work-detail-grid">
          <div className="published-work-gallery">
            {publishedWork.images.map((image, index) => <div className="work-detail-image" key={image}><Image alt={publishedWork.title} fill priority={index === 0} sizes="(max-width: 800px) 100vw, 58vw" src={image} /></div>)}
          </div>
          <div className="work-detail-copy">
            <p className="eyebrow"><span />{publishedWork.categoryName}</p>
            <h1>{publishedWork.title}</h1>
            {publishedWork.description && <p>{publishedWork.description}</p>}
            <dl>
              <div><dt>{catalog("categoryLabel")}</dt><dd>{publishedWork.categoryName}</dd></div>
              <div><dt>{catalog("masterLabel")}</dt><dd>{publishedWork.masterName ?? catalog("masterPending")}</dd></div>
            </dl>
            <Link className="button button-dark" href="/contacts">{home("contactButton")}<ArrowUpRight size={16} /></Link>
          </div>
        </div>
        {relatedWorks.length > 0 && <section className="related-works">
          <div className="section-heading"><div><p className="eyebrow"><span />ATELIER BLOOM&amp;CO</p><h2>{catalog("relatedTitle")}</h2></div><Link className="underlined-link" href="/works">{catalog("allWorks")}<ArrowUpRight size={15} /></Link></div>
          <div className="related-grid">{relatedWorks.map((item) => <Link className="gallery-card" href={`/works/${item.slug}`} key={item.id}><div className="gallery-image-wrap">{item.images[0] && <Image alt={item.title} fill sizes="(max-width: 760px) 100vw, 33vw" src={item.images[0]} />}</div><div className="work-card-caption"><div><h2>{item.title}</h2><span>{item.categoryName}</span></div></div></Link>)}</div>
        </section>}
      </main>
    );
  }

  const work = demoWorks.find((item) => item.slug === slug);
  if (!work) notFound();
  const related = demoWorks.filter((item) => item.slug !== slug);

  return (
    <main className="content-width work-detail-page">
      <Link className="underlined-link detail-back" href="/works"><ArrowLeft size={15} />{catalog("backToWorks")}</Link>
      <div className="work-detail-grid">
        <div className="work-detail-image">
          <Image alt={`${catalog("visualExample")}: ${home(work.title)}`} fill priority sizes="(max-width: 800px) 100vw, 58vw" src={work.image} />
          <span className="concept-tag">{catalog("visualExample")}</span>
        </div>
        <div className="work-detail-copy">
          <p className="eyebrow"><span />{catalog(`categories.${work.category}`)}</p>
          <h1>{home(work.title)}</h1>
          <p>{catalog(`descriptions.${work.category}`)}</p>
          <dl>
            <div><dt>{catalog("categoryLabel")}</dt><dd>{home(work.categoryTitle)}</dd></div>
            <div><dt>{catalog("masterLabel")}</dt><dd>{catalog("masterPending")}</dd></div>
          </dl>
          <p className="demo-note">{catalog("demoNote")}</p>
          <Link className="button button-dark" href="/contacts">{home("contactButton")}<ArrowUpRight size={16} /></Link>
        </div>
      </div>
      <section className="related-works">
        <div className="section-heading"><div><p className="eyebrow"><span />ATELIER BLOOM&amp;CO</p><h2>{catalog("relatedTitle")}</h2></div><Link className="underlined-link" href="/works">{catalog("allWorks")}<ArrowUpRight size={15} /></Link></div>
        <div className="related-grid">
          {related.map((item) => (
            <Link className="gallery-card" href={`/works/${item.slug}`} key={item.slug}>
              <div className="gallery-image-wrap"><Image alt={`${catalog("visualExample")}: ${home(item.title)}`} fill sizes="(max-width: 760px) 100vw, 33vw" src={item.image} /><span className="concept-tag">{catalog("visualExample")}</span></div>
              <div className="work-card-caption"><div><h2>{home(item.title)}</h2><span>{home(item.categoryTitle)}</span></div></div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function WorkDetailPage(props: PageProps<"/[locale]/works/[slug]">) {
  return <Suspense fallback={<div className="content-width subpage">Загружаем работу…</div>}><WorkDetailContent {...props} /></Suspense>;
}
