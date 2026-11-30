import { MarketingShell } from "@/components/marketing-site/MarketingShell";
import { PageHero } from "@/components/marketing-site/PageHero";
import { ContactOptions } from "@/components/marketing-site/ContactOptions";
import { StructuredData } from "@/components/seo/StructuredData";
import { buildPublicMetadata, buildWebPageSchema } from "@/lib/seo";

const TITLE = "Contact AptRun — Book a College Demo or Partner with Us";
const DESCRIPTION = "Book a demo for your college placement cell, talk to us about campus hiring, or get started on AptRun as a student.";

export const metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/contact",
  keywords: ["Contact AptRun", "Book AptRun demo", "Mellow Vault support"],
});

export default function ContactPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Contact"
        title="Let's talk about"
        highlight="your placement season"
        description="Tell us who you are and we will point you to the right place, and a real person will reply."
      />
      <ContactOptions />
      <StructuredData
        data={buildWebPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/contact",
          breadcrumbs: [
            { name: "AptRun", path: "/" },
            { name: "Contact", path: "/contact" },
          ],
        })}
      />
    </MarketingShell>
  );
}
