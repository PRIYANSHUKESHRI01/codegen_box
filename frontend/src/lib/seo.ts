import type { Metadata } from "next";

const DEFAULT_SITE_URL = "https://aptrun.com";

/**
 * Resolves a validated HTTPS/HTTP origin for canonical URLs, OpenGraph,
 * sitemap.xml, robots.txt, and JSON-LD structured data. Falls back to the
 * canonical brand origin (`https://aptrun.com`) so static exports never
 * ship broken relative canonicals or omit schema URLs when built without env vars.
 */
export function resolveSiteUrl(raw?: string | null): string {
  const candidate =
    (raw ?? "").trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : "") ||
    DEFAULT_SITE_URL;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return DEFAULT_SITE_URL;
    }
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const BRAND_SOCIAL_URLS = [
  "https://www.linkedin.com/company/mellow-vault/posts/",
  "https://www.instagram.com/mellowvaultofficial/",
  "https://www.youtube.com/@mellowvaultofficial",
  "https://www.facebook.com/p/Mellow-Vault-61581114806433/",
] as const;

export const PRIVATE_DISALLOW_PATHS = [
  "/admin",
  "/admin/",
  "/superadmin",
  "/superadmin/",
  "/coordinator",
  "/coordinator/",
  "/dashboard",
  "/dashboard/",
  "/aptrun-staff",
  "/aptrun-staff/",
  "/mellow-internal",
  "/mellow-internal/",
  "/marketing",
  "/marketing/",
  "/settings",
  "/notifications",
  "/arena",
  "/arena/",
  "/api/",
] as const;

export const NOINDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export interface PublicPageMetaOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
}

/**
 * Builds consistent canonical, OpenGraph, Twitter, and robot directives for
 * every public page so Google and social crawlers receive page-specific titles
 * and absolute URLs rather than falling back to root defaults.
 */
export function buildPublicMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
}: PublicPageMetaOptions): Metadata {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${SITE_URL}${cleanPath === "/" ? "" : cleanPath}`;

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: cleanPath,
    },
    robots: noIndex
      ? NOINDEX_METADATA.robots
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-snippet": -1,
            "max-image-preview": "large",
            "max-video-preview": -1,
          },
        },
    openGraph: {
      title,
      description,
      url: fullUrl,
      siteName: "AptRun",
      type: "website",
      locale: "en_IN",
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: "AptRun — The Placement Sandbox for Colleges",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/twitter-image.png"],
    },
  };
}

/**
 * Safely serializes JSON-LD payloads for inline `<script type="application/ld+json">`
 * injection, escaping `<`, `>`, `&`, and Unicode line/paragraph separators so
 * dynamic data can never terminate the script element or break JS parsers.
 */
export function safeJsonLd(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildBreadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === "/" ? "" : item.path}`,
    })),
  };
}

export function buildWebPageSchema({
  name,
  description,
  path,
  breadcrumbs,
}: {
  name: string;
  description: string;
  path: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
}) {
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const schemas: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name,
      description,
      url,
      inLanguage: "en-IN",
      isPartOf: {
        "@type": "WebSite",
        name: "AptRun",
        url: SITE_URL,
      },
    },
  ];

  if (breadcrumbs && breadcrumbs.length > 0) {
    schemas.push(buildBreadcrumbSchema(breadcrumbs));
  }

  return schemas;
}
