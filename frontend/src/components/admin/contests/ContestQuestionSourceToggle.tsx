"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  Library,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ContestFormat } from "@/types/liveContest";
import type { QuestionSetCategoryFilter } from "@/types/softSkill";
import {
  resolveUploadTemplateParams,
  type ContestQuestionSource,
  type QuestionUploadBatch,
  type UploadTemplateTrack,
} from "@/types/questionUpload";

const TRACK_LABELS: Record<UploadTemplateTrack, string> = {
  combined: "Combined Paper (Aptitude + Reasoning + English + Situational)",
  aptitude: "Quantitative Aptitude Only",
  reasoning: "Logical Reasoning Only",
  english: "Verbal / English Only",
  situational: "Situational Judgment Only",
  sql: "SQL Queries",
};

interface ContestQuestionSourceToggleProps {
  /** "/tpo/contests" or "/admin/contests" */
  apiBasePath: string;
  /** "/admin/mock-contests/upload-questions" or "/admin/contests/upload-questions" */
  uploadPageHref: string;
  contestFormat: ContestFormat;
  softSkillTrack: QuestionSetCategoryFilter;
  source: ContestQuestionSource;
  onSourceChange: (next: ContestQuestionSource) => void;
  selectedBatch: QuestionUploadBatch | null;
  onSelectBatch: (batch: QuestionUploadBatch | null) => void;
  initialBatchId?: number | null;
}

/**
 * Step 1 entry screen shown immediately when clicking "New Mock Contest" or "New Contest".
 * Explains AptRun Question Bank vs Custom Question Upload (including template formats,
 * permanent DB storage, plain-text rule, Coding-only restriction, and identical proctoring).
 */
export function ContestSourceEntryGate({
  uploadPageHref,
  onChooseSource,
}: {
  uploadPageHref: string;
  onChooseSource: (source: ContestQuestionSource) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border-subtle bg-elevated/40 p-4">
        <p className="text-sm font-bold text-primary">
          How would you like to add questions for this contest?
        </p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          Select whether to pick questions from AptRun&apos;s curated Question Bank or upload your own plain-text questions using a template. Both options run on the exact same exam screen and full AptRun proctoring.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Option A: AptRun Question Bank */}
        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle transition-all hover:border-accent-primary/50">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
                <Library className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-accent-primary/10 px-2.5 py-0.5 text-3xs font-bold text-accent-primary">
                All Formats · Instant Setup
              </span>
            </div>

            <div>
              <h3 className="text-15 font-bold text-primary">Use AptRun Question Bank</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Schedule immediately using AptRun&apos;s pre-verified, placement-grade questions.
              </p>
            </div>

            <ul className="space-y-2 border-t border-border-subtle pt-3 text-2xs text-text-secondary">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>
                  <strong className="text-primary">Supports all 4 formats:</strong> Coding (DSA), SQL, Coding + SQL, and Soft Skills (Combined, Aptitude, Reasoning, Verbal, Situational).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span>
                  <strong className="text-primary">171+ Ready-Made Papers:</strong> Attach a full paper, auto-fill by difficulty &amp; category, or hand-pick questions.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                <span>
                  <strong className="text-primary">Full Proctoring &amp; Reports:</strong> Camera, fullscreen, tab-switch lock, and Excel results included.
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onChooseSource("aptrun_bank")}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-primary px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-accent-primary-hover transition-colors"
          >
            <span>Continue with AptRun Question Bank</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Option B: Upload Your Own Questions */}
        <div className="flex flex-col justify-between rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.03] p-5 shadow-subtle transition-all hover:border-indigo-500/60">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-500">
                <Upload className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300">
                Grows Question Bank
              </span>
            </div>

            <div>
              <h3 className="text-15 font-bold text-primary">Upload Your Own Questions</h3>
              <p className="mt-1 text-xs text-text-secondary">
                Download our template, add your own questions in plain text, and save them permanently in the AptRun DB.
              </p>
            </div>

            <ul className="space-y-2 border-t border-border-subtle pt-3 text-2xs text-text-secondary">
              <li className="flex items-start gap-2">
                <FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span>
                  <strong className="text-primary">Template Showcase First:</strong> See exactly which template is for Soft Skills / Aptitude / Reasoning / Verbal / Situational vs. SQL.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>
                  <strong className="text-primary">Plain-Text &amp; Permanent DB Save:</strong> Uploaded text questions grow our shared question bank and render identically on student screens under the same proctoring.
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-amber-800 dark:text-amber-300">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>Coding (DSA) Excluded:</strong> Custom upload is not available for Coding questions — use AptRun Question Bank for Coding.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-5 space-y-2">
            <button
              type="button"
              onClick={() => onChooseSource("custom_upload")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              <span>Upload Questions &amp; View Templates</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              href={uploadPageHref}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-2xs font-bold text-text-secondary hover:text-primary transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Full Template &amp; Upload Studio Page Directly</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact header bar shown on Step 2 so the user always sees which question
 * source is active and can jump back to Step 1 anytime.
 */
export function ContestSourceStepBanner({
  source,
  onChangeStep,
}: {
  source: ContestQuestionSource;
  onChangeStep: () => void;
}) {
  const isUpload = source === "custom_upload";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5",
        isUpload
          ? "border-indigo-500/30 bg-indigo-500/10"
          : "border-accent-primary/25 bg-accent-primary/5"
      )}
    >
      <div className="flex items-center gap-2.5 text-xs">
        <span
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg",
            isUpload ? "bg-indigo-600 text-white" : "bg-accent-primary text-white"
          )}
        >
          {isUpload ? <Upload className="h-3.5 w-3.5" /> : <Library className="h-3.5 w-3.5" />}
        </span>
        <div>
          <p className="font-bold text-primary">
            {isUpload ? "Source: Upload Your Own Questions" : "Source: AptRun Question Bank"}
          </p>
          <p className="text-3xs text-text-muted">
            {isUpload
              ? "Template guide, plain-text upload, and permanent DB batches (Coding DSA disabled in upload mode)"
              : "Curated papers, category auto-fill, SQL & Coding problems"}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onChangeStep}
        className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-3xs font-bold text-text-secondary hover:text-primary transition-colors"
      >
        <ArrowLeft className="h-3 w-3" />
        Change Source
      </button>
    </div>
  );
}

/**
 * Toggle between AptRun's built-in Question Bank and uploading custom plain-text
 * questions from templates inside Create Mock Contest / Create Contest modals.
 *
 * Coding (DSA) enforces AptRun Question Bank only.
 */
export function ContestQuestionSourceToggle({
  apiBasePath,
  uploadPageHref,
  contestFormat,
  softSkillTrack,
  source,
  onSourceChange,
  selectedBatch,
  onSelectBatch,
  initialBatchId = null,
}: ContestQuestionSourceToggleProps) {
  const isCodingOnly = contestFormat === "coding";
  const uploadParams = useMemo(
    () => resolveUploadTemplateParams(contestFormat, softSkillTrack),
    [contestFormat, softSkillTrack]
  );

  const [batches, setBatches] = useState<QuestionUploadBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [downloading, setDownloading] = useState<"xlsx" | "csv" | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const appliedInitialBatchRef = useRef<number | null>(null);

  const targetFormat = uploadParams?.format ?? "soft_skills";
  const targetTrack = uploadParams?.track ?? "combined";

  const loadBatches = useCallback(async () => {
    if (isCodingOnly) return;
    setLoadingBatches(true);
    setBatchError(null);
    try {
      const res = await api.get<{ batches: QuestionUploadBatch[] }>(
        `${apiBasePath}/question-uploads/batches?contest_format=${targetFormat}`
      );
      const list = res?.batches ?? [];
      setBatches(list);

      if (initialBatchId && appliedInitialBatchRef.current !== initialBatchId) {
        const match = list.find((b) => b.id === initialBatchId);
        if (match) {
          appliedInitialBatchRef.current = initialBatchId;
          onSelectBatch(match);
        }
      }
    } catch (err) {
      setBatchError(err instanceof ApiError ? err.message : "Could not load uploaded batches.");
    } finally {
      setLoadingBatches(false);
    }
  }, [apiBasePath, isCodingOnly, targetFormat, initialBatchId, onSelectBatch]);

  useEffect(() => {
    if (!isCodingOnly && (source === "custom_upload" || initialBatchId)) {
      void loadBatches();
    }
  }, [isCodingOnly, source, initialBatchId, loadBatches]);

  const handleDownloadTemplate = async (fileType: "xlsx" | "csv") => {
    if (!uploadParams) return;
    setDownloading(fileType);
    try {
      const blob = await api.getFile(
        `${apiBasePath}/question-uploads/template?format=${uploadParams.format}&track=${uploadParams.track}&file_type=${fileType}`
      );
      triggerBlobDownload(blob, `aptrun-${uploadParams.format}-${uploadParams.track}-template.${fileType}`);
    } catch (err) {
      setBatchError(err instanceof ApiError ? err.message : "Template download failed.");
    } finally {
      setDownloading(null);
    }
  };

  const fullUploadHref = uploadParams
    ? `${uploadPageHref}?format=${uploadParams.format}&track=${uploadParams.track}&returnTo=create`
    : uploadPageHref;

  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle bg-elevated/35 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-primary">Question Source *</p>
          <p className="text-3xs text-text-muted">
            Choose AptRun&apos;s curated bank or upload your own plain-text questions via template.
          </p>
        </div>
        {isCodingOnly && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-3xs font-bold text-amber-600 dark:text-amber-300">
            <Lock className="h-3 w-3" />
            Coding uses AptRun Bank only
          </span>
        )}
      </div>

      {/* Toggle Cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSourceChange("aptrun_bank")}
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all",
            source === "aptrun_bank" || isCodingOnly
              ? "border-accent-primary bg-accent-primary/10 ring-1 ring-accent-primary/30"
              : "border-border-subtle bg-surface hover:bg-elevated/60"
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
              source === "aptrun_bank" || isCodingOnly
                ? "border-accent-primary bg-accent-primary text-white"
                : "border-border-subtle bg-elevated text-text-secondary"
            )}
          >
            <Library className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-primary">Use AptRun Question Bank</span>
            <span className="block text-3xs text-text-muted">
              Select from curated papers, auto-fill categories, or pick problems
            </span>
          </span>
        </button>

        <button
          type="button"
          disabled={isCodingOnly}
          onClick={() => !isCodingOnly && onSourceChange("custom_upload")}
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all",
            isCodingOnly
              ? "cursor-not-allowed border-border-subtle bg-elevated/40 opacity-55"
              : source === "custom_upload"
                ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30"
                : "border-border-subtle bg-surface hover:bg-elevated/60"
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
              !isCodingOnly && source === "custom_upload"
                ? "border-indigo-500 bg-indigo-500 text-white"
                : "border-border-subtle bg-elevated text-text-secondary"
            )}
          >
            {isCodingOnly ? <Lock className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-primary">Upload Your Own Questions</span>
            <span className="block text-3xs text-text-muted">
              {isCodingOnly
                ? "Disabled for Coding (DSA) — select AptRun bank questions"
                : "Download template, upload text questions & save permanently to DB"}
            </span>
          </span>
        </button>
      </div>

      {/* Template Preview + Upload Studio CTA when Upload mode is active */}
      {!isCodingOnly && source === "custom_upload" && uploadParams && (
        <div className="space-y-3 rounded-xl border border-indigo-500/25 bg-surface p-3.5">
          {contestFormat === "coding_sql" && (
            <div className="flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-3xs text-sky-700 dark:text-sky-300">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                In <strong>Coding + SQL</strong> contests, template upload adds <strong>SQL problems</strong> (verified in sandbox). Coding (DSA) problems are still picked from the AptRun Bank below.
              </span>
            </div>
          )}

          {/* Template Guide Summary ("Which template has which contest's questions") */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                <FileSpreadsheet className="h-4 w-4 text-indigo-500" />
                <span>
                  Template Guide for {TRACK_LABELS[targetTrack]}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-3xs font-bold text-emerald-600 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Plain Text Only · Same Proctoring
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-3xs">
              <div
                className={cn(
                  "rounded-lg border p-2.5",
                  uploadParams.format === "soft_skills"
                    ? "border-indigo-500/40 bg-indigo-500/5"
                    : "border-border-subtle bg-elevated/40"
                )}
              >
                <p className="font-bold text-primary">1. Soft Skills / Aptitude MCQ Template</p>
                <p className="mt-0.5 text-text-muted">
                  For Combined, Aptitude, Reasoning, Verbal &amp; Situational contests.
                </p>
                <p className="mt-1 font-mono text-[10px] text-text-secondary">
                  category, difficulty, question_text, option_a..d, correct_option, explanation
                </p>
              </div>
              <div
                className={cn(
                  "rounded-lg border p-2.5",
                  uploadParams.format === "sql"
                    ? "border-sky-500/40 bg-sky-500/5"
                    : "border-border-subtle bg-elevated/40"
                )}
              >
                <p className="font-bold text-primary">2. SQL Query Template</p>
                <p className="mt-0.5 text-text-muted">
                  For SQL &amp; SQL part of Coding+SQL. Sandbox-verified before saving.
                </p>
                <p className="mt-1 font-mono text-[10px] text-text-secondary">
                  title, difficulty, description, sql_schema, seed_sql_1, seed_sql_2, reference_sql
                </p>
              </div>
              <div className="rounded-lg border border-border-subtle bg-elevated/40 p-2.5 opacity-75">
                <p className="flex items-center gap-1 font-bold text-primary">
                  <Lock className="h-3 w-3" /> 3. Coding (DSA)
                </p>
                <p className="mt-0.5 text-text-muted">
                  No upload template — Coding questions always come from the AptRun Question Bank.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href={fullUploadHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-3xs font-bold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                Open Upload &amp; Template Page
                <ExternalLink className="h-3 w-3" />
              </Link>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownloadTemplate("xlsx")}
                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1.5 text-3xs font-bold text-primary hover:bg-surface-hover disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                {downloading === "xlsx" ? "Downloading..." : "Download .xlsx Template"}
              </button>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownloadTemplate("csv")}
                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1.5 text-3xs font-bold text-text-secondary hover:text-primary disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                {downloading === "csv" ? "Downloading..." : "CSV"}
              </button>
              <button
                type="button"
                onClick={() => void loadBatches()}
                disabled={loadingBatches}
                className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-3xs font-bold text-text-muted hover:text-primary"
                title="Refresh uploaded batches"
              >
                <RefreshCw className={cn("h-3 w-3", loadingBatches && "animate-spin")} />
                Refresh
              </button>
            </div>
          </div>

          {/* Saved Upload Batches Picker */}
          <div className="space-y-1.5 border-t border-border-subtle pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">
                Saved Upload Batches ({targetFormat === "sql" ? "SQL" : "MCQs"} in DB)
              </span>
              {selectedBatch && (
                <button
                  type="button"
                  onClick={() => onSelectBatch(null)}
                  className="text-3xs font-semibold text-text-muted hover:text-primary"
                >
                  Clear selection
                </button>
              )}
            </div>

            {batchError && <p className="text-3xs text-rose-500">{batchError}</p>}

            {loadingBatches ? (
              <p className="py-3 text-center text-3xs text-text-muted">Loading uploaded batches...</p>
            ) : batches.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-subtle bg-elevated/30 p-3 text-center text-3xs text-text-muted">
                No uploaded {targetFormat === "sql" ? "SQL" : "MCQ"} batches yet. Click{" "}
                <strong className="text-primary">Open Upload &amp; Template Page</strong> above to download a template and upload your questions into the AptRun DB.
              </div>
            ) : (
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {batches.map((b) => {
                  const active = selectedBatch?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBatch(active ? null : b)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                        active
                          ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/25"
                          : "border-border-subtle bg-elevated/30 hover:bg-elevated/70"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-primary">{b.title}</p>
                        <p className="text-3xs text-text-muted">
                          {b.saved_count} saved · track: <span className="capitalize">{b.track}</span>
                          {b.college?.short_code ? ` · ${b.college.short_code}` : ""} ·{" "}
                          {new Date(b.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold",
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                        )}
                      >
                        {active ? <CheckCircle2 className="h-3 w-3" /> : <Database className="h-3 w-3" />}
                        {active ? "Selected" : `${b.saved_count} Qs`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
