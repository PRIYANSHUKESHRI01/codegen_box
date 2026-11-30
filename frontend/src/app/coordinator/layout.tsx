import { NOINDEX_METADATA } from "@/lib/seo";

export const metadata = NOINDEX_METADATA;

export default function CoordinatorRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
