import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getPublishedWorks } from "@/lib/public/works";

const sections = ["works", "services", "team", "contacts"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://atelier.workers.dev").replace(/\/$/, "");
  const localizedRoutes: MetadataRoute.Sitemap = routing.locales.flatMap((locale) => [
    { url: `${siteUrl}/${locale}`, changeFrequency: "weekly", priority: 1 },
    ...sections.map((section) => ({ url: `${siteUrl}/${locale}/${section}`, changeFrequency: "monthly" as const, priority: section === "works" ? 0.85 : 0.65 })),
  ]);
  const localizedWorks = await Promise.all(routing.locales.map((locale) => getPublishedWorks(locale)));
  const workRoutes: MetadataRoute.Sitemap = localizedWorks.flatMap((works, localeIndex) =>
    works.map((work) => ({ url: `${siteUrl}/${routing.locales[localeIndex]}/works/${work.slug}`, changeFrequency: "monthly", priority: 0.7 })),
  );
  return [...localizedRoutes, ...workRoutes];
}
