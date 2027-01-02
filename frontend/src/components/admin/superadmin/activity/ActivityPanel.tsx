"use client";

import { useEffect, useState } from "react";
import { Activity, Building2, DoorOpen, Eye, Grid3x3, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { BounceDropoffPanel } from "./BounceDropoffPanel";
import { CollegeDetail } from "./CollegeDetail";
import { CollegesPanel } from "./CollegesPanel";
import { LivePanel } from "./LivePanel";
import { PatternsPanel } from "./PatternsPanel";
import { PersonDrawer } from "./PersonDrawer";
import { SignInsPanel } from "./SignInsPanel";

type View = "live" | "dropoff" | "colleges" | "signins" | "patterns";

const VIEWS: { id: View; label: string; icon: typeof Activity; tpoAllowed?: boolean }[] = [
  { id: "live", label: "Live now", icon: Activity, tpoAllowed: true },
  { id: "dropoff", label: "Bounce & drop-off", icon: DoorOpen },
  { id: "colleges", label: "Colleges & logins", icon: Building2, tpoAllowed: true },
  { id: "signins", label: "Sign-in log", icon: LogIn, tpoAllowed: true },
  { id: "patterns", label: "Usage patterns", icon: Grid3x3 },
];

const TPO_VIEWS: { id: View; label: string; icon: typeof Activity }[] = [
  { id: "colleges", label: "Colleges & Activity", icon: Building2 },
  { id: "live", label: "Live now", icon: Activity },
  { id: "signins", label: "Sign-in log", icon: LogIn },
];

/**
 * Superadmin -> Live Activity. One place to answer: who is on AptRun right now, how many came today / this week / this month, did the
 * college we gave a demo login to ever open it, did they set a password, and what did they do after — down to the screen, the time on
 * it and how far they scrolled. Read-only; the numbers come from what each signed-in browser reports (lib/activityTracker) and from the
 * sign-in log. A college (or a person) can be opened from anywhere on this tab, and from the Overview's attention list.
 */
export function ActivityPanel({
  initialCollegeId = null,
  readOnly = false,
  tpoOnly = false,
  collegeScoped = false,
  onCollegeChange,
}: {
  initialCollegeId?: number | null;
  readOnly?: boolean;
  tpoOnly?: boolean;
  collegeScoped?: boolean;
  onCollegeChange?: (id: number | null) => void;
}) {
  const limitedScope = tpoOnly || collegeScoped;
  const [view, setView] = useState<View>(initialCollegeId || limitedScope ? "colleges" : "live");
  const [collegeId, setCollegeId] = useState<number | null>(initialCollegeId);
  const [personId, setPersonId] = useState<number | null>(null);

  useEffect(() => {
    setCollegeId(initialCollegeId ?? null);
    if (initialCollegeId) setView("colleges");
  }, [initialCollegeId]);

  const visibleViews = limitedScope ? TPO_VIEWS : VIEWS;

  const openCollege = (id: number) => {
    setCollegeId(id);
    setView("colleges");
    setPersonId(null);
    onCollegeChange?.(id);
  };

  const closeCollege = () => {
    setCollegeId(null);
    onCollegeChange?.(null);
  };

  return (
    <div className="min-w-0 space-y-5">
      {limitedScope && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-indigo-500/25 bg-indigo-500/[0.06] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-primary">
            <Eye className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>{collegeScoped && !tpoOnly ? "College Live Activity & Adoption Tracker" : "College & TPO Activity Tracker"}</span>
            <span className="hidden sm:inline font-normal text-text-muted">
              {collegeScoped && !tpoOnly
                ? "· Password setup, pages & scroll depth, CSV student imports, and live logins"
                : "· Adoption, TPO logins, student activation & follow-ups"}
            </span>
          </div>
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-amber-500">
            Read-Only Scope
          </span>
        </div>
      )}

      <div role="tablist" aria-label="Live activity views" className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-control border border-border-subtle bg-elevated p-1">
        {visibleViews.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => {
              setView(v.id);
              if (v.id !== "colleges") {
                closeCollege();
              }
            }}
            className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-control px-3 py-1.5 text-2xs font-bold transition-colors", view === v.id ? "bg-accent-primary text-white shadow-subtle" : "text-text-secondary hover:text-primary")}
          >
            <v.icon className="h-3.5 w-3.5" aria-hidden /> {v.label}
          </button>
        ))}
      </div>

      {view === "live" && <LivePanel onOpenPerson={setPersonId} onOpenCollege={openCollege} tpoOnly={tpoOnly} collegeScoped={collegeScoped} />}
      {!limitedScope && view === "dropoff" && <BounceDropoffPanel />}
      {view === "colleges" && (collegeId ? <CollegeDetail collegeId={collegeId} onBack={closeCollege} onOpenPerson={setPersonId} readOnly={readOnly || limitedScope} peopleRoleLock={tpoOnly ? "college_staff" : null} /> : <CollegesPanel onOpenCollege={openCollege} readOnly={readOnly || limitedScope} />)}
      {view === "signins" && <SignInsPanel onOpenPerson={setPersonId} onOpenCollege={openCollege} />}
      {!limitedScope && view === "patterns" && <PatternsPanel />}

      {personId !== null && <PersonDrawer userId={personId} onClose={() => setPersonId(null)} />}
    </div>
  );
}
