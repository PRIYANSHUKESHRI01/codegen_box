import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { buildPublicMetadata, NOINDEX_METADATA, PRIVATE_DISALLOW_PATHS, resolveSiteUrl, safeJsonLd } from "@/lib/seo";
import { FEATURE_PAGES } from "@/data/featurePages";

vi.mock("@/lib/useLandingData", () => ({
  useLandingFacts: () => ({ vaultBar: 60, dailyTime: "8 PM IST", weekResets: "Monday" }),
}));

import { LandingStructuredData } from "@/components/landing/LandingStructuredData";

describe("SEO & crawl security helpers", () => {
  it("resolves canonical SITE_URL safely and strips dangerous/malformed inputs", () => {
    expect(resolveSiteUrl(undefined)).toBe("https://aptrun.com");
    expect(resolveSiteUrl("javascript:alert(1)")).toBe("https://aptrun.com");
    expect(resolveSiteUrl("https://aptrun.com/")).toBe("https://aptrun.com");
    expect(resolveSiteUrl("https://staging.aptrun.com/some/path")).toBe("https://staging.aptrun.com");
  });

  it("escapes HTML/script-closing characters in JSON-LD output", () => {
    const raw = safeJsonLd({ name: "AptRun </script><script>alert(1)&test>" });
    expect(raw).not.toContain("</script>");
    expect(raw).not.toContain("<");
    expect(raw).not.toContain(">");
    expect(raw).not.toContain("&");
    expect(raw).toContain("\\u003c/script\\u003e");
  });

  it("emits all public + feature routes in sitemap and never exposes private app shells", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain("https://aptrun.com/");
    expect(urls).toContain("https://aptrun.com/colleges");
    expect(urls).toContain("https://aptrun.com/students");
    expect(urls).toContain("https://aptrun.com/vault");
    expect(urls).toContain("https://aptrun.com/pricing");
    for (const f of FEATURE_PAGES) {
      expect(urls).toContain(`https://aptrun.com/features/${f.slug}`);
    }

    for (const blocked of ["/admin", "/dashboard", "/superadmin", "/coordinator", "/aptrun-staff", "/mellow-internal", "/settings", "/marketing"]) {
      expect(urls.some((u) => u.includes(blocked))).toBe(false);
    }
  });

  it("disallows private & internal routes in robots.txt and points to sitemap.xml", () => {
    const cfg = robots();
    const rules = Array.isArray(cfg.rules) ? cfg.rules[0] : cfg.rules;
    expect(rules.disallow).toEqual([...PRIVATE_DISALLOW_PATHS]);
    expect(cfg.sitemap).toBe("https://aptrun.com/sitemap.xml");
    expect(NOINDEX_METADATA.robots).toMatchObject({ index: false, follow: false });
  });

  it("builds complete OpenGraph, Twitter, and canonical metadata for public pages", () => {
    const meta = buildPublicMetadata({
      title: "AptRun for Colleges",
      description: "Placement platform for colleges.",
      path: "/colleges",
    });

    expect(meta.alternates?.canonical).toBe("/colleges");
    expect(meta.openGraph?.url).toBe("https://aptrun.com/colleges");
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("renders Organization, WebSite, SoftwareApplication, and FAQPage JSON-LD with url and sameAs", () => {
    const { container } = render(<LandingStructuredData />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();

    const parsed = JSON.parse(script!.textContent!);
    const types = parsed.map((entry: { "@type": string }) => entry["@type"]);
    expect(types).toEqual(["Organization", "WebSite", "SoftwareApplication", "FAQPage"]);
    expect(parsed[0].url).toBe("https://aptrun.com");
    expect(parsed[0].logo).toBe("https://aptrun.com/brand/icon-512.png");
    expect(parsed[0].sameAs.length).toBeGreaterThanOrEqual(4);
  });
});
