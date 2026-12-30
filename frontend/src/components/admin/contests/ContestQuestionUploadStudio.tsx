"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CalendarClock,
  CheckCircle2,
  Code2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { api, ApiError, triggerBlobDownload } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useToast } from "@/lib/toast";
import type {
  QuestionUploadBatch,
  QuestionUploadCommitResponse,
  QuestionUploadPreviewResponse,
  TemplateCatalogResponse,
  UploadTemplateFormat,
  UploadTemplateTrack,
} from "@/types/questionUpload";

interface ContestQuestionUploadStudioProps {
  /** "/tpo/contests" or "/admin/contests" */
  apiBasePath: string;
  /** "/admin/mock-contests" or "/admin/contests" */
  contestsPageHref: string;
  portalLabel: string;
}

const TRACK_CARDS: Array<{
  format: UploadTemplateFormat;
  track: UploadTemplateTrack;
  title: string;
  subtitle: string;
  icon: typeof Brain;
  toneClass: string;
}> = [
  {
    format: "soft_skills",
    track: "combined",
    title: "Soft Skills — Combined Paper",
    subtitle: "Mix of Aptitude, Reasoning, Verbal & Situational MCQs",
    icon: Brain,
    toneClass: "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300",
  },
  {
    format: "soft_skills",
    track: "aptitude",
    title: "Quantitative Aptitude Only",
    subtitle: "Aptitude MCQs (A/B/C/D) saved to bank",
    icon: Sparkles,
    toneClass: "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  },
  {
    format: "soft_skills",
    track: "reasoning",
    title: "Logical Reasoning Only",
    subtitle: "Analytical & logical reasoning MCQs",
    icon: Brain,
    toneClass: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    format: "soft_skills",
    track: "english",
    title: "Verbal / English Only",
    subtitle: "Grammar, reading comprehension & verbal MCQs",
    icon: FileText,
    toneClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
  {
    format: "soft_skills",
    track: "situational",
    title: "Situational Judgment Only",
    subtitle: "Workplace & behavioral MCQ scenarios",
    icon: ShieldCheck,
    toneClass: "border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300",
  },
  {
    format: "sql",
    track: "sql",
    title: "SQL Query Problems",
    subtitle: "Schema + 2 Seed Datasets + Reference SQL (Sandbox-verified)",
    icon: Database,
    toneClass: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  },
];

const OPTION_LABELS = ["A", "B", "C", "D"];

/**
 * Full-page Question Upload & Template Studio for College TPOs and SuperAdmin/Ops.
 *
 * Flow:
 *  1. Inspect Template Matrix ("Which template belongs to which contest")
 *  2. Download official .xlsx / .csv template
 *  3. Edit questions in plain text & upload (.xlsx / .csv / .txt)
 *  4. Review live plain-text dry-run validation & SQL sandbox checks
 *  5. Permanently save to AptRun Question Bank & schedule a proctored contest
 */
export function ContestQuestionUploadStudio({
  apiBasePath,
  contestsPageHref,
  portalLabel,
}: ContestQuestionUploadStudioProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const triggerToast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialFormatParam = searchParams.get("format");
  const initialTrackParam = searchParams.get("track") as UploadTemplateTrack | null;

  const [selectedFormat, setSelectedFormat] = useState<UploadTemplateFormat>(
    initialFormatParam === "sql" ? "sql" : "soft_skills"
  );
  const [selectedTrack, setSelectedTrack] = useState<UploadTemplateTrack>(
    initialTrackParam && TRACK_CARDS.some((c) => c.track === initialTrackParam)
      ? initialTrackParam
      : initialFormatParam === "sql"
        ? "sql"
        : "combined"
  );

  const [catalog, setCatalog] = useState<TemplateCatalogResponse | null>(null);
  const [batches, setBatches] = useState<QuestionUploadBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [downloading, setDownloading] = useState<"xlsx" | "csv" | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [batchTitle, setBatchTitle] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<QuestionUploadPreviewResponse | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [committing, setCommitting] = useState(false);
  const [committed, setCommitted] = useState<QuestionUploadCommitResponse | null>(null);

  const loadCatalogAndBatches = useCallback(async () => {
    setLoadingBatches(true);
    try {
      const [tplRes, batchRes] = await Promise.all([
        api.get<TemplateCatalogResponse>(`${apiBasePath}/question-uploads/templates`),
        api.get<{ batches: QuestionUploadBatch[] }>(`${apiBasePath}/question-uploads/batches`),
      ]);
      setCatalog(tplRes);
      setBatches(batchRes?.batches ?? []);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load template guide.", "error");
    } finally {
      setLoadingBatches(false);
    }
  }, [apiBasePath, triggerToast]);

  useEffect(() => {
    void loadCatalogAndBatches();
  }, [loadCatalogAndBatches]);

  const activeTemplateSpec = useMemo(
    () => catalog?.templates.find((t) => t.id === selectedFormat) ?? null,
    [catalog, selectedFormat]
  );

  const handleSelectTrack = (format: UploadTemplateFormat, track: UploadTemplateTrack) => {
    setSelectedFormat(format);
    setSelectedTrack(track);
    setPreview(null);
    setPreviewError(null);
    setCommitted(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadTemplate = async (fileType: "xlsx" | "csv") => {
    setDownloading(fileType);
    try {
      const blob = await api.getFile(
        `${apiBasePath}/question-uploads/template?format=${selectedFormat}&track=${selectedTrack}&file_type=${fileType}`
      );
      triggerBlobDownload(blob, `aptrun-${selectedFormat}-${selectedTrack}-template.${fileType}`);
      triggerToast(`Downloaded ${fileType.toUpperCase()} template for ${selectedTrack}.`);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to download template.", "error");
    } finally {
      setDownloading(null);
    }
  };

  const runPreview = async (file: File) => {
    setSelectedFile(file);
    setCommitted(null);
    setPreview(null);
    setPreviewError(null);

    if (!batchTitle.trim()) {
      const base = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      setBatchTitle(base || `${selectedTrack} Upload`);
    }

    setPreviewing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("contest_format", selectedFormat);
      fd.append("track", selectedTrack);

      const res = await api.postFormData<QuestionUploadPreviewResponse>(
        `${apiBasePath}/question-uploads/preview`,
        fd
      );
      setPreview(res);
    } catch (err) {
      setPreviewError(err instanceof ApiError ? err.message : "Failed to parse uploaded file.");
    } finally {
      setPreviewing(false);
    }
  };

  const handleCommit = async () => {
    if (!selectedFile || !preview || preview.valid_count === 0) return;
    setCommitting(true);
    setPreviewError(null);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("contest_format", selectedFormat);
      fd.append("track", selectedTrack);
      if (batchTitle.trim()) fd.append("title", batchTitle.trim());

      const res = await api.postFormData<QuestionUploadCommitResponse>(
        `${apiBasePath}/question-uploads/commit`,
        fd
      );
      setCommitted(res);
      triggerToast(`Saved ${res.saved_count} question(s) permanently to the AptRun Question Bank!`);
      await loadCatalogAndBatches();
    } catch (err) {
      setPreviewError(err instanceof ApiError ? err.message : "Failed to save questions.");
    } finally {
      setCommitting(false);
    }
  };

  const scheduleWithBatch = (batch: QuestionUploadBatch) => {
    const contestFormat = batch.contest_format === "sql" ? "sql" : "soft_skills";
    const trackParam = batch.track && batch.track !== "sql" ? `&track=${encodeURIComponent(batch.track)}` : "";
    router.push(
      `${contestsPageHref}?create=1&source=custom_upload&format=${contestFormat}${trackParam}&batch_id=${batch.id}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-subtle">
        <div className="flex items-center gap-3">
          <Link
            href={contestsPageHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 text-xs font-bold text-text-secondary hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {portalLabel}
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-3xs font-bold text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Plain-Text Mode · Permanent Question Bank · Full Exam Proctoring
          </span>
        </div>
        <span className="text-2xs text-text-muted">
          Questions uploaded here are permanently stored in AptRun&apos;s DB and displayed identically to built-in questions.
        </span>
      </div>

      {/* Step 1: Choose Contest Template & Show Which Template Fits Which Contest */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-3xs font-extrabold uppercase tracking-widest text-indigo-500">Step 1</span>
            <h2 className="text-base font-bold text-primary">Select Which Contest Template You Need</h2>
            <p className="text-xs text-text-secondary">
              Each contest format has a dedicated plain-text template so questions appear cleanly on student exam screens.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-2xs text-amber-700 dark:text-amber-300">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              <strong>Coding (DSA):</strong> AptRun Question Bank only (upload disabled)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {TRACK_CARDS.map((card) => {
            const Icon = card.icon;
            const active = selectedFormat === card.format && selectedTrack === card.track;
            return (
              <button
                key={`${card.format}-${card.track}`}
                type="button"
                onClick={() => handleSelectTrack(card.format, card.track)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                  active
                    ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30"
                    : "border-border-subtle bg-elevated/40 hover:bg-elevated/80"
                )}
              >
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", card.toneClass)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-primary">{card.title}</span>
                  <span className="mt-0.5 block text-3xs text-text-muted">{card.subtitle}</span>
                </span>
              </button>
            );
          })}

          {/* Locked Coding Policy Card */}
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border-subtle bg-elevated/25 p-3.5 opacity-75">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-text-muted">
              <Code2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <span className="flex items-center gap-1 text-xs font-bold text-text-secondary">
                <Lock className="h-3 w-3" /> Coding (DSA) — AptRun Bank Only
              </span>
              <span className="mt-0.5 block text-3xs text-text-muted">
                Multi-language judge harnesses require selecting Coding questions from the AptRun Question Bank.
              </span>
            </div>
          </div>
        </div>

        {/* Column Guide Table */}
        {activeTemplateSpec && (
          <div className="rounded-xl border border-border-subtle bg-elevated/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-indigo-500" />
                <h3 className="text-xs font-bold text-primary">{activeTemplateSpec.title} — Column Format</h3>
              </div>
              <span className="text-3xs font-semibold text-emerald-600 dark:text-emerald-300">
                {activeTemplateSpec.text_only_notice}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border-subtle bg-surface">
              <table className="w-full text-left text-2xs">
                <thead className="border-b border-border-subtle bg-elevated/60 text-3xs uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-3 py-2">Column</th>
                    <th className="px-3 py-2">Required</th>
                    <th className="px-3 py-2">Accepted Values (Plain Text)</th>
                    <th className="px-3 py-2">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {activeTemplateSpec.columns.map((col) => (
                    <tr key={col.name}>
                      <td className="px-3 py-2 font-mono font-bold text-primary">{col.name}</td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            col.required
                              ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                              : "bg-elevated text-text-muted"
                          )}
                        >
                          {col.required ? "Required" : "Optional"}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-3xs text-text-secondary">{col.values}</td>
                      <td className="px-3 py-2 text-text-secondary">{col.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Step 2 & 3: Download Template + Upload Edited File */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Step 2 */}
        <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
          <div>
            <span className="text-3xs font-extrabold uppercase tracking-widest text-indigo-500">Step 2</span>
            <h2 className="text-base font-bold text-primary">Download &amp; Edit Template</h2>
            <p className="text-xs text-text-secondary">
              Download the template for <strong className="text-primary">{selectedTrack}</strong>, edit or add your text-only questions, and save.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadTemplate("xlsx")}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {downloading === "xlsx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download Excel Template (.xlsx)
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownloadTemplate("csv")}
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-4 py-2.5 text-xs font-bold text-primary hover:bg-surface-hover disabled:opacity-60 transition-colors"
            >
              {downloading === "csv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download Plain CSV (.csv)
            </button>
          </div>

          <div className="rounded-xl border border-border-subtle bg-elevated/40 p-3.5 text-2xs text-text-secondary space-y-1">
            <p className="font-bold text-primary">Rules before uploading:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Keep the first header row intact (do not rename columns).</li>
              <li>Use plain UTF-8 text only — images, HTML tags, and embedded scripts are blocked.</li>
              <li>Existing duplicate questions in the AptRun bank are safely skipped without failing your batch.</li>
            </ul>
          </div>
        </section>

        {/* Step 3 */}
        <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
          <div>
            <span className="text-3xs font-extrabold uppercase tracking-widest text-indigo-500">Step 3</span>
            <h2 className="text-base font-bold text-primary">Upload Edited Template</h2>
            <p className="text-xs text-text-secondary">
              Upload your completed <code className="font-mono">.xlsx</code>, <code className="font-mono">.csv</code>, or delimited <code className="font-mono">.txt</code> file to validate &amp; preview.
            </p>
          </div>

          <div>
            <label htmlFor="upload-batch-title" className="mb-1 block text-2xs font-bold text-text-secondary">
              Batch Name (for your reference &amp; scheduling)
            </label>
            <input
              id="upload-batch-title"
              type="text"
              value={batchTitle}
              onChange={(e) => setBatchTitle(e.target.value)}
              placeholder={`e.g. Campus Placement ${selectedTrack} Set`}
              className="w-full rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs text-primary outline-none focus:border-indigo-500"
            />
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-strong bg-elevated/30 p-6 text-center hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void runPreview(file);
              }}
              className="hidden"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-500">
              {previewing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            </div>
            <div>
              <p className="text-xs font-bold text-primary">
                {previewing
                  ? "Parsing & verifying questions..."
                  : selectedFile
                    ? `Selected: ${selectedFile.name}`
                    : "Click to choose .xlsx, .csv, or .txt file"}
              </p>
              <p className="text-3xs text-text-muted mt-0.5">
                Max 5 MB · Dry-run preview runs automatically before saving
              </p>
            </div>
          </label>

          {previewError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{previewError}</span>
            </div>
          )}
        </section>
      </div>

      {/* Step 4: Dry-Run Preview & Permanent Save */}
      {preview && (
        <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-3xs font-extrabold uppercase tracking-widest text-indigo-500">Step 4</span>
              <h2 className="text-base font-bold text-primary">
                Plain-Text Preview &amp; Validation ({preview.filename})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-2xs font-bold">
              <span className="rounded-full bg-elevated px-3 py-1 text-primary">{preview.total_rows} total</span>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-600 dark:text-emerald-300">
                {preview.valid_count} ready to save
              </span>
              {preview.duplicate_count > 0 && (
                <span className="rounded-full bg-amber-500/15 px-3 py-1 text-amber-600 dark:text-amber-300">
                  {preview.duplicate_count} duplicates skipped
                </span>
              )}
              {preview.error_count > 0 && (
                <span className="rounded-full bg-rose-500/15 px-3 py-1 text-rose-600 dark:text-rose-300">
                  {preview.error_count} row errors
                </span>
              )}
            </div>
          </div>

          {committed ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-sm font-bold text-primary">
                    Permanently Saved {committed.saved_count} Question(s) to AptRun Question Bank!
                  </p>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Batch <strong>{committed.batch.title}</strong> is stored in the database. Schedule your contest now with full AptRun proctoring.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => scheduleWithBatch(committed.batch)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
              >
                <CalendarClock className="h-4 w-4" />
                Schedule Contest with These Questions
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/40 p-3.5">
              <p className="text-xs text-text-secondary">
                {preview.valid_count > 0
                  ? `Ready to permanently save ${preview.valid_count} plain-text question(s) to the AptRun Question Bank.`
                  : "No valid new questions to save — fix row errors in your template and re-upload."}
              </p>
              <button
                type="button"
                disabled={preview.valid_count === 0 || committing}
                onClick={() => void handleCommit()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {committing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
                Save {preview.valid_count} Question(s) Permanently to DB
              </button>
            </div>
          )}

          {/* Row-by-row preview table */}
          <div className="max-h-96 overflow-auto rounded-xl border border-border-subtle">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-border-subtle bg-elevated text-3xs uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Plain-Text Question Preview</th>
                  <th className="px-3 py-2">Details / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {preview.rows.map((r) => (
                  <tr key={r.row_number} className="bg-surface">
                    <td className="px-3 py-2.5 font-mono text-2xs text-text-muted">#{r.row_number}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-3xs font-bold capitalize",
                          r.status === "valid"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                            : r.status === "duplicate"
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                        )}
                      >
                        {r.status === "valid" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : r.status === "duplicate" ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 max-w-md">
                      {preview.contest_format === "sql" ? (
                        <div className="space-y-0.5">
                          <p className="font-bold text-primary">{r.preview.title || "Untitled SQL"}</p>
                          <p className="line-clamp-2 text-2xs text-text-secondary">{r.preview.description}</p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-semibold text-primary whitespace-pre-wrap">{r.preview.question_text}</p>
                          {Array.isArray(r.preview.options) && (
                            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-3xs text-text-secondary">
                              {r.preview.options.map((opt, idx) => (
                                <span
                                  key={idx}
                                  className={cn(
                                    "rounded px-1.5 py-0.5",
                                    r.preview.correct_index === idx
                                      ? "bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-300"
                                      : "bg-elevated/60"
                                  )}
                                >
                                  {OPTION_LABELS[idx] ?? idx + 1}. {opt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-2xs">
                      {r.error ? (
                        <span className="font-semibold text-rose-600 dark:text-rose-300">{r.error}</span>
                      ) : preview.contest_format === "sql" ? (
                        <span className="text-text-secondary">
                          {r.preview.difficulty} · {r.preview.test_case_count ?? 2} sandbox-verified cases ·{" "}
                          {(r.preview.sample_columns ?? []).join(", ")}
                        </span>
                      ) : (
                        <span className="capitalize text-text-secondary">
                          {r.preview.category} · {r.preview.difficulty}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Step 5: Permanent Upload Batch History */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-subtle space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold text-primary">Uploaded Question Batches (Saved in DB)</h2>
          </div>
          <span className="text-3xs text-text-muted">{batches.length} batch(es)</span>
        </div>

        {loadingBatches ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading upload history...
          </div>
        ) : batches.length === 0 ? (
          <p className="py-6 text-center text-xs text-text-muted">
            No question batches uploaded yet. Download a template above to add your first batch.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
            {batches.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-primary">{b.title}</span>
                    <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-3xs font-bold uppercase text-indigo-600 dark:text-indigo-300">
                      {b.contest_format === "sql" ? "SQL" : b.track}
                    </span>
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-3xs font-bold text-emerald-600 dark:text-emerald-300">
                      +{b.saved_count} saved to bank
                    </span>
                  </div>
                  <p className="mt-0.5 text-3xs text-text-muted">
                    File: {b.original_filename} · Uploaded by {b.uploader?.name ?? "Staff"}
                    {b.college?.short_code ? ` (${b.college.short_code})` : ""} ·{" "}
                    {new Date(b.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => scheduleWithBatch(b)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-3xs font-bold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition-colors"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Schedule Contest
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
