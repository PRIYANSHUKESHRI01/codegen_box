import { buildPublicMetadata } from "@/lib/seo";

export const metadata = buildPublicMetadata({
  title: "Sign In — AptRun Portal for Students, Colleges & Recruiters",
  description:
    "Sign in to your AptRun account for student placement prep, coding practice, AI interviews, college placement cell drives, and recruiter screening.",
  path: "/login",
  keywords: ["AptRun login", "AptRun sign in", "AptRun student login", "AptRun TPO login"],
});

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
