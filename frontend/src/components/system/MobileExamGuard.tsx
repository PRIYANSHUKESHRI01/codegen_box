"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Check, Copy, Laptop, ShieldCheck, Smartphone, X } from "lucide-react";
import { useMobilePhoneGuard } from "@/lib/device/largerScreen";
import { useAuth } from "@/lib/AuthContext";

const BLOCKED_MOBILE_EXAM_PREFIXES = [
  "/dashboard/drives",
  "/dashboard/contests",
  "/dashboard/vault-interviews",
  "/dashboard/assessments",
  "/dashboard/interviews/session",
  "/dashboard/interviews/view",
  "/dashboard/soft-skills/session",
  "/dashboard/soft-skills/view",
  "/dashboard/voice-verification",
  "/dashboard/merchant-navy/session",
  "/dashboard/merchant-navy/exam",
];

export function isDesktopOnlyExamRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return BLOCKED_MOBILE_EXAM_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function blockedFeatureLabel(pathname: string): string {
  if (pathname.startsWith("/dashboard/drives")) return "Placement Drives";
  if (pathname.startsWith("/dashboard/contests")) return "Coding Contests";
  if (pathname.startsWith("/dashboard/vault-interviews")) return "Vault AI Interview";
  if (pathname.startsWith("/dashboard/assessments")) return "Proctored Assessments";
  if (pathname.startsWith("/dashboard/soft-skills")) return "Soft-Skills Assessment";
  if (pathname.startsWith("/dashboard/interviews")) return "AI Interview";
  if (pathname.startsWith("/dashboard/voice-verification")) return "Voice Verification";
  return "Proctored Exams & Tests";
}

/**
 * Strictly prevents attempting proctored exams, placement drives, contests, and Vault AI Interviews
 * from a mobile phone, showing a direct "Laptop or Desktop Required" popup while keeping
 * Practice Arena, Learning Centre, and all unproctored pages accessible on mobile.
 */
export function MobileExamGuard() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { checked, isMobilePhone } = useMobilePhoneGuard();
  const [copied, setCopied] = useState(false);

  // Only enforce on student exam/test routes (staff/admin/TPO can still inspect dashboards if needed)
  if (!checked || !isMobilePhone || !isDesktopOnlyExamRoute(pathname)) {
    return null;
  }
  if (user && user.role !== "user") {
    return null;
  }

  const featureName = blockedFeatureLabel(pathname ?? "");

  const handleCopyLink = async () => {
    if (typeof window === "undefined" || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Laptop or desktop required for exams"
      data-testid="mobile-exam-blocked-popup"
      className="fixed inset-0 z-[2147483640] flex items-center justify-center bg-slate-950/90 px-4 py-6 backdrop-blur-md"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border-strong bg-surface p-6 text-center shadow-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400"
        />

        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-3xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {featureName} · Laptop / Desktop Only
        </span>

        <div className="mt-5 flex items-center justify-center gap-3">
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-emerald-600 dark:text-emerald-300">
            <div className="relative">
              <Laptop className="h-6 w-6" aria-hidden="true" />
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
              </span>
            </div>
            <span className="text-[11px] font-bold">Laptop / PC</span>
          </div>

          <div className="flex flex-col items-center gap-1 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-rose-600 dark:text-rose-300">
            <div className="relative">
              <Smartphone className="h-6 w-6" aria-hidden="true" />
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white">
                <X className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
              </span>
            </div>
            <span className="text-[11px] font-bold">Mobile Phone</span>
          </div>
        </div>

        <h2 className="mt-5 text-lg font-extrabold tracking-tight text-primary">
          You Need a Laptop or Desktop
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">
          {featureName} cannot be attempted from a mobile phone. Please switch to a laptop or desktop computer to start this test. You can still use the <strong>Practice Arena</strong> and <strong>Learning Centre</strong> on your phone.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-btn bg-accent-primary px-4 py-2.5 text-xs font-bold text-white shadow-subtle hover:bg-accent-primary-hover"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? "Link Copied for Laptop!" : "Copy Link for Laptop"}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/dashboard/practice"
              className="inline-flex items-center justify-center gap-1 rounded-btn border border-border-subtle bg-elevated px-3 py-2 text-xs font-bold text-primary hover:bg-surface-hover"
            >
              Practice Arena
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-1 rounded-btn border border-border-subtle bg-elevated px-3 py-2 text-xs font-bold text-primary hover:bg-surface-hover"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
