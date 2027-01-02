"use client";

import Link from "next/link";
import {
  Building2,
  Users2,
  Briefcase,
  Swords,
  FileCode2,
  Activity,
  UserPlus,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Mic,
  Brain,
  CircuitBoard,
  FlaskConical,
  GraduationCap,
  Rocket,
  Newspaper,
  BookOpen,
  Award,
  UserSearch,
  BarChart3,
  Lock,
  Pencil,
} from "lucide-react";
import { useAdminOverviewCounts } from "@/lib/useAdminOverviewCounts";
import { userCanEdit, userHasPermission, type AuthUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

function KpiCard({
  label,
  value,
  icon: Icon,
  accent,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  sub?: string;
}) {
  return (
    <div className="group relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-surface via-surface to-indigo-500/[0.04] border border-border-subtle shadow-[0_10px_28px_-16px_rgba(15,23,42,0.14)] flex flex-col justify-between transition-all duration-300 ease-out hover:-translate-y-1 hover:border-indigo-500/40 hover:shadow-[0_18px_36px_-14px_rgba(79,70,229,0.26)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-500/60 via-violet-500/60 to-cyan-500/60 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <div className="flex items-center justify-between">
        <span className="text-2xs font-bold text-text-muted uppercase tracking-wider">{label}</span>
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-xs transition-transform duration-300 group-hover:scale-110 ${accent}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-2xl font-black text-primary tracking-tight font-mono">{value}</div>
        {sub && <div className="text-2xs text-text-muted mt-1 font-medium">{sub}</div>}
      </div>
    </div>
  );
}

interface QuickLinkDef {
  label: string;
  href: string;
  icon: typeof Building2;
  anyPerms: string[];
}

const QUICK_LINKS: QuickLinkDef[] = [
  { label: "Partner Colleges & TPOs", href: "/admin?view=mellow&tab=colleges", icon: Building2, anyPerms: ["colleges"] },
  { label: "Platform Users", href: "/admin?view=mellow&tab=users", icon: Users2, anyPerms: ["platform_users"] },
  { label: "Problem Bank", href: "/admin?view=mellow&tab=problems", icon: FileCode2, anyPerms: ["problem_bank"] },
  { label: "Placement Drives", href: "/admin/placements", icon: Briefcase, anyPerms: ["placements"] },
  { label: "Contests", href: "/admin/contests", icon: Swords, anyPerms: ["contests"] },
  { label: "AI Interviews", href: "/admin/interviews", icon: Mic, anyPerms: ["interviews"] },
  { label: "Soft Skills", href: "/admin/soft-skills", icon: Brain, anyPerms: ["soft_skills"] },
  { label: "Domain Prep", href: "/admin/core-prep", icon: CircuitBoard, anyPerms: ["core_prep"] },
  { label: "Project Lab", href: "/admin/projects", icon: FlaskConical, anyPerms: ["project_lab"] },
  { label: "Hackathons", href: "/admin/hackathons", icon: Rocket, anyPerms: ["hackathons"] },
  { label: "Articles", href: "/admin/articles", icon: Newspaper, anyPerms: ["articles"] },
  { label: "Blog Studio", href: "/admin/blog", icon: BookOpen, anyPerms: ["blog", "blog_publish"] },
  { label: "Vault", href: "/admin/vault", icon: Award, anyPerms: ["vault"] },
  { label: "My Customers", href: "/admin/customers", icon: UserSearch, anyPerms: ["customers"] },
  { label: "Data & Usage Graphs", href: "/admin?view=mellow&tab=platform_usage", icon: BarChart3, anyPerms: ["sa_analytics"] },
  { label: "College & TPO Live Activity", href: "/admin?view=mellow&tab=tpo_activity", icon: Building2, anyPerms: ["sa_tpo_activity", "colleges"] },
  { label: "College Students Live Activity", href: "/admin?view=mellow&tab=college_students_activity", icon: GraduationCap, anyPerms: ["sa_college_students_activity", "colleges"] },
  { label: "Campus Drive Studio", href: "/admin?view=mellow&tab=campus_drives", icon: Award, anyPerms: ["sa_campus_drives"] },
];

/**
 * Mellow Ops' front door — every figure comes from GET /admin/overview, and
 * Quick Access only lists sections the signed-in employee is actually permitted to open,
 * with a clear Read Only / Read & Edit indicator per section.
 */
export function OpsOverviewPanel({ user, isSuperadmin = false }: { user?: AuthUser | null; isSuperadmin?: boolean }) {
  const { overview, loading } = useAdminOverviewCounts();

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs text-text-muted rounded-panel bg-surface border border-border-subtle">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading platform overview...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="p-6 rounded-panel bg-status-danger/10 border border-status-danger/25 text-xs text-status-danger">
        Failed to load the platform overview.
      </div>
    );
  }

  const { segments } = overview;

  const visibleLinks = QUICK_LINKS.filter((link) => {
    if (isSuperadmin || !user) return true;
    return link.anyPerms.some((p) => userHasPermission(user, p));
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <KpiCard label="Partner Colleges" value={segments.colleges.toLocaleString()} icon={Building2} accent="bg-accent-secondary/10 text-accent-secondary" />
        <KpiCard label="Platform Users" value={segments.platform_users.toLocaleString()} icon={Users2} accent="bg-emerald-500/10 text-emerald-500" />
        <KpiCard label="Companies" value={segments.companies.toLocaleString()} icon={Briefcase} accent="bg-accent-primary/10 text-accent-primary" />
        <KpiCard label="Contests" value={segments.contests.toLocaleString()} icon={Swords} accent="bg-amber-500/10 text-amber-500" />
        <KpiCard label="Placement Drives" value={segments.placement_drives.toLocaleString()} icon={Briefcase} accent="bg-cyan-500/10 text-cyan-400" />
        <KpiCard label="Problems in Catalog" value={segments.problems.toLocaleString()} icon={FileCode2} accent="bg-indigo-500/10 text-indigo-400" />
        <KpiCard
          label="Submissions Today"
          value={overview.submissions_today.toLocaleString()}
          icon={Activity}
          accent="bg-status-success/10 text-status-success"
          sub="Real judge submissions, today"
        />
        <KpiCard
          label="Signups (7d)"
          value={`+${overview.signups_last_7_days.toLocaleString()}`}
          icon={UserPlus}
          accent="bg-rose-500/10 text-rose-400"
          sub="New platform user accounts"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-2xl bg-gradient-to-br from-surface via-surface to-amber-500/[0.03] border border-border-subtle shadow-[0_12px_30px_-16px_rgba(15,23,42,0.12)] space-y-3 transition-all duration-300 hover:border-amber-500/30 hover:shadow-[0_16px_38px_-16px_rgba(245,158,11,0.18)]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-status-warning" />
            <h2 className="text-sm font-extrabold text-primary">Colleges Renewing Soon</h2>
          </div>
          {overview.colleges_renewing_soon.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-status-success py-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>No college subscriptions expire within the next 2 weeks.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {overview.colleges_renewing_soon.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-xl bg-elevated/60 border border-border-subtle text-xs transition-all duration-200 hover:border-amber-500/30 hover:bg-surface-hover">
                  <span className="font-semibold text-primary">{c.name}</span>
                  <span className={c.days_remaining <= 3 ? "text-status-danger font-bold font-mono" : "text-status-warning font-bold font-mono"}>
                    {c.days_remaining}d left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-gradient-to-br from-surface via-surface to-indigo-500/[0.04] border border-border-subtle shadow-[0_12px_30px_-16px_rgba(15,23,42,0.12)] space-y-3 transition-all duration-300 hover:border-indigo-500/30 hover:shadow-[0_16px_38px_-16px_rgba(79,70,229,0.2)]">
          <h2 className="text-sm font-extrabold text-primary">Your Accessible Sections</h2>
          {visibleLinks.length === 0 ? (
            <p className="text-xs text-text-muted py-2">
              No operational or insight sections have been assigned to your account yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {visibleLinks.map((link) => {
                const Icon = link.icon;
                const canEdit = isSuperadmin || !user || link.anyPerms.some((p) => userCanEdit(user, p));
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-elevated/60 border border-border-subtle hover:-translate-y-0.5 hover:border-indigo-500/45 hover:bg-surface-hover hover:shadow-sm transition-all duration-200 group"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-text-secondary group-hover:text-primary transition-colors min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500 transition-transform duration-200 group-hover:scale-105">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{link.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {!isSuperadmin && user && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold",
                            canEdit
                              ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                              : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          )}
                        >
                          {canEdit ? <Pencil className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                          {canEdit ? "Read & Edit" : "Read Only"}
                        </span>
                      )}
                      <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-indigo-500 group-hover:translate-x-1 transition-all duration-200" />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
