import { buildPublicMetadata } from "@/lib/seo";

export const metadata = buildPublicMetadata({
  title: "Create Free Student Account — AptRun",
  description:
    "Join AptRun for free: practice coding problems, take AI mock interviews, compete in the nightly AptRun Daily Challenge, win weekly rewards, and unlock Mellow Vault.",
  path: "/signup",
  keywords: ["AptRun signup", "AptRun student registration", "free campus placement prep"],
});

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
