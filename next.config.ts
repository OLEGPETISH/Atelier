import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const isCloudflareBuild = process.env.ATELIER_CLOUDFLARE === "1";

const nextConfig: NextConfig = {
  /* config options here */
  // Cloudflare's OpenNext adapter warns that Cache Components can hang the
  // Worker runtime. Keep the feature enabled for regular Next.js hosting.
  cacheComponents: !isCloudflareBuild,
  partialPrefetching: !isCloudflareBuild,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/atelier-team/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/atelier-published/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/sign/atelier-drafts/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
