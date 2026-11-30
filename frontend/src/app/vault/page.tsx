import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { VaultPageContent } from "@/components/marketing-site/VaultPage";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "Mellow Vault — Get Found by Employers | AptRun";
const DESCRIPTION =
  "Mellow Vault is where employers already hire. Build one AptRun readiness score, pass the Vault AI Interview, and employers can discover your verified profile.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/vault",
  keywords: ["Mellow Vault", "AptRun Vault AI Interview", "verified engineering talent", "campus hiring marketplace"],
});

export default function VaultPage() {
  return (
    <MarketingShell scrollMotion={false}>
      <VaultPageContent />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/vault",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "Mellow Vault", path: "/vault" },
          ],
        })}
      />
    </MarketingShell>
  );
}
