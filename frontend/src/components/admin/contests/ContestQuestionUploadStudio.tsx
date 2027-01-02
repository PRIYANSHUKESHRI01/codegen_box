"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CalendarClock,
  Check,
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

const EASE = [0.22, 1, 0.36, 1] as const;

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
  tileGradient: string;
  softTone: string;
  activeRing: string;
}> = [
  {
    format: "soft_skills",
    track: "combined",
    title: "Soft Skills — Combined Paper",
    subtitle: "Mix of Aptitude, Reasoning, Verbal & Situational MCQs",
    icon: Brain,
    tileGradient: "from-violet-500 to-purple-600 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.6)]",
    softTone: "bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25",
    activeRing: "border-violet-500/60 bg-violet-500/[0.06] shadow-[0_14px_30px_-14px_rgba(139,92,246,0.35)]",
  },
  {
    format: "soft_skills",
    track: "aptitude",
    title: "Quantitative Aptitude Only",
    subtitle: "Aptitude MCQs (A/B/C/D) saved to bank",
    icon: Sparkles,
    tileGradient: "from-indigo-500 to-blue-600 shadow-[0_8px_18px_-6px_rgba(79,70,229,0.6)]",
    softTone: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
    activeRing: "border-indigo-500/60 bg-indigo-500/[0.06] shadow-[0_14px_30px_-14px_rgba(79,70,229,0.35)]",
  },
  {
    format: "soft_skills",
    track: "reasoning",
    title: "Logical Reasoning Only",
    subtitle: "Analytical & logical reasoning MCQs",
    icon: Brain,
    tileGradient: "from-amber-400 to-orange-500 shadow-[0_8px_18px_-6px_rgba(245,158,11,0.6)]",
    softTone: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
    activeRing: "border-amber-500/60 bg-amber-500/[0.06] shadow-[0_14px_30px_-14px_rgba(245,158,11,0.3)]",
  },
  {
    format: "soft_skills",
    track: "english",
    title: "Verbal / English Only",
    subtitle: "Grammar, reading comprehension & verbal MCQs",
    icon: FileText,
    tileGradient: "from-emerald-400 to-green-600 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.6)]",
    softTone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    activeRing: "border-emerald-500/60 bg-emerald-500/[0.06] shadow-[0_14px_30px_-14px_rgba(16,185,129,0.3)]",
  },
  {
    format: "soft_skills",
    track: "situational",
    title: "Situational Judgment Only",
    subtitle: "Workplace & behavioral MCQ scenarios",
    icon: ShieldCheck,
    tileGradient: "from-teal-400 to-cyan-600 shadow-[0_8px_18px_-6px_rgba(20,184,166,0.6)]",
    softTone: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/25",
    activeRing: "border-teal-500/60 bg-teal-500/[0.06] shadow-[0_14px_30px_-14px_rgba(20,184,166,0.3)]",
  },
  {
    format: "sql",
    track: "sql",
    title: "SQL Query Problems",
    subtitle: "Schema + 2 Seed Datasets + Reference SQL (Sandbox-verified)",
    icon: Database,
    tileGradient: "from-sky-400 to-indigo-600 shadow-[0_8px_18px_-6px_rgba(14,165,233,0.6)]",
    softTone: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25",
    activeRing: "border-sky-500/60 bg-sky-500/[0.06] shadow-[0_14px_30px_-14px_rgba(14,165,233,0.35)]",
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
  const trackHighlightId = useId();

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
  const [isDragging, setIsDragging] = useState(false);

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

  const activeCard = useMemo(
    () => TRACK_CARDS.find((c) => c.format === selectedFormat && c.track === selectedTrack) ?? TRACK_CARDS[0],
    [selectedFormat, selectedTrack]
  );

  const currentWorkflowStep = committed ? 4 : preview ? 4 : selectedFile ? 3 : 1;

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
      triggerToast(err instanceof ApiError ? err.message : "Template download failed.", "error");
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
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        {/* Top Hero Strip + Progress Indicator */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/[0.06] via-surface to-sky-500/[0.05] p-4 sm:p-5 shadow-[0_10px_30px_-14px_rgba(39,47,92,0.16)] space-y-4"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/55 to-transparent"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={contestsPageHref}
                className="group inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-bold text-text-secondary shadow-subtle transition-all duration-200 hover:border-indigo-500/40 hover:text-primary active:scale-[0.97]"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                Back to {portalLabel}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Plain-Text Mode · Permanent Question Bank · Full Exam Proctoring
              </span>
            </div>
            <span className="text-2xs text-text-muted">
              Questions uploaded here are permanently stored in AptRun&apos;s DB and displayed identically to built-in questions.
            </span>
          </div>

          {/* Interactive 4-step workflow bar */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1">
            {[
              { step: 1, label: "Select Template" },
              { step: 2, label: "Download & Fill" },
              { step: 3, label: "Upload & Validate" },
              { step: 4, label: "Save & Schedule" },
            ].map((item) => {
              const reached = currentWorkflowStep >= item.step;
              const active = currentWorkflowStep === item.step;
              return (
                <div
                  key={item.step}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-2xs transition-all duration-300",
                    active
                      ? "border-indigo-500/45 bg-surface shadow-[0_6px_18px_-8px_rgba(79,70,229,0.28)]"
                      : reached
                        ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                        : "border-border-subtle bg-surface/60 opacity-75"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold transition-colors",
                      committed && item.step === 4
                        ? "bg-emerald-500 text-white"
                        : active
                          ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
                          : reached
                            ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                            : "bg-elevated text-text-muted"
                    )}
                  >
                    {reached && !active ? <Check className="h-3 w-3" strokeWidth={3} /> : item.step}
                  </span>
                  <span className={cn("font-bold truncate", active ? "text-primary" : "text-text-secondary")}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Step 1: Choose Contest Template & Show Which Template Fits Which Contest */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.05, ease: EASE }}
          className="relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_10px_30px_-14px_rgba(39,47,92,0.14)] space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(79,70,229,0.5)]">
                01
              </span>
              <div>
                <span className="text-3xs font-extrabold uppercase tracking-widest text-indigo-500">Step 1</span>
                <h2 className="text-base font-bold tracking-tight text-primary">
                  Select Which Contest Template You Need
                </h2>
                <p className="text-xs text-text-secondary">
                  Each contest format has a dedicated plain-text template so questions appear cleanly on student exam screens.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-2xs text-amber-800 dark:text-amber-300 shadow-subtle">
              <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>Coding (DSA):</strong> AptRun Question Bank only (upload disabled)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TRACK_CARDS.map((card) => {
              const Icon = card.icon;
              const active = selectedFormat === card.format && selectedTrack === card.track;
              return (
                <motion.button
                  key={`${card.format}-${card.track}`}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.975 }}
                  onClick={() => handleSelectTrack(card.format, card.track)}
                  className={cn(
                    "group relative flex items-start gap-3 overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 active:scale-[0.975]",
                    active
                      ? card.activeRing
                      : "border-border-subtle bg-elevated/40 hover:border-indigo-500/35 hover:bg-surface hover:shadow-[0_12px_26px_-12px_rgba(39,47,92,0.18)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={`track-card-ring-${trackHighlightId}`}
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                      className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-indigo-500/20"
                    />
                  )}
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-300",
                      active
                        ? cn("border-transparent bg-gradient-to-br text-white ring-1 ring-inset ring-white/25 scale-105", card.tileGradient)
                        : cn(card.softTone, "group-hover:scale-105")
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="block text-xs font-bold text-primary">{card.title}</span>
                      {active && (
                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white shadow-sm">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-3xs text-text-muted">{card.subtitle}</span>
                  </span>
                </motion.button>
              );
            })}

            {/* Locked Coding Policy Card */}
            <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border-subtle bg-elevated/25 p-3.5 opacity-75">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-elevated text-text-muted">
                <Code2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-xs font-bold text-text-secondary">
                  <Lock className="h-3 w-3 text-amber-500" /> Coding (DSA) — AptRun Bank Only
                </span>
                <span className="mt-0.5 block text-3xs text-text-muted">
                  Multi-language judge harnesses require selecting Coding questions from the AptRun Question Bank.
                </span>
              </div>
            </div>
          </div>

          {/* Column Guide Table */}
          <AnimatePresence mode="wait">
            {activeTemplateSpec && (
              <motion.div
                key={activeTemplateSpec.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: EASE }}
                className="rounded-2xl border border-border-subtle bg-elevated/35 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                      <FileSpreadsheet className="h-4 w-4" />
                    </span>
                    <h3 className="text-xs font-bold text-primary">{activeTemplateSpec.title} — Column Format</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {activeTemplateSpec.text_only_notice}
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface shadow-subtle">
                  <table className="w-full text-left text-2xs">
                    <thead className="border-b border-border-subtle bg-elevated/70 text-3xs uppercase tracking-wider text-text-muted">
                      <tr>
                        <th className="px-3.5 py-2.5">Column</th>
                        <th className="px-3.5 py-2.5">Required</th>
                        <th className="px-3.5 py-2.5">Accepted Values (Plain Text)</th>
                        <th className="px-3.5 py-2.5">Purpose</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {activeTemplateSpec.columns.map((col) => (
                        <tr key={col.name} className="transition-colors hover:bg-elevated/45">
                          <td className="px-3.5 py-2.5 font-mono font-bold text-primary">{col.name}</td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold",
                                col.required
                                  ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/20"
                                  : "bg-elevated text-text-muted"
                              )}
                            >
                              {col.required ? "Required" : "Optional"}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-3xs text-text-secondary">{col.values}</td>
                          <td className="px-3.5 py-2.5 text-text-secondary">{col.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        {/* Step 2 & 3: Download Template + Upload Edited File */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Step 2 */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.1, ease: EASE }}
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_10px_30px_-14px_rgba(39,47,92,0.14)] space-y-4"
          >
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(14,165,233,0.45)]">
                  02
                </span>
                <div>
                  <span className="text-3xs font-extrabold uppercase tracking-widest text-sky-500">Step 2</span>
                  <h2 className="text-base font-bold tracking-tight text-primary">Download &amp; Edit Template</h2>
                  <p className="text-xs text-text-secondary">
                    Download the template for{" "}
                    <span className="inline-flex items-center rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-bold text-indigo-600 dark:text-indigo-300">
                      {activeCard.title}
                    </span>
                    , edit or add your text-only questions, and save.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.965 }}
                  disabled={downloading !== null}
                  onClick={() => void handleDownloadTemplate("xlsx")}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.6)] ring-1 ring-inset ring-white/20 transition-all duration-200 hover:brightness-110 disabled:opacity-60 active:scale-[0.965]"
                >
                  {downloading === "xlsx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  Download Excel Template (.xlsx)
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.965 }}
                  disabled={downloading !== null}
                  onClick={() => void handleDownloadTemplate("csv")}
                  className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-4 py-2.5 text-xs font-bold text-primary shadow-subtle transition-all duration-200 hover:border-indigo-500/40 hover:bg-surface-hover disabled:opacity-60 active:scale-[0.965]"
                >
                  {downloading === "csv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  Download Plain CSV (.csv)
                </motion.button>
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-elevated/45 p-3.5 text-2xs text-text-secondary space-y-1.5">
              <p className="font-bold text-primary">Rules before uploading:</p>
              <ul className="space-y-1.5">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>Keep the first header row intact (do not rename columns).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>Use plain UTF-8 text only — images, HTML tags, and embedded scripts are blocked.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>Existing duplicate questions in the AptRun bank are safely skipped without failing your batch.</span>
                </li>
              </ul>
            </div>
          </motion.section>

          {/* Step 3 */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.14, ease: EASE }}
            className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_10px_30px_-14px_rgba(39,47,92,0.14)] space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)]">
                03
              </span>
              <div>
                <span className="text-3xs font-extrabold uppercase tracking-widest text-violet-500">Step 3</span>
                <h2 className="text-base font-bold tracking-tight text-primary">Upload Edited Template</h2>
                <p className="text-xs text-text-secondary">
                  Upload or drop your completed <code className="font-mono">.xlsx</code>, <code className="font-mono">.csv</code>, or delimited <code className="font-mono">.txt</code> file to validate &amp; preview.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="upload-batch-title" className="mb-1.5 block text-2xs font-bold text-text-secondary">
                Batch Name (for your reference &amp; scheduling)
              </label>
              <input
                id="upload-batch-title"
                type="text"
                value={batchTitle}
                onChange={(e) => setBatchTitle(e.target.value)}
                placeholder={`e.g. Campus Placement ${selectedTrack} Set`}
                className="w-full rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5 text-xs text-primary outline-none transition-all focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void runPreview(file);
              }}
              className={cn(
                "group flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 active:scale-[0.99]",
                isDragging
                  ? "border-violet-500 bg-violet-500/10 shadow-[0_0_0_4px_rgba(139,92,246,0.14)] scale-[1.01]"
                  : selectedFile
                    ? "border-emerald-500/50 bg-emerald-500/[0.04] hover:border-emerald-500"
                    : "border-border-strong bg-elevated/35 hover:border-violet-500/60 hover:bg-violet-500/[0.05]"
              )}
            >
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
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105",
                  selectedFile
                    ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]"
                    : "bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]"
                )}
              >
                {previewing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : selectedFile ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-primary">
                  {previewing
                    ? "Parsing & verifying questions..."
                    : selectedFile
                      ? `Selected: ${selectedFile.name}`
                      : "Drag & drop or click to choose .xlsx, .csv, or .txt file"}
                </p>
                <p className="text-3xs text-text-muted mt-0.5">
                  Max 5 MB · Dry-run preview runs automatically before saving
                </p>
              </div>
            </label>

            <AnimatePresence>
              {previewError && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
                >
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{previewError}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        </div>

        {/* Step 4: Dry-Run Preview & Permanent Save */}
        <AnimatePresence>
          {preview && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_12px_34px_-14px_rgba(39,47,92,0.16)] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)]">
                    04
                  </span>
                  <div>
                    <span className="text-3xs font-extrabold uppercase tracking-widest text-emerald-500">Step 4</span>
                    <h2 className="text-base font-bold tracking-tight text-primary">
                      Plain-Text Preview &amp; Validation ({preview.filename})
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-2xs font-bold">
                  <span className="rounded-full border border-border-subtle bg-elevated px-3 py-1 text-primary">
                    {preview.total_rows} total
                  </span>
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/15 px-3 py-1 text-emerald-700 dark:text-emerald-300">
                    {preview.valid_count} ready to save
                  </span>
                  {preview.duplicate_count > 0 && (
                    <span className="rounded-full border border-amber-500/25 bg-amber-500/15 px-3 py-1 text-amber-700 dark:text-amber-300">
                      {preview.duplicate_count} duplicates skipped
                    </span>
                  )}
                  {preview.error_count > 0 && (
                    <span className="rounded-full border border-rose-500/25 bg-rose-500/15 px-3 py-1 text-rose-700 dark:text-rose-300">
                      {preview.error_count} row errors
                    </span>
                  )}
                </div>
              </div>

              {committed ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/12 via-teal-500/[0.06] to-surface p-4 shadow-[0_10px_28px_-12px_rgba(16,185,129,0.28)]"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-primary">
                        Permanently Saved {committed.saved_count} Question(s) to AptRun Question Bank!
                      </p>
                      <p className="text-xs text-text-secondary mt-0.5">
                        Batch <strong>{committed.batch.title}</strong> is stored in the database
                        {selectedFormat === "soft_skills"
                          ? " and published as a tagged Question Set in the shared AptRun Question Bank."
                          : "."}{" "}
                        Schedule your contest now with full AptRun proctoring.
                      </p>
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.965 }}
                    onClick={() => scheduleWithBatch(committed.batch)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(5,150,105,0.65)] ring-1 ring-inset ring-white/20 transition-all hover:brightness-110 active:scale-[0.965]"
                  >
                    <CalendarClock className="h-4 w-4" />
                    Schedule Contest with These Questions
                    <ArrowRight className="h-4 w-4" />
                  </motion.button>
                </motion.div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/20 bg-elevated/50 p-4">
                  <p className="text-xs text-text-secondary">
                    {preview.valid_count > 0
                      ? `Ready to permanently save ${preview.valid_count} plain-text question(s) to the AptRun Question Bank.`
                      : "No valid new questions to save — fix row errors in your template and re-upload."}
                  </p>
                  <motion.button
                    type="button"
                    whileHover={preview.valid_count > 0 && !committing ? { y: -2 } : undefined}
                    whileTap={preview.valid_count > 0 && !committing ? { scale: 0.965 } : undefined}
                    disabled={preview.valid_count === 0 || committing}
                    onClick={() => void handleCommit()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.6)] ring-1 ring-inset ring-white/20 transition-all hover:brightness-110 disabled:opacity-50 active:scale-[0.965]"
                  >
                    {committing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
                    Save {preview.valid_count} Question(s) Permanently to DB
                  </motion.button>
                </div>
              )}

              {/* Row-by-row preview table */}
              <div className="max-h-96 overflow-auto rounded-xl border border-border-subtle shadow-subtle">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-border-subtle bg-elevated/95 backdrop-blur-sm text-3xs uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="px-3.5 py-2.5">Row</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Plain-Text Question Preview</th>
                      <th className="px-3.5 py-2.5">Details / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {preview.rows.map((r) => (
                      <tr key={r.row_number} className="bg-surface transition-colors hover:bg-elevated/45">
                        <td className="px-3.5 py-2.5 font-mono text-2xs text-text-muted">#{r.row_number}</td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-3xs font-bold capitalize",
                              r.status === "valid"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : r.status === "duplicate"
                                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                  : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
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
                        <td className="px-3.5 py-2.5 max-w-md">
                          {preview.contest_format === "sql" ? (
                            <div className="space-y-0.5">
                              <p className="font-bold text-primary">{r.preview.title || "Untitled SQL"}</p>
                              <p className="line-clamp-2 text-2xs text-text-secondary">{r.preview.description}</p>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <p className="font-semibold text-primary whitespace-pre-wrap">{r.preview.question_text}</p>
                              {Array.isArray(r.preview.options) && (
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-3xs text-text-secondary">
                                  {r.preview.options.map((opt, idx) => (
                                    <span
                                      key={idx}
                                      className={cn(
                                        "rounded-lg border px-2 py-1",
                                        r.preview.correct_index === idx
                                          ? "border-emerald-500/35 bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300"
                                          : "border-border-subtle/70 bg-elevated/50"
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
                        <td className="px-3.5 py-2.5 text-2xs">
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
            </motion.section>
          )}
        </AnimatePresence>

        {/* Step 5: Permanent Upload Batch History */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.18, ease: EASE }}
          className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-[0_10px_30px_-14px_rgba(39,47,92,0.14)] space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300">
                <History className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-primary">Uploaded Question Batches (Saved in DB)</h2>
                <p className="text-3xs text-text-muted">Reuse any uploaded batch directly in a new proctored contest.</p>
              </div>
            </div>
            <span className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-3xs font-bold text-text-secondary">
              {batches.length} batch(es)
            </span>
          </div>

          {loadingBatches ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              Loading upload history...
            </div>
          ) : batches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle bg-elevated/35 py-8 text-center text-xs text-text-muted">
              No question batches uploaded yet. Download a template above to add your first batch.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle">
              {batches.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3.5 transition-colors hover:bg-elevated/45"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-primary">{b.title}</span>
                      <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-3xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
                        {b.contest_format === "sql" ? "SQL" : b.track}
                      </span>
                      <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                        +{b.saved_count} saved to bank
                      </span>
                    </div>
                    <p className="mt-1 text-3xs text-text-muted">
                      File: {b.original_filename} · Uploaded by {b.uploader?.name ?? "Staff"}
                      {b.college?.short_code ? ` (${b.college.short_code})` : ""} ·{" "}
                      {new Date(b.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </p>
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => scheduleWithBatch(b)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-3xs font-bold text-indigo-700 dark:text-indigo-300 shadow-subtle transition-all duration-200 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:border-transparent active:scale-[0.96]"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Schedule Contest
                  </motion.button>
                </div>
              ))}
            </div>
          )}
        </motion.section>
      </div>
    </MotionConfig>
  );
}
