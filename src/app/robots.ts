import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://atelier.workers.dev").replace(/\/$/, "");
  return {
    rules: { userAgent: "*", allow: ["/ru/", "/ro/", "/en/"], disallow: "/admin/" },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
