import type { MetadataRoute } from "next";
import { PRIVATE_DISALLOW_PATHS, SITE_URL } from "@/lib/seo";

// Static export: generated once at build time into out/robots.txt.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...PRIVATE_DISALLOW_PATHS],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
