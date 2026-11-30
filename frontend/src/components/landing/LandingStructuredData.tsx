"use client";

import { MELLOW_VAULT_SITE, buildFaqs } from "@/data/landing";
import { BRAND_SOCIAL_URLS, SITE_URL, safeJsonLd } from "@/lib/seo";
import { useLandingFacts } from "@/lib/useLandingData";

/**
 * Rich JSON-LD graph published on `/`:
 * - Organization (name, alternateName, canonical url, logo, official social links, legal parent entity)
 * - WebSite (entity anchor for sitelinks)
 * - SoftwareApplication (placement + coding + AI interview platform metadata)
 * - FAQPage (word-for-word aligned with the live FAQ answers on the page)
 */
export function LandingStructuredData() {
  const faqs = buildFaqs(useLandingFacts());

  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "AptRun",
      alternateName: ["AptRun Placement Sandbox", "AptRun by Mellow Vault"],
      url: SITE_URL,
      logo: `${SITE_URL}/brand/icon-512.png`,
      description:
        "AptRun is the placement platform for colleges and students: campus drives, coding practice arena, proctored assessments, AI mock interviews, weekly contest rewards and a direct path to employers on Mellow Vault.",
      parentOrganization: {
        "@type": "Organization",
        name: "Mellow Vault (Prayukti Development Private Limited)",
        url: MELLOW_VAULT_SITE,
      },
      email: "support@mellowvault.com",
      sameAs: [...BRAND_SOCIAL_URLS],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "AptRun",
      alternateName: "AptRun — The Placement Sandbox for Colleges",
      url: SITE_URL,
      inLanguage: "en-IN",
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "AptRun",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, Windows",
      url: SITE_URL,
      description:
        "All-in-one campus placement management, coding arena, proctored online exams, and AI voice interview readiness platform.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        description: "Free plan available for students; tailored plans for college placement cells.",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
