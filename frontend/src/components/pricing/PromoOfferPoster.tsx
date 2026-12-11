"use client";

import Link from "next/link";
import { ArrowRight, Sparkles, Tag, TicketPercent } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatInr, hasDiscount, isRedeemable } from "@/lib/pricing";
import type { PublicPlan } from "@/types/pricing";

interface PromoOfferPosterProps {
  plans: PublicPlan[] | null | undefined;
  /** Optional click handler (e.g. on /pricing to jump straight to or select the featured plan card). */
  onSelectPlan?: (plan: PublicPlan) => void;
  /** Compact mode for the landing page card strip. */
  variant?: "banner" | "compact";
  className?: string;
}

/** Picks the most compelling active promotional campaign (capped discount or explicit poster title). */
export function featuredPromoPlan(plans: PublicPlan[] | null | undefined): PublicPlan | null {
  if (!plans || plans.length === 0) return null;
  const promos = plans.filter(
    (p) =>
      !p.contact_only &&
      !p.is_free &&
      (isRedeemable(p) || hasDiscount(p)) &&
      (Boolean(p.is_discount_capped) || Boolean(p.promo_title?.trim()))
  );
  if (promos.length === 0) return null;
  return promos.sort((a, b) => b.discount_percent - a.discount_percent || b.discount_amount - a.discount_amount)[0];
}

/**
 * Production-grade promotional offer poster for live plan discounts.
 * Highlights the headline percentage (e.g. "100% OFF") alongside any rupee cap
 * ("up to ₹2,000") and the real checkout total so marketing impact and checkout
 * transparency stay 100% aligned.
 */
export function PromoOfferPoster({ plans, onSelectPlan, variant = "banner", className }: PromoOfferPosterProps) {
  const plan = featuredPromoPlan(plans);
  if (!plan) return null;

  const freeOffer = isRedeemable(plan);
  const capped = Boolean(plan.is_discount_capped && plan.max_discount_amount);
  const headlineBadge = `${plan.discount_percent}% OFF`;
  const effectivePct =
    plan.effective_discount_percent ??
    (plan.list_price > 0 ? Math.round((plan.discount_amount / plan.list_price) * 100) : plan.discount_percent);
  const title = plan.promo_title?.trim() || (freeOffer ? "Limited-Time Free Unlock" : "Limited-Time Student Offer");

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "relative mb-4 overflow-hidden rounded-2xl border border-indigo-400/30 bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 p-4 text-white shadow-lg",
          className
        )}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/20 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 px-3 py-1.5 text-sm font-black tracking-tight text-slate-950 shadow">
              {headlineBadge}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">{title}</span>
                {capped && plan.max_discount_amount && (
                  <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-3xs font-semibold text-white/90">
                    Up to {formatInr(plan.max_discount_amount)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">
                {freeOffer
                  ? `${plan.name} free for a ${plan.term_unit ?? "year"} (worth ${formatInr(plan.list_price)})`
                  : `${plan.name} at ${formatInr(plan.sale_price)} / ${plan.term_unit ?? "year"} · Save ${formatInr(plan.discount_amount)}`}
              </p>
            </div>
          </div>
          <Link
            href="/pricing"
            className="inline-flex shrink-0 items-center gap-1 rounded-btn bg-white px-3 py-1.5 text-xs font-extrabold text-slate-950 transition-transform hover:scale-[1.02]"
          >
            Claim offer <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={`${title}: ${headlineBadge} on ${plan.name}`}
      className={cn(
        "relative mb-8 overflow-hidden rounded-panel border border-indigo-400/35 bg-gradient-to-br from-slate-950 via-[#15183a] to-[#0b1f2a] p-6 text-white shadow-[0_24px_70px_-24px_rgba(79,70,229,0.55)] sm:p-8",
        className
      )}
    >
      {/* Decorative glow & subtle grid */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-10 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "20px 20px" }}
      />

      <div className="relative grid items-center gap-6 lg:grid-cols-[1.35fr_0.9fr]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-1 text-3xs font-bold uppercase tracking-[0.12em] text-emerald-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {title}
            </span>
            {capped && plan.max_discount_amount && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-3xs font-bold uppercase tracking-wider text-amber-200">
                <Tag className="h-3 w-3" aria-hidden="true" />
                Up to {formatInr(plan.max_discount_amount)} off
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-5xl">
              {headlineBadge}
            </span>
            <span className="text-lg font-bold text-white/90 sm:text-2xl">
              on AptRun {plan.name}
            </span>
          </div>

          <p className="max-w-xl text-sm leading-relaxed text-slate-300">
            {freeOffer ? (
              <>
                Unlock the full <strong className="text-white">{plan.name}</strong> experience — Vault access, Hack Arena, Project Lab &amp; AI mock interviews — for{" "}
                <strong className="text-emerald-300">₹0</strong> (worth {formatInr(plan.list_price)}).
              </>
            ) : (
              <>
                Get <strong className="text-white">{formatInr(plan.discount_amount)} instant savings</strong> applied automatically at checkout — pay{" "}
                <strong className="font-mono text-emerald-300">{formatInr(plan.sale_price)}</strong>/{plan.term_unit ?? "year"} instead of{" "}
                <span className="line-through text-slate-400">{formatInr(plan.list_price)}</span>
                {capped ? ` (${effectivePct}% effective discount, capped at ${formatInr(plan.max_discount_amount ?? plan.discount_amount)})` : ""}.
              </>
            )}
          </p>
        </div>

        {/* Visual coupon / offer ticket */}
        <div className="relative rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 border-b border-dashed border-white/20 pb-3">
            <span className="inline-flex items-center gap-1.5 text-3xs font-bold uppercase tracking-[0.12em] text-slate-300">
              <TicketPercent className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              Auto-Applied Offer
            </span>
            <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-3xs font-bold text-emerald-300">
              Save {formatInr(plan.discount_amount)}
            </span>
          </div>

          <div className="mt-3.5 flex items-baseline justify-between gap-3">
            <div>
              <div className="font-mono text-xs text-slate-400 line-through">{formatInr(plan.list_price)}</div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-black tracking-tight text-white">
                  {freeOffer ? "Free" : formatInr(plan.sale_price)}
                </span>
                <span className="text-xs font-medium text-slate-300">/ {plan.term_unit ?? "year"}</span>
              </div>
            </div>

            {onSelectPlan ? (
              <button
                type="button"
                onClick={() => onSelectPlan(plan)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-btn bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.99]"
              >
                <span>{freeOffer ? "Claim Free" : "Grab Offer"}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/pricing"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-btn bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition-transform hover:scale-[1.02]"
              >
                <span>Grab Offer</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
