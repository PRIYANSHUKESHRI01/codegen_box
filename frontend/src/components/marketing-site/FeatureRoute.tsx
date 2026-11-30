import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { FeaturePage } from "@/components/marketing-site/FeaturePage";
import { StructuredData } from "@/components/seo/StructuredData";
import { getFeaturePage } from "@/data/featurePages";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

/**
 * Shared body of every /features/<slug> route. Each route is its own tiny
 * static folder (app/features/<slug>/page.tsx) rather than one [slug] dynamic
 * route: the app ships as a static export, and the project already converted
 * its dynamic routes to plain static pages for that (see next.config.mjs).
 * A [slug] route also failed in `next dev` under `output: "export"`.
 */
export function featureMetadata(slug: string): Metadata {
  const page = getFeaturePage(slug);
  if (!page) return {};
  return buildPublicMetadata({
    title: `${page.title} — AptRun`,
    description: page.tagline,
    path: `/features/${page.slug}`,
    keywords: ["AptRun", page.title, page.label, "campus placement software", "Mellow Vault"],
  });
}

export function FeatureRoute({ slug }: { slug: string }) {
  const page = getFeaturePage(slug);
  if (!page) notFound();

  return (
    <MarketingShell>
      <FeaturePage page={page} />
      <StructuredData
        data={buildWebPageSchema({
          name: `${page.title} — AptRun`,
          description: page.tagline,
          path: `/features/${page.slug}`,
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: page.label, path: `/features/${page.slug}` },
          ],
        })}
      />
    </MarketingShell>
  );
}
