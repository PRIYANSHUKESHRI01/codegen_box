import { Suspense } from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { VerifyPortal } from "@/components/verify/VerifyPortal";
import { FestivalOverlay } from "@/components/festivals/FestivalOverlay";

export const metadata: Metadata = {
  title: "Verify Certificate & Credential | AptRun",
  description: "Verify any AptRun Certificate ID (APTCERT...) or unique AptRun User ID (APTUSR...) instantly.",
};

export default function VerifyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-primary">
      <Navbar />
      <FestivalOverlay />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl px-4 py-16">
              <div className="h-48 animate-pulse rounded-panel border border-border-subtle bg-surface" />
            </div>
          }
        >
          <VerifyPortal />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
