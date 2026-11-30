import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { RecruitersPageContent } from "@/components/marketing-site/RecruitersPage";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "AptRun for Recruiters — Verified Campus Hiring";
const DESCRIPTION =
  "Post openings, reach partner campuses, screen with proctored assessments and AI interviews, and hire from Mellow Vault.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/recruiters",
  keywords: ["AptRun recruiters", "campus hiring platform", "hire freshers India", "proctored technical hiring"],
});

export default function RecruitersPage() {
  return (
    <MarketingShell>
      <RecruitersPageContent />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/recruiters",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "For Recruiters", path: "/recruiters" },
          ],
        })}
      />
    </MarketingShell>
  );
}
