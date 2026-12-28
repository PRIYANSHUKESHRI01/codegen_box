"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Headphones, Layers, Mic, Newspaper, Sparkles, SpellCheck2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavTab {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  matchPrefix?: string;
}

const TABS: NavTab[] = [
  { label: "Overview", href: "/dashboard/learning-centre", icon: Sparkles, exact: true },
  { label: "Study Lab", href: "/dashboard/learning-centre/studio", icon: Layers, matchPrefix: "/dashboard/learning-centre/studio" },
  { label: "Speaking", href: "/dashboard/learning-centre/speaking", icon: Mic, matchPrefix: "/dashboard/learning-centre/speaking" },
  { label: "Listening", href: "/dashboard/learning-centre/listening", icon: Headphones, matchPrefix: "/dashboard/learning-centre/listening" },
  { label: "Vocabulary", href: "/dashboard/learning-centre/vocabulary", icon: SpellCheck2, matchPrefix: "/dashboard/learning-centre/vocabulary" },
  { label: "Reading Hub", href: "/dashboard/articles", icon: Newspaper, matchPrefix: "/dashboard/articles" },
];

/** Unified lab switcher bar connecting every Learning Centre experience in one click. */
export function LearningCentreNav({ className }: { className?: string }) {
  const pathname = usePathname() ?? "";

  return (
    <nav
      aria-label="Learning Centre labs"
      className={cn(
        "flex items-center gap-1 overflow-x-auto rounded-2xl border border-border-subtle bg-surface/90 p-1.5 shadow-subtle backdrop-blur-md",
        className
      )}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href || pathname === `${tab.href}/`
          : pathname.startsWith(tab.matchPrefix ?? tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary",
              active ? "text-primary" : "text-text-secondary hover:text-primary"
            )}
          >
            {active && (
              <motion.span
                layoutId="lc-lab-nav-active"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-elevated ring-1 ring-accent-primary/25 shadow-subtle"
              />
            )}
            <Icon className={cn("relative z-10 h-3.5 w-3.5", active ? "text-accent-primary" : "text-text-muted")} aria-hidden="true" />
            <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
