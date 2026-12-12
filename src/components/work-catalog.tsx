"use client";

import Image from "next/image";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { demoWorks } from "@/data/demo-works";

type CatalogItem = {
  id: string;
  slug: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  image: string | null;
  categoryTitle?: string;
  demo?: boolean;
};

type CategoryOption = { slug: string; name: string };

export function WorkCatalog({ publishedWorks = [], categories = [] }: { publishedWorks?: CatalogItem[]; categories?: CategoryOption[] }) {
  const t = useTranslations("Home");
  const catalog = useTranslations("Catalog");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [query, setQuery] = useState("");

  const demoItems: CatalogItem[] = demoWorks.map((work) => ({
    id: work.slug,
    slug: work.slug,
    title: work.title,
    categorySlug: work.category,
    categoryName: catalog(`categories.${work.category}`),
    categoryTitle: work.categoryTitle,
    image: work.image,
    demo: true,
  }));
  const works = publishedWorks.length ? publishedWorks : demoItems;
  const categoryOptions = useMemo(() => categories.length
    ? categories
    : [...new Map(works.map((work) => [work.categorySlug, { slug: work.categorySlug, name: work.demo ? catalog(`categories.${work.categorySlug}`) : work.categoryName }])).values()],
  [categories, works, catalog]);

  const visibleWorks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return works.filter((work) => {
      const matchesCategory = activeCategory === "all" || work.categorySlug === activeCategory;
      const matchesQuery = (work.demo ? t(work.title) : work.title).toLocaleLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, query, t, works]);

  return (
    <>
      <div className="catalog-controls">
        <div aria-label={catalog("categoryLabel")} className="category-filters">
          {[{ slug: "all", name: catalog("categories.all") }, ...categoryOptions].map(({ slug, name }) => (
            <button
              aria-pressed={activeCategory === slug}
              className="category-filter"
              key={slug}
              onClick={() => setActiveCategory(slug)}
              type="button"
            >
              {name}
            </button>
          ))}
        </div>
        <label className="catalog-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">{catalog("searchLabel")}</span>
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder={catalog("searchPlaceholder")}
            type="search"
            value={query}
          />
        </label>
      </div>

      {visibleWorks.length ? (
        <div className="gallery-grid">
          {visibleWorks.map((work, index) => (
            <Link className="gallery-card" href={`/works/${work.slug}`} key={work.id}>
              <div className="gallery-image-wrap">
                {work.image ? <Image alt={work.demo ? `${catalog("visualExample")}: ${t(work.title)}` : work.title} fill sizes="(max-width: 760px) 100vw, 33vw" src={work.image} /> : <div className="work-image-empty">{catalog("visualExample")}</div>}
                {work.demo && <span className="concept-tag">{catalog("visualExample")}</span>}
              </div>
              <div className="work-card-caption">
                <div><h2>{work.demo ? t(work.title) : work.title}</h2><span>{work.demo ? t(work.categoryTitle!) : work.categoryName}</span></div>
                <span>0{index + 1}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="catalog-empty">{catalog("empty")}</p>
      )}
      {!publishedWorks.length && <p className="demo-note catalog-note">{catalog("demoNote")}</p>}
    </>
  );
}
