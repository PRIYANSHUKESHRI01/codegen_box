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
    <div className="p-4 rounded-panel bg-surface border border-border-subtle shadow-subtle flex flex-col justify-between hover:border-accent-primary/30 transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-2xs font-semibold text-text-muted uppercase tracking-wider">{label}</span>
        <div className={`w-7 h-7 rounded-control flex items-center justify-center ${accent}`}>
          <Icon className="w-3.5 h-3.5" />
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
  { label: "TPO Live Activity", href: "/admin?view=mellow&tab=tpo_activity", icon: Building2, anyPerms: ["sa_tpo_activity"] },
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
        <section className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-status-warning" />
            <h2 className="text-sm font-bold text-primary">Colleges Renewing Soon</h2>
          </div>
          {overview.colleges_renewing_soon.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-status-success py-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>No college subscriptions expire within the next 2 weeks.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {overview.colleges_renewing_soon.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-control bg-elevated/60 border border-border-subtle text-xs">
                  <span className="font-semibold text-primary">{c.name}</span>
                  <span className={c.days_remaining <= 3 ? "text-status-danger font-bold font-mono" : "text-status-warning font-bold font-mono"}>
                    {c.days_remaining}d left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary">Your Accessible Sections</h2>
          {visibleLinks.length === 0 ? (
            <p className="text-xs text-text-muted py-2">
              No operational or insight sections have been assigned to your account yet.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {visibleLinks.map((link) => {
                const Icon = link.icon;
                const canEdit = isSuperadmin || !user || link.anyPerms.some((p) => userCanEdit(user, p));
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-control bg-elevated/60 border border-border-subtle hover:border-accent-primary/40 hover:bg-surface-hover transition-all group"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-text-secondary group-hover:text-primary transition-colors min-w-0">
                      <Icon className="w-4 h-4 text-accent-primary shrink-0" />
                      <span className="truncate">{link.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {!isSuperadmin && user && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold",
                            canEdit
                              ? "bg-accent-primary/10 text-accent-primary"
                              : "bg-amber-500/10 text-amber-500"
                          )}
                        >
                          {canEdit ? <Pencil className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                          {canEdit ? "Read & Edit" : "Read Only"}
                        </span>
                      )}
                      <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-accent-primary group-hover:translate-x-0.5 transition-all" />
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
