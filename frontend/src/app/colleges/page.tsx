import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { CollegesPageContent } from "@/components/marketing-site/CollegesPage";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "AptRun for Colleges — Placement Cell Command Center";
const DESCRIPTION =
  "Run campus drives, onboard a batch from one CSV, prepare every student with proctored assessments and AI interviews, and report readiness to management.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/colleges",
  keywords: ["AptRun for Colleges", "TPO placement software", "campus placement drive management", "college assessment sandbox"],
});

export default function CollegesPage() {
  return (
    <MarketingShell scrollMotion={false}>
      <CollegesPageContent />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/colleges",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "For Colleges", path: "/colleges" },
          ],
        })}
      />
    </MarketingShell>
  );
}
