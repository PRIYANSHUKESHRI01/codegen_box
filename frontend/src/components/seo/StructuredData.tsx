import { safeJsonLd } from "@/lib/seo";

/**
 * Server-safe JSON-LD emitter for public marketing and feature pages so structured
 * data is present immediately in static HTML before client hydration.
 */
export function StructuredData({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
