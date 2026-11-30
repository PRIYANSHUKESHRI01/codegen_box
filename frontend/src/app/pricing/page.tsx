import { PricingPageClient } from "@/components/pricing/PricingPageClient";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "Pricing — AptRun Plans for Students & Colleges";
const DESCRIPTION =
  "Simple, transparent pricing for individual students preparing for placements and for colleges running campus-wide placement drives on AptRun.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/pricing",
  keywords: ["AptRun pricing", "AptRun plans", "college placement platform pricing"],
});

export default function PricingPage() {
  return (
    <>
      <PricingPageClient />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/pricing",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ],
        })}
      />
    </>
  );
}
