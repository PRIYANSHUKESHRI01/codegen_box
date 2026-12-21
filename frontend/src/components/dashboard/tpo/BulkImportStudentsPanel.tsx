"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Upload,
  Download,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  CloudUpload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/AuthContext";
import { branchName, DEFAULT_DEPARTMENT, departmentShort, disciplinesOfDepartment, useBranchCatalog } from "@/lib/branches";
import { DepartmentPicker, useCollegeDepartments } from "@/components/branches/DepartmentPicker";
import { YearPicker } from "@/components/dashboard/tpo/YearPicker";
import { BranchPicker } from "@/components/dashboard/tpo/BranchPicker";
import { yearName } from "@/lib/studyYear";
import { CredentialDeliveryTracker } from "./CredentialDeliveryTracker";
import { HP_TONES, HpButton, HpCard, HpIconTile, HpPill, HpSkeleton, hpEase, type HpTone } from "@/components/portal/kit";
import { HpFormError } from "@/components/portal/pipeline-kit";

interface BulkImportStudentsPanelProps {
  /** Omit for the TPO self-serve path (scoped to the caller's own college
   * server-side); pass an explicit college id for the Mellow-staff-assisted
   * path (a college that sent us their roster instead of uploading it
   * themselves). */
  collegeId?: number;
  collegeName: string;
  /**
   * "premium" is the College TPO portal treatment (kit card, drop zone,
   * animated progress). When omitted it follows the signed-in role — a TPO
   * gets premium; Mellow staff (PartnerCollegesPanel) keep the original look.
   */
  variant?: "default" | "premium";
  /** Fires automatically when an active import finishes so the caller's student roster refreshes. */
  onCompleted?: () => void;
}

const PREMIUM_STATUS: Record<ImportStatus, { tone: HpTone }> = {
  pending: { tone: "slate" },
  processing: { tone: "sky" },
  completed: { tone: "emerald" },
  completed_with_errors: { tone: "amber" },
  failed: { tone: "rose" },
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type ImportStatus = "pending" | "processing" | "completed" | "completed_with_errors" | "failed";

interface ImportError {
  row: number | null;
  email: string | null;
  error: string;
}

interface ApiStudentImport {
  id: number;
  original_filename: string;
  /** The department the whole file was imported under. */
  department_code?: string | null;
  /** The year of study the whole file was imported as (1-4); null when each row named its own. */
  study_year?: number | null;
  /** The branch code the whole file was imported under; null when each row named its own. */
  branch_code?: string | null;
  shift_department?: boolean;
  status: ImportStatus;
  total_rows: number;
  processed_rows: number;
  successful_rows: number;
  failed_rows: number;
  errors: ImportError[] | null;
  created_at: string;
  email_stats?: {
    tracked_users: number;
    sent: number;
    not_received: number;
    failed: number;
    activated: number;
    batch_pending: number;
  };
}

const STATUS_META: Record<ImportStatus, { label: string; icon: typeof Clock; className: string }> = {
  pending: { label: "Queued", icon: Clock, className: "bg-elevated text-text-muted" },
  processing: { label: "Processing", icon: Loader2, className: "bg-accent-primary/15 text-accent-primary" },
  completed: { label: "Completed", icon: CheckCircle2, className: "bg-status-success/15 text-status-success" },
  completed_with_errors: { label: "Completed (with errors)", icon: AlertTriangle, className: "bg-status-warning/15 text-status-warning" },
  failed: { label: "Failed", icon: XCircle, className: "bg-status-danger/15 text-status-danger" },
};

function basePath(collegeId?: number) {
  return collegeId ? `/admin/colleges/${collegeId}/students` : "/tpo/students";
}

/** The template download is a static, college-agnostic file, so — unlike
 * every other endpoint here — it's registered flat (`/admin/students/...`,
 * `/tpo/students/...`) with no `/colleges/{id}/` segment. Reusing
 * `basePath()` for it 404s in the Mellow-staff-assisted path. */
function templatePath(collegeId?: number) {
  return collegeId ? "/admin/students/import-template" : "/tpo/students/import-template";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Fast client-side header check for CSV/TXT files so missing required columns fail instantaneously before upload. */
async function validateCsvHeader(selectedFile: File, selectedYear: string): Promise<string | null> {
  const name = selectedFile.name.toLowerCase();
  if (!name.endsWith(".csv") && !name.endsWith(".txt")) return null;
  if (selectedFile.size === 0) return "The selected file is empty.";
  try {
    const sample = await selectedFile.slice(0, 8192).text();
    const firstLine = sample.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)[0] ?? "";
    if (!firstLine.trim()) return "The CSV file appears to be empty.";
    const delim = firstLine.includes(";") && !firstLine.includes(",") ? ";" : firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";
    const headers = firstLine
      .split(delim)
      .map((h) => h.replace(/^["']|["']$/g, "").trim().toLowerCase().replace(/[\s.\-/()%]+/g, "_").replace(/^_+|_+$/g, ""));
    const hasName = headers.some((h) => ["name", "full_name", "student_name"].includes(h));
    const hasEmail = headers.some((h) => ["email", "email_id", "email_address", "mail"].includes(h));
    const hasYear = headers.some((h) => ["year", "study_year", "year_of_study", "graduation_year", "passout_year", "passing_out_year", "batch_year"].includes(h));
    if (!hasName || !hasEmail) {
      return 'CSV must have "name" and "email" columns (plus "year" unless selected above). Download the 5-column template to check the format.';
    }
    if (!selectedYear && !hasYear) {
      return 'CSV must include a "year" column (1st, 2nd, 3rd or 4th year), or select the students\' Year above.';
    }
  } catch {
    // Fall back to server validation if browser File.text() isn't supported.
  }
  return null;
}

export function BulkImportStudentsPanel({ collegeId, collegeName, variant, onCompleted }: BulkImportStudentsPanelProps) {
  const { user } = useAuth();
  const catalog = useBranchCatalog();
  const premium = (variant ?? (user?.role === "admin_tpo" ? "premium" : "default")) === "premium";
  // Rosters are imported department -> year -> branch: the template, the branch list and the checks all follow what is chosen.
  const { departments } = useCollegeDepartments(collegeId);
  const [chosenDepartment, setChosenDepartment] = useState<string>("");
  const staffDepartmentOptions = useMemo(() => {
    if (!collegeId || !catalog?.departments?.length) return departments;
    const byCode = new Map(departments.map((d) => [d.code, d]));
    const allDepts = catalog.departments.map((d) => byCode.get(d.code) ?? { ...d, enabled: true, students: 0 });
    return [
      ...allDepts,
      {
        code: "auto",
        name: "Auto-detect from file",
        short: "From file",
        icon: "graduation-cap",
        accent: "sky",
        enabled: true,
        students: 0,
      },
    ];
  }, [collegeId, catalog, departments]);
  const department = chosenDepartment || (departments.length === 1 ? departments[0].code : "");
  const needsDepartment = departments.length > 1;
  // The year of study the whole file is for. Blank = the file names each student's year itself (a `year` column).
  const [year, setYear] = useState<string>("");
  // The branch code the whole file is for. Blank = the file names each student's branch itself (a `branch` column).
  const [branch, setBranch] = useState<string>("");
  // Staff-only: allow re-uploading a department CSV to shift existing students over from another department.
  const [shiftDepartment, setShiftDepartment] = useState(false);

  const effectiveDepartment = department && department !== "auto" ? department : DEFAULT_DEPARTMENT;
  const departmentBranches = useMemo(() => {
    if (!catalog) return [];
    if (department === "auto") return catalog.branches;
    const disciplineCodes = new Set(disciplinesOfDepartment(catalog, effectiveDepartment).map((d) => d.code));
    return catalog.branches.filter((b) => disciplineCodes.has(b.discipline));
  }, [catalog, department, effectiveDepartment]);

  // Clear branch selection if switching department invalidates it.
  useEffect(() => {
    if (branch && departmentBranches.length > 0 && !departmentBranches.some((b) => b.code === branch)) {
      setBranch("");
    }
  }, [branch, departmentBranches]);

  const handleSelectDepartment = (code: string) => {
    setChosenDepartment(code);
    setBranch("");
  };

  const selectedBranchObj = useMemo(() => departmentBranches.find((b) => b.code === branch) ?? null, [departmentBranches, branch]);

  const cohortSummary = useMemo(() => {
    const parts: string[] = [];
    if (department === "auto") {
      parts.push("Auto-detect from file");
    } else if (department) {
      parts.push(departmentShort(catalog, department) ?? department);
    } else if (needsDepartment) {
      parts.push("Choose department");
    }
    parts.push(year ? yearName(Number(year)) : "Year from file");
    parts.push(selectedBranchObj ? selectedBranchObj.name : "Branch from file");
    return parts.join(" · ");
  }, [catalog, department, needsDepartment, year, selectedBranchObj]);

  const [imports, setImports] = useState<ApiStudentImport[]>([]);
  const [loadingImports, setLoadingImports] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeImportId, setActiveImportId] = useState<number | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [expandedErrorsId, setExpandedErrorsId] = useState<number | null>(null);
  const [selectedImportForEmails, setSelectedImportForEmails] = useState<number | null>(null);
  const [trackerRefreshKey, setTrackerRefreshKey] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadImports = useCallback(async () => {
    try {
      const res = await api.get<{ imports: ApiStudentImport[] }>(`${basePath(collegeId)}/imports`);
      setImports(res.imports);
      return res.imports;
    } catch {
      return [];
    } finally {
      setLoadingImports(false);
    }
  }, [collegeId]);

  useEffect(() => {
    loadImports();
  }, [loadImports]);

  // Poll the active import until it leaves pending/processing, then stop —
  // this is the only network chatter this panel generates once an import
  // settles, so it's cheap to leave running while someone watches it work.
  useEffect(() => {
    if (!activeImportId) return;

    const poll = async () => {
      const list = await loadImports();
      const current = list.find((i) => i.id === activeImportId);
      if (current && (current.status === "completed" || current.status === "completed_with_errors" || current.status === "failed")) {
        if (pollRef.current) clearInterval(pollRef.current);
        setActiveImportId(null);
        if (current.status !== "failed") {
          setTrackerRefreshKey((k) => k + 1);
          onCompleted?.();
        }
      }
    };

    pollRef.current = setInterval(poll, 2000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [activeImportId, loadImports, onCompleted]);

  // Excel is the default: its template has a Branches sheet and a drop-down on the branch column, which
  // prevents the most common roster error (one branch typed six different ways) at the source.
  const handleDownloadTemplate = async (format: "xlsx" | "csv" = "xlsx") => {
    setDownloadingTemplate(true);
    setUploadError(null);
    try {
      const params = new URLSearchParams();
      if (format === "xlsx") params.set("format", "xlsx");
      if (department) {
        params.set("department", department);
        if (department === "auto") params.set("include_department", "1");
      }
      if (year) params.set("year", year);
      if (branch) params.set("branch", branch);
      const query = params.toString();
      const blob = await api.getFile(`${templatePath(collegeId)}${query ? `?${query}` : ""}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `student-import-template${department ? `-${department}` : ""}${year ? `-year-${year}` : ""}${branch ? `-${branch}` : ""}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setUploadError("Failed to download the template. Please try again.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileChange = (nextFile: File | null) => {
    setFile(nextFile);
    setUploadError(null);
  };

  const handleUpload = async () => {
    if (!file) return;
    if (needsDepartment && !department) {
      setUploadError("Choose the department these students belong to first.");
      return;
    }

    const csvIssue = await validateCsvHeader(file, year);
    if (csvIssue) {
      setUploadError(csvIssue);
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (department) formData.append("department", department);
      if (year) formData.append("year", year);
      if (branch) formData.append("branch", branch);
      if (collegeId && shiftDepartment) formData.append("shift_department", "1");
      const res = await api.postFormData<{ import: ApiStudentImport }>(`${basePath(collegeId)}/import`, formData);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setActiveImportId(res.import.id);
      await loadImports();
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : "Failed to start the import.");
    } finally {
      setUploading(false);
    }
  };

  const yearHint = year
    ? `Everyone in this file is filed under ${yearName(Number(year))}. A row that says a different year is skipped, so a mixed-up sheet can't slip through.`
    : "Import one year at a time, or leave this and put a year (1st, 2nd, 3rd, 4th) in each row of the sheet's Year column.";

  const branchHint = selectedBranchObj
    ? `Everyone in this file is filed under ${selectedBranchObj.name}. You can leave the branch column blank (or omit it); any row naming a different branch is skipped.`
    : "Pick a branch to apply it to every row automatically, or leave this on 'My file has a branch column' for a multi-branch roster.";

  const formatImportMeta = (imp: ApiStudentImport) => {
    const parts = [formatDate(imp.created_at)];
    if (imp.department_code) parts.push(departmentShort(catalog, imp.department_code) ?? imp.department_code);
    if (imp.study_year) parts.push(yearName(imp.study_year));
    if (imp.branch_code) parts.push(branchName(catalog, imp.branch_code) ?? imp.branch_code);
    if (imp.shift_department) parts.push("Shifted existing");
    return parts.join(" · ");
  };

  const shiftToggle = Boolean(collegeId) && department !== "auto" ? (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2.5 border border-border-subtle px-3 py-2.5 text-2xs",
        premium ? "rounded-xl bg-[rgb(var(--bg-surface-rgb))]" : "rounded-control bg-surface"
      )}
    >
      <input
        type="checkbox"
        checked={shiftDepartment}
        onChange={(e) => setShiftDepartment(e.target.checked)}
        className="mt-0.5 h-3.5 w-3.5 rounded border-border-strong text-indigo-600 focus:ring-indigo-500"
      />
      <span>
        <span className="block font-semibold text-primary">Shift existing students to this department</span>
        <span className="block text-text-muted">
          Turn on if these emails were previously imported under another department (e.g. Engineering) and you want to move them here in place.
        </span>
      </span>
    </label>
  ) : null;

  if (premium) {
    return (
      <HpCard spotlight={false} className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <HpIconTile icon={FileSpreadsheet} tone="sky" size="md" />
            <div className="min-w-0">
              <h3 className="text-15 font-bold tracking-tight text-primary">Bulk Import Students</h3>
              <p className="mt-0.5 max-w-xl text-2xs leading-relaxed text-text-muted">
                Simple 5-column sheet (<code className="font-mono">name</code>, <code className="font-mono">email</code>, <code className="font-mono">department</code>, <code className="font-mono">branch</code>, <code className="font-mono">year</code>) for {collegeName}. Only <span className="font-semibold text-primary">name, email &amp; year</span> are mandatory — students complete roll no, CGPA &amp; contact details after resetting their password on first login.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <HpButton
              variant="secondary"
              size="sm"
              onClick={() => handleDownloadTemplate("xlsx")}
              disabled={downloadingTemplate}
              isLoading={downloadingTemplate}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Excel Template
            </HpButton>
            <button
              type="button"
              onClick={() => handleDownloadTemplate("csv")}
              disabled={downloadingTemplate}
              className="rounded-lg border border-border-subtle bg-elevated/60 px-2.5 py-1.5 text-2xs font-semibold text-text-secondary transition-colors hover:border-border-strong hover:text-primary disabled:opacity-50"
            >
              CSV Template
            </button>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-border-subtle bg-elevated/30 p-4">
          <DepartmentPicker
            options={staffDepartmentOptions}
            value={department}
            onChange={handleSelectDepartment}
            label="1. Which department is this roster for?"
            showSingle
          />
          {department === "auto" && (
            <p className="text-2xs text-text-muted">
              Each row&apos;s department is detected from its <code className="font-mono">department</code> column (if present) or its <code className="font-mono">branch</code> column (e.g. MBA → Management, B.Com → Commerce, CSE → Engineering), and enabled on {collegeName} automatically.
            </p>
          )}
          {needsDepartment && !department && (
            <p className="text-2xs text-text-muted">The template and branch options update to match the department you choose.</p>
          )}

          <YearPicker
            value={year}
            onChange={setYear}
            label="2. Which year are these students in?"
            blankLabel="My file has a year column"
            hint={yearHint}
          />

          {(!needsDepartment || department) && (
            <BranchPicker
              branches={departmentBranches}
              value={branch}
              onChange={setBranch}
              label="3. Which branch / programme is this roster for?"
              blankLabel="My file has a branch column"
              hint={branchHint}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-[rgb(var(--bg-surface-rgb))] px-3 py-2 text-2xs">
            <span className="font-semibold text-text-muted">Target cohort &amp; template:</span>
            <span className="font-bold text-primary">{cohortSummary}</span>
          </div>
          {shiftToggle}
        </div>

        {/* Drop zone — the native file input is stretched invisibly over the
            whole zone, so click-to-browse and drag-and-drop are both the
            browser's own file-input behaviour (no custom drop handling). */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <div
            className={cn(
              "group relative flex min-w-0 flex-1 items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition-all duration-200 focus-within:border-indigo-500/60 focus-within:shadow-[0_0_0_4px_rgba(99,102,241,0.14)]",
              file
                ? "border-indigo-500/40 bg-indigo-500/[0.05]"
                : "border-border-strong bg-elevated/40 hover:border-sky-500/50 hover:bg-sky-500/[0.04]"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              aria-label="Choose a student Excel or CSV file"
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all duration-300 group-hover:-translate-y-0.5",
                file ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300" : "bg-[rgb(var(--bg-surface-rgb))] text-sky-700 ring-1 ring-inset ring-border-subtle dark:text-sky-300"
              )}
            >
              {file ? <FileText className="h-5 w-5" /> : <CloudUpload className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              {file ? (
                <>
                  <span className="block truncate text-13 font-semibold text-primary">{file.name}</span>
                  <span className="block text-2xs text-text-muted">{formatBytes(file.size)} · click to choose a different file</span>
                </>
              ) : (
                <>
                  <span className="block text-13 font-semibold text-primary">
                    Drop an Excel or CSV file here, or{" "}
                    <span className="text-indigo-600 underline decoration-indigo-500/40 underline-offset-4 dark:text-indigo-300">browse</span>
                  </span>
                  <span className="block text-2xs text-text-muted">Use the template&apos;s columns · .xlsx, .xls or .csv</span>
                </>
              )}
            </span>
          </div>
          <HpButton
            onClick={handleUpload}
            disabled={!file || uploading || (needsDepartment && !department)}
            isLoading={uploading}
            leftIcon={<Upload className="h-4 w-4" />}
            className="h-auto min-h-[44px] w-full sm:w-auto"
          >
            Upload &amp; Import
          </HpButton>
        </div>
        {uploadError && <HpFormError>{uploadError}</HpFormError>}

        <div className="space-y-2.5">
          <h4 className="text-3xs font-bold uppercase tracking-[0.1em] text-text-muted">Import history</h4>

          {loadingImports ? (
            <div className="space-y-2" role="status" aria-label="Loading import history">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-2xl border border-border-subtle p-3.5">
                  <HpSkeleton className="h-9 w-9 rounded-xl" />
                  <div className="flex-1 space-y-1.5">
                    <HpSkeleton className="h-3 w-1/3" />
                    <HpSkeleton className="h-2.5 w-1/5" />
                  </div>
                  <HpSkeleton className="h-5 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : imports.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-subtle px-4 py-6 text-center">
              <FileSpreadsheet className="h-5 w-5 text-text-muted" />
              <p className="text-2xs text-text-muted">No imports yet — upload a roster to add your first batch.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {imports.map((imp) => {
                const meta = STATUS_META[imp.status];
                const StatusIcon = meta.icon;
                const isActive = imp.status === "pending" || imp.status === "processing";
                const progressPct = imp.total_rows > 0 ? Math.round((imp.processed_rows / imp.total_rows) * 100) : 0;
                const expanded = expandedErrorsId === imp.id;

                return (
                  <div
                    key={imp.id}
                    className="rounded-2xl border border-border-subtle bg-elevated/40 p-3.5 transition-colors duration-200 hover:border-border-strong"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--bg-surface-rgb))] text-text-muted ring-1 ring-inset ring-border-subtle">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-primary">{imp.original_filename}</p>
                          <p className="mt-0.5 text-3xs text-text-muted">{formatImportMeta(imp)}</p>
                        </div>
                      </div>
                      <HpPill tone={PREMIUM_STATUS[imp.status].tone} size="sm" className="shrink-0">
                        <StatusIcon className={cn("h-3 w-3", imp.status === "processing" && "animate-spin")} strokeWidth={2.4} />
                        {meta.label}
                      </HpPill>
                    </div>

                    {isActive ? (
                      <div className="mt-3 space-y-1.5">
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full bg-[rgb(var(--bg-surface-rgb))] ring-1 ring-inset ring-border-subtle"
                          role="progressbar"
                          aria-valuenow={progressPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${imp.original_filename} import progress`}
                        >
                          <motion.div
                            className={cn("h-full rounded-full", HP_TONES.sky.bar)}
                            initial={false}
                            animate={{ width: `${progressPct}%` }}
                            transition={{ duration: 0.6, ease: hpEase }}
                          />
                        </div>
                        <p className="tabular text-3xs text-text-muted">
                          {imp.processed_rows} / {imp.total_rows || "…"} rows processed
                        </p>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs">
                        <span className="tabular inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {imp.successful_rows} added
                        </span>
                        {imp.email_stats && imp.email_stats.tracked_users > 0 && (
                          <>
                            <span className="tabular font-semibold text-text-secondary">
                              {imp.email_stats.sent} emails sent
                            </span>
                            {imp.email_stats.not_received > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedImportForEmails(imp.id)}
                                className="tabular inline-flex items-center gap-1 rounded-md font-semibold text-amber-700 underline-offset-2 hover:underline dark:text-amber-300"
                              >
                                {imp.email_stats.not_received} not received — view &amp; re-send
                              </button>
                            )}
                          </>
                        )}
                        {imp.failed_rows > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedErrorsId(expandedErrorsId === imp.id ? null : imp.id)}
                            aria-expanded={expanded}
                            className="tabular inline-flex items-center gap-1 rounded-md font-semibold text-amber-700 transition-colors hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-amber-300 dark:hover:text-amber-200"
                          >
                            {imp.failed_rows} failed — {expanded ? "hide" : "view"} details
                            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-300", expanded && "rotate-180")} />
                          </button>
                        )}
                      </div>
                    )}

                    <AnimatePresence initial={false}>
                      {expanded && imp.errors && imp.errors.length > 0 && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: hpEase }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-rose-500/15 bg-rose-500/[0.04] p-3">
                            {imp.errors.map((err, i) => (
                              <p key={i} className="font-mono text-3xs leading-relaxed text-text-muted">
                                <span className="font-semibold text-text-secondary">{err.row ? `Row ${err.row}` : "General"}</span>
                                {err.email ? ` (${err.email})` : ""}: <span className="text-rose-700 dark:text-rose-300">{err.error}</span>
                              </p>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <CredentialDeliveryTracker
          collegeId={collegeId}
          collegeName={collegeName}
          premium={true}
          selectedImportId={selectedImportForEmails}
          onSelectImportId={setSelectedImportForEmails}
          refreshKey={trackerRefreshKey}
        />
      </HpCard>
    );
  }

  return (
    <div className="p-5 rounded-panel bg-surface border border-border-subtle shadow-subtle space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-bold text-sm text-primary flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-accent-primary" />
            <span>Bulk Import Students</span>
          </h3>
          <p className="text-2xs text-text-muted mt-0.5">
            Simple 5-column sheet (<code className="font-mono">name</code>, <code className="font-mono">email</code>, <code className="font-mono">department</code>, <code className="font-mono">branch</code>, <code className="font-mono">year</code>) for {collegeName}. Only <span className="font-semibold text-primary">name, email &amp; year</span> are mandatory — students complete their remaining profile details after resetting their password on first login.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleDownloadTemplate("xlsx")}
            disabled={downloadingTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-semibold text-text-secondary hover:text-primary transition-colors disabled:opacity-50 shrink-0"
          >
            {downloadingTemplate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Excel Template</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadTemplate("csv")}
            disabled={downloadingTemplate}
            className="px-2.5 py-1.5 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-2xs font-semibold text-text-secondary hover:text-primary transition-colors disabled:opacity-50 shrink-0"
          >
            CSV Template
          </button>
        </div>
      </div>

      <div className="space-y-3.5 rounded-control border border-border-subtle bg-elevated/40 p-3.5">
        <DepartmentPicker
          options={staffDepartmentOptions}
          value={department}
          onChange={handleSelectDepartment}
          label="1. Which department is this roster for?"
          showSingle
        />
        {department === "auto" && (
          <p className="text-2xs text-text-muted">
            Each row&apos;s department is detected from its <code className="font-mono">department</code> column (if present) or its <code className="font-mono">branch</code> column (e.g. MBA → Management, B.Com → Commerce, CSE → Engineering), and enabled on {collegeName} automatically.
          </p>
        )}

        <YearPicker
          value={year}
          onChange={setYear}
          label="2. Which year are these students in?"
          blankLabel="My file has a year column"
          hint={yearHint}
        />

        {(!needsDepartment || department) && (
          <BranchPicker
            branches={departmentBranches}
            value={branch}
            onChange={setBranch}
            label="3. Which branch / programme is this roster for?"
            blankLabel="My file has a branch column"
            hint={branchHint}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-3 py-2 text-2xs">
          <span className="font-semibold text-text-muted">Target cohort &amp; template:</span>
          <span className="font-bold text-primary">{cohortSummary}</span>
        </div>
        {shiftToggle}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-2 p-3 rounded-control bg-elevated/60 border border-dashed border-border-subtle">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          aria-label="Choose a student Excel or CSV file"
          className="flex-1 w-full text-2xs text-text-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded-control file:border-0 file:bg-accent-primary/10 file:text-accent-primary file:text-2xs file:font-bold"
        />
        <button
          onClick={handleUpload}
          disabled={!file || uploading || (needsDepartment && !department)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-control bg-accent-primary hover:bg-accent-primary-hover text-white text-2xs font-bold transition-colors disabled:opacity-50 shrink-0 w-full sm:w-auto justify-center"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>Upload &amp; Import</span>
        </button>
      </div>
      {uploadError && <p className="text-2xs text-status-danger">{uploadError}</p>}

      {loadingImports ? (
        <div className="p-6 flex items-center justify-center gap-2 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading import history...
        </div>
      ) : imports.length === 0 ? (
        <p className="text-2xs text-text-muted text-center py-4">No imports yet — upload a roster to add your first batch.</p>
      ) : (
        <div className="space-y-2">
          {imports.map((imp) => {
            const meta = STATUS_META[imp.status];
            const StatusIcon = meta.icon;
            const isActive = imp.status === "pending" || imp.status === "processing";
            const progressPct = imp.total_rows > 0 ? Math.round((imp.processed_rows / imp.total_rows) * 100) : 0;

            return (
              <div key={imp.id} className="p-3 rounded-control bg-elevated/60 border border-border-subtle">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary truncate">{imp.original_filename}</p>
                    <p className="text-3xs text-text-muted mt-0.5">{formatImportMeta(imp)}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-3xs font-bold",
                      meta.className
                    )}
                  >
                    <StatusIcon className={cn("w-3 h-3", imp.status === "processing" && "animate-spin")} />
                    {meta.label}
                  </span>
                </div>

                {isActive ? (
                  <div className="mt-2.5 space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-elevated overflow-hidden">
                      <div className="h-full rounded-full bg-accent-primary transition-all" style={{ width: `${progressPct}%` }} />
                    </div>
                    <p className="text-3xs text-text-muted">
                      {imp.processed_rows} / {imp.total_rows || "…"} rows processed
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-2xs">
                    <span className="text-status-success font-semibold">{imp.successful_rows} added</span>
                    {imp.email_stats && imp.email_stats.tracked_users > 0 && (
                      <>
                        <span className="text-text-secondary font-semibold">{imp.email_stats.sent} emails sent</span>
                        {imp.email_stats.not_received > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedImportForEmails(imp.id)}
                            className="text-status-warning font-semibold hover:underline"
                          >
                            {imp.email_stats.not_received} not received — re-send
                          </button>
                        )}
                      </>
                    )}
                    {imp.failed_rows > 0 && (
                      <button
                        onClick={() => setExpandedErrorsId(expandedErrorsId === imp.id ? null : imp.id)}
                        className="text-status-warning font-semibold hover:underline"
                      >
                        {imp.failed_rows} failed — {expandedErrorsId === imp.id ? "hide" : "view"} details
                      </button>
                    )}
                  </div>
                )}

                {expandedErrorsId === imp.id && imp.errors && imp.errors.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-border-subtle space-y-1 max-h-40 overflow-y-auto">
                    {imp.errors.map((err, i) => (
                      <p key={i} className="text-3xs text-text-muted font-mono">
                        {err.row ? `Row ${err.row}` : "General"}
                        {err.email ? ` (${err.email})` : ""}: <span className="text-status-danger">{err.error}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CredentialDeliveryTracker
        collegeId={collegeId}
        collegeName={collegeName}
        premium={false}
        selectedImportId={selectedImportForEmails}
        onSelectImportId={setSelectedImportForEmails}
        refreshKey={trackerRefreshKey}
      />
    </div>
  );
}
