"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import {
  initializeCookieConsent,
  isExamOrProctorRoute,
  loadCookiePolicyCategories,
  syncAuthenticatedConsent,
  useCookieConsent,
  type ConsentCategoryKey,
} from "@/lib/cookieConsent";
import { cn } from "@/lib/utils";

/**
 * Enterprise Cookie & Privacy Consent Manager:
 *  - Symmetrical GDPR/DPDP-compliant bottom banner ("Accept All", "Reject Non-Essential", "Customize")
 *  - Suppressed automatically inside live proctored exams & mobile QR camera rooms
 *  - Granular Preferences Center modal with cookie inventory & verifiable receipt ID
 *  - Syncs consent receipts across devices when signed in
 */
export function CookieConsentManager() {
  const pathname = usePathname();
  const { user, status } = useAuth();
  const consent = useCookieConsent();

  useEffect(() => {
    initializeCookieConsent();
    void loadCookiePolicyCategories();
  }, []);

  useEffect(() => {
    if (status === "ready" && user) {
      void syncAuthenticatedConsent(true);
    }
  }, [status, user]);

  const hideBanner = isExamOrProctorRoute(pathname);

  return (
    <>
      {consent.hydrated && consent.bannerVisible && !consent.modalOpen && !hideBanner && (
        <CookieConsentBanner
          gpcDetected={consent.state.gpcDetected}
          onAcceptAll={() => void consent.acceptAll("banner")}
          onRejectAll={() => void consent.rejectAll("banner")}
          onCustomize={consent.openPreferences}
        />
      )}

      {consent.modalOpen && <CookiePreferencesModal />}
    </>
  );
}

function CookieConsentBanner({
  gpcDetected,
  onAcceptAll,
  onRejectAll,
  onCustomize,
}: {
  gpcDetected: boolean;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onCustomize: () => void;
}) {
  return (
    <aside
      role="region"
      aria-label="Cookie and privacy consent"
      data-testid="cookie-consent-banner"
      className="fixed inset-x-3 bottom-3 z-[65] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[392px] pointer-events-none"
    >
      <div className="pointer-events-auto rounded-[14px] border border-[#E2E5F0] bg-white/[0.97] p-4 sm:p-[18px] text-[#12141F] shadow-[0_18px_40px_-12px_rgba(18,20,31,0.16),0_2px_8px_-2px_rgba(18,20,31,0.06)] backdrop-blur-md dark:border-white/[0.11] dark:bg-[#0E1117]/[0.96] dark:text-[#F8FAFC] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.75)]">
        {/* Minimal Editorial Header */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[#12141F] dark:text-[#F8FAFC]">
            Your privacy choices
          </h2>
          <button
            type="button"
            onClick={onCustomize}
            className="text-[12px] font-medium text-[#4F566C] underline decoration-[#D2D7E8] underline-offset-4 transition-colors hover:text-[#12141F] hover:decoration-[#12141F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/40 dark:text-slate-400 dark:decoration-slate-700 dark:hover:text-white dark:hover:decoration-white rounded-sm"
          >
            Customize
          </button>
        </div>

        {/* Concise Copy */}
        <p className="mt-2 text-[12.5px] leading-[1.55] text-[#383E54] dark:text-slate-300">
          We use essential cookies to keep AptRun secure, and optional cookies for analytics and personalization.{" "}
          <Link
            href="/privacy"
            className="font-medium text-[#12141F] underline decoration-[#D2D7E8] underline-offset-[3px] transition-colors hover:decoration-[#12141F] dark:text-white dark:decoration-slate-600 dark:hover:decoration-white"
          >
            Privacy Policy
          </Link>
        </p>

        {gpcDetected && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            Global Privacy Control signal respected
          </p>
        )}

        {/* Symmetrical 50/50 High-Contrast Monochrome Actions */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onRejectAll}
            className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#D2D7E8] bg-white px-3 text-[12.5px] font-medium text-[#12141F] transition-colors hover:bg-[#F4F6FB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/40 dark:border-white/[0.14] dark:bg-white/[0.04] dark:text-[#F1F5F9] dark:hover:bg-white/[0.09]"
          >
            Reject Non-Essential
          </button>
          <button
            type="button"
            onClick={onAcceptAll}
            className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#12141F] px-3 text-[12.5px] font-medium text-white shadow-[0_1px_2px_rgba(18,20,31,0.14)] transition-colors hover:bg-[#1E2336] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50 dark:bg-white dark:text-[#0E1117] dark:hover:bg-slate-200"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}

function CookiePreferencesModal() {
  const consent = useCookieConsent();
  const [draft, setDraft] = useState({
    functional: consent.state.preferences.functional,
    analytics: consent.state.preferences.analytics,
    marketing: consent.state.preferences.marketing,
  });
  const [expandedKey, setExpandedKey] = useState<ConsentCategoryKey | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  useEffect(() => {
    setDraft({
      functional: consent.state.preferences.functional,
      analytics: consent.state.preferences.analytics,
      marketing: consent.state.preferences.marketing,
    });
  }, [
    consent.state.preferences.functional,
    consent.state.preferences.analytics,
    consent.state.preferences.marketing,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") consent.closePreferences();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [consent]);

  const toggleCategory = (key: ConsentCategoryKey) => {
    if (key === "necessary") return;
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const copyReceipt = () => {
    if (!consent.state.receiptId || !navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(consent.state.receiptId).then(() => {
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 1800);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-prefs-title"
      data-testid="cookie-preferences-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={consent.closePreferences}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_28px_70px_-15px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#0D111A] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E8EAF2] px-5 py-4 sm:px-6 dark:border-white/[0.08]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="cookie-prefs-title" className="text-[15px] font-semibold tracking-[-0.015em] text-[#12141F] dark:text-white">
                Privacy &amp; Cookie Preferences
              </h2>
              <span className="rounded-md border border-[#E2E5F0] bg-[#F4F6FB] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#4F566C] dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400">
                v{consent.state.policyVersion}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4F566C] dark:text-slate-400">
              Choose which optional cookies AptRun can use. Non-essential categories remain off unless you opt in.
            </p>
          </div>

          <button
            type="button"
            onClick={consent.closePreferences}
            aria-label="Close privacy preferences"
            className="rounded-lg p-1.5 text-[#4F566C] transition hover:bg-[#F4F6FB] hover:text-[#12141F] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
          {consent.state.gpcDetected && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden />
              <span>
                <strong>Global Privacy Control (GPC)</strong> signal detected in your browser — optional tracking defaults to disabled unless you explicitly enable it here.
              </span>
            </div>
          )}

          {consent.categories.map((cat) => {
            const isExpanded = expandedKey === cat.key;
            const enabled = cat.required ? true : Boolean(draft[cat.key as Exclude<ConsentCategoryKey, "necessary">]);

            return (
              <div
                key={cat.key}
                className="rounded-xl border border-border-subtle bg-elevated/45 p-4 transition"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-primary">{cat.title}</h3>
                      {cat.required && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                          <Lock className="h-2.5 w-2.5" aria-hidden />
                          Always Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-text-secondary">{cat.description}</p>
                  </div>

                  {cat.required ? (
                    <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted border border-border-subtle">
                      Required
                    </span>
                  ) : (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle ${cat.title}`}
                      onClick={() => toggleCategory(cat.key)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary/60",
                        enabled
                          ? "border-accent-primary bg-accent-primary"
                          : "border-border-strong bg-surface"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform",
                          enabled ? "translate-x-5" : "translate-x-1"
                        )}
                      />
                    </button>
                  )}
                </div>

                {cat.cookies.length > 0 && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isExpanded ? null : cat.key)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-primary hover:underline"
                    >
                      <span>{isExpanded ? "Hide" : "View"} cookie details ({cat.cookies.length})</span>
                      <ChevronDown className={cn("h-3 w-3 transition-transform", isExpanded && "rotate-180")} />
                    </button>

                    {isExpanded && (
                      <div className="mt-2 overflow-hidden rounded-lg border border-border-subtle bg-surface">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-elevated text-text-muted">
                            <tr>
                              <th className="px-2.5 py-1.5 font-bold">Cookie / Storage</th>
                              <th className="px-2.5 py-1.5 font-bold">Provider</th>
                              <th className="px-2.5 py-1.5 font-bold">Retention</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-subtle">
                            {cat.cookies.map((c) => (
                              <tr key={c.name}>
                                <td className="px-2.5 py-2 align-top">
                                  <div className="font-mono font-bold text-primary">{c.name}</div>
                                  <div className="mt-0.5 text-text-muted">{c.purpose}</div>
                                </td>
                                <td className="px-2.5 py-2 align-top text-text-secondary whitespace-nowrap">{c.provider}</td>
                                <td className="px-2.5 py-2 align-top text-text-secondary whitespace-nowrap">{c.retention}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {consent.state.receiptId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-[11px] text-text-muted">
              <span className="font-mono">
                Consent Receipt: <strong className="text-primary">{consent.state.receiptId}</strong>
              </span>
              <button
                type="button"
                onClick={copyReceipt}
                className="font-bold text-accent-primary hover:underline"
              >
                {copiedReceipt ? "Copied!" : "Copy Receipt ID"}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAF2] bg-[#F8F9FD] px-5 py-3.5 sm:px-6 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <Link
            href="/privacy"
            onClick={consent.closePreferences}
            className="text-xs font-medium text-[#4F566C] underline decoration-[#D2D7E8] underline-offset-4 transition-colors hover:text-[#12141F] hover:decoration-[#12141F] dark:text-slate-400 dark:decoration-slate-700 dark:hover:text-white"
          >
            Privacy Policy
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void consent.rejectAll("preferences_modal")}
              className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#D2D7E8] bg-white px-3.5 text-xs font-medium text-[#12141F] transition-colors hover:bg-[#F4F6FB] dark:border-white/[0.14] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.09]"
            >
              Reject Non-Essential
            </button>
            <button
              type="button"
              onClick={() => void consent.saveCustom(draft, "preferences_modal")}
              className="inline-flex h-9 items-center justify-center rounded-[9px] border border-[#D2D7E8] bg-[#F2F4FB] px-4 text-xs font-medium text-[#12141F] transition-colors hover:bg-[#E8EAF2] dark:border-white/[0.14] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
            >
              Save Preferences
            </button>
            <button
              type="button"
              onClick={() => void consent.acceptAll("preferences_modal")}
              className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#12141F] px-4 text-xs font-medium text-white shadow-[0_1px_2px_rgba(18,20,31,0.14)] transition-colors hover:bg-[#1E2336] dark:bg-white dark:text-[#0E1117] dark:hover:bg-slate-200"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reusable privacy control card for Settings and the Privacy Policy page. */
export function CookiePrivacyCard({ className }: { className?: string }) {
  const consent = useCookieConsent();
  const activeCount = [
    true,
    consent.state.preferences.functional,
    consent.state.preferences.analytics,
    consent.state.preferences.marketing,
  ].filter(Boolean).length;

  return (
    <section
      data-testid="cookie-privacy-card"
      className={cn(
        "p-5 sm:p-6 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4",
        className
      )}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#4F46E5] shrink-0" aria-hidden />
          <h3 className="text-sm font-bold text-primary">Cookie &amp; Privacy Consent</h3>
          <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-bold text-text-secondary border border-border-subtle">
            {consent.decided ? `${activeCount}/4 categories enabled` : "Pending choice"}
          </span>
        </div>
        <p className="text-xs text-text-muted">
          Manage your optional functional, analytics, and personalization cookie settings or inspect your consent receipt.
        </p>
        {consent.state.receiptId && (
          <p className="text-[11px] font-mono text-text-muted truncate">
            Receipt: {consent.state.receiptId}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={consent.openPreferences}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-btn border border-border-strong bg-elevated px-4 py-2.5 text-xs font-bold text-primary transition hover:bg-surface-hover"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        Manage Cookie Preferences
      </button>
    </section>
  );
}
