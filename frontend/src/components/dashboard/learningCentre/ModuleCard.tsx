"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { HpCard, HpIconTile, type HpTone } from "@/components/portal/kit";
import { MODULE_COLORS, type ModuleColor } from "@/types/learningCentre";

interface ModuleCardProps {
  href: string;
  icon: LucideIcon;
  color: ModuleColor;
  title: string;
  description: string;
  /** e.g. "12 passages" or "Best score 82%" — footer meta text, left side. */
  meta: string;
  /** 0-100, omitted entirely when there's nothing to show yet (a brand-new student). */
  progressPct?: number;
  badge?: string;
  featured?: boolean;
}

const COLOR_TO_TONE: Record<ModuleColor, HpTone> = {
  indigo: "indigo",
  emerald: "emerald",
  amber: "amber",
  sky: "sky",
  rose: "rose",
};

/** Upgraded spotlight + glassmorphic Learning Centre module tile. */
export function ModuleCard({ href, icon, color, title, description, meta, progressPct, badge, featured = false }: ModuleCardProps) {
  const tone = COLOR_TO_TONE[color];

  return (
    <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <Link href={href} className="block h-full focus-visible:outline-none">
        <HpCard interactive featured={featured} className="group flex h-full flex-col justify-between p-5 sm:p-6 space-y-4 lc-card-hover">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <HpIconTile
                icon={icon}
                tone={tone}
                size="lg"
                className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
              />
              {badge && (
                <span className={cn("rounded-full px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wide border", MODULE_COLORS[color])}>
                  {badge}
                </span>
              )}
            </div>

            <div>
              <h3 className="text-base font-extrabold text-primary group-hover:text-accent-primary transition-colors tracking-tight">
                {title}
              </h3>
              <p className="text-xs text-text-secondary mt-1.5 leading-relaxed line-clamp-3">{description}</p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2 text-2xs font-semibold text-text-muted">
              <span className="truncate">{meta}</span>
              <span className="inline-flex items-center gap-1 shrink-0">
                {progressPct !== undefined && (
                  <span className="font-mono text-3xs font-bold text-text-secondary tabular-nums">{progressPct}%</span>
                )}
                <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-accent-primary group-hover:translate-x-1 transition-all" />
              </span>
            </div>

            {progressPct !== undefined && (
              <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-700",
                    progressPct > 0 ? "bg-gradient-to-r from-indigo-500 to-cyan-500" : "bg-transparent"
                  )}
                  style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
                />
              </div>
            )}
          </div>
        </HpCard>
      </Link>
    </motion.div>
  );
}
