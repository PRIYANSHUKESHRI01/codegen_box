import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { RewardsPageContent } from "@/components/marketing-site/RewardsPage";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "Weekly Rewards — Top the Leaderboard, Win Vouchers | AptRun";
const DESCRIPTION =
  "Compete in the nightly AptRun Daily Challenge and climb the weekly leaderboard. The top students win gift vouchers from brands they already use. Free for every student.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/rewards",
  keywords: ["AptRun Daily Challenge", "AptRun weekly rewards", "coding contest prizes for students"],
});

export default function RewardsPage() {
  return (
    <MarketingShell scrollMotion={false}>
      <RewardsPageContent />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/rewards",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "Weekly Rewards", path: "/rewards" },
          ],
        })}
      />
    </MarketingShell>
  );
}
