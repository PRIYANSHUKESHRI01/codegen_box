import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { StudentsPageContent } from "@/components/marketing-site/StudentsPage";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "AptRun for Students — Placement Prep, Coding & AI Interviews";
const DESCRIPTION =
  "A personal learning centre, company prep packs, a real coding judge and AI interviews — built around your campus drives. Free for every student.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/students",
  keywords: ["AptRun for Students", "campus placement preparation", "AI mock interview", "coding practice arena"],
});

export default function StudentsPage() {
  return (
    <MarketingShell scrollMotion={false}>
      <StudentsPageContent />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/students",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "For Students", path: "/students" },
          ],
        })}
      />
    </MarketingShell>
  );
}
