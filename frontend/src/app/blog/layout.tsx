import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Blog — Campus Placements, DSA & Core Engineering Guides",
  description:
    "Actionable campus placement roadmaps, DSA problem-solving strategies, core engineering interview guides, and TPO playbooks from AptRun.",
  path: "/blog",
  keywords: [
    "campus placement blog",
    "engineering interview preparation",
    "TPO placement playbook",
    "DSA coding roadmap",
    "core engineering prep",
    "AptRun blog",
  ],
});

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
