"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  Layers,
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

const EASE = [0.22, 1, 0.36, 1] as const;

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
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE }}
        className="space-y-4"
      >
        {/* Top Hero Prompt Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/[0.07] via-surface to-sky-500/[0.06] p-4 shadow-[0_6px_22px_-12px_rgba(79,70,229,0.22)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent"
          />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5)] ring-1 ring-inset ring-white/25">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold tracking-tight text-primary">
                  How would you like to add questions for this contest?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Select whether to pick questions from AptRun&apos;s curated Question Bank or upload your own plain-text questions using a template. Both options run on the exact same exam screen and full AptRun proctoring.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Identical Proctoring
            </span>
          </div>
        </div>

        {/* Source Choice Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Option A: AptRun Question Bank */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.36, delay: 0.05, ease: EASE }}
            whileHover={{ y: -4 }}
            className="card-shine group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-b from-indigo-500/[0.04] via-surface to-surface p-4.5 sm:p-5 shadow-[0_8px_28px_-12px_rgba(39,47,92,0.16)] transition-all duration-300 hover:border-indigo-500/60 hover:shadow-[0_22px_44px_-14px_rgba(79,70,229,0.28)]"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-500/70 via-sky-500/70 to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-100"
            />
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-[0_10px_20px_-6px_rgba(79,70,229,0.55)] ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                  <Library className="h-5 w-5" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-3xs font-bold text-indigo-700 dark:text-indigo-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
                  All Formats · Instant Setup
                </span>
              </div>

              <div>
                <h3 className="text-15 font-bold tracking-tight text-primary">Use AptRun Question Bank</h3>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Schedule immediately using AptRun&apos;s pre-verified, placement-grade questions.
                </p>
              </div>

              <ul className="space-y-2 border-t border-border-subtle/80 pt-3 text-2xs text-text-secondary">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                  </span>
                  <span>
                    <strong className="text-primary">Supports all 4 formats:</strong> Coding (DSA), SQL, Coding + SQL, and Soft Skills (Combined, Aptitude, Reasoning, Verbal, Situational).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span>
                    <strong className="text-primary">171+ Ready-Made Papers:</strong> Attach a full paper, auto-fill by difficulty &amp; category, or hand-pick questions.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                    <ShieldCheck className="h-3 w-3" />
                  </span>
                  <span>
                    <strong className="text-primary">Full Proctoring &amp; Reports:</strong> Camera, fullscreen, tab-switch lock, and Excel results included.
                  </span>
                </li>
              </ul>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onChooseSource("aptrun_bank")}
              className="group/btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.6)] ring-1 ring-inset ring-white/20 transition-all duration-200 hover:brightness-110 hover:shadow-[0_14px_28px_-8px_rgba(79,70,229,0.72)] active:scale-[0.97]"
            >
              <span>Continue with AptRun Question Bank</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-1" />
            </motion.button>
          </motion.div>

          {/* Option B: Upload Your Own Questions */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.36, delay: 0.1, ease: EASE }}
            whileHover={{ y: -4 }}
            className="card-shine group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-violet-500/30 bg-gradient-to-b from-violet-500/[0.06] via-surface to-surface p-4.5 sm:p-5 shadow-[0_8px_28px_-12px_rgba(109,40,217,0.18)] transition-all duration-300 hover:border-violet-500/65 hover:shadow-[0_22px_44px_-14px_rgba(124,58,237,0.3)]"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-violet-500/75 via-fuchsia-500/60 to-transparent opacity-75 transition-opacity duration-300 group-hover:opacity-100"
            />
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_10px_20px_-6px_rgba(139,92,246,0.55)] ring-1 ring-inset ring-white/25 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
                  <Upload className="h-5 w-5" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/25 bg-violet-500/10 px-2.5 py-0.5 text-3xs font-bold text-violet-700 dark:text-violet-300">
                  <Database className="h-3 w-3" />
                  Grows Question Bank
                </span>
              </div>

              <div>
                <h3 className="text-15 font-bold tracking-tight text-primary">Upload Your Own Questions</h3>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Download our template, add your own questions in plain text, and save them permanently in the AptRun DB.
                </p>
              </div>

              <ul className="space-y-2 border-t border-border-subtle/80 pt-3 text-2xs text-text-secondary">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300">
                    <FileSpreadsheet className="h-3 w-3" />
                  </span>
                  <span>
                    <strong className="text-primary">Template Showcase First:</strong> See exactly which template is for Soft Skills / Aptitude / Reasoning / Verbal / Situational vs. SQL.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <Database className="h-3 w-3" />
                  </span>
                  <span>
                    <strong className="text-primary">Plain-Text &amp; Permanent DB Save:</strong> Uploaded text questions grow our shared question bank and render identically on student screens under the same proctoring.
                  </span>
                </li>
                <li className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.09] px-2.5 py-1.5 text-amber-800 dark:text-amber-200">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong>Coding (DSA) Excluded:</strong> Custom upload is not available for Coding questions — use AptRun Question Bank for Coding.
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-4 space-y-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onChooseSource("custom_upload")}
                className="group/btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(124,58,237,0.6)] ring-1 ring-inset ring-white/20 transition-all duration-200 hover:brightness-110 hover:shadow-[0_14px_28px_-8px_rgba(124,58,237,0.72)] active:scale-[0.97]"
              >
                <span>Upload Questions &amp; View Templates</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-1" />
              </motion.button>
              <Link
                href={uploadPageHref}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-elevated/70 px-3 py-2 text-2xs font-bold text-text-secondary transition-all duration-200 hover:border-violet-500/40 hover:bg-violet-500/[0.07] hover:text-primary active:scale-[0.98]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Full Template &amp; Upload Studio Page Directly</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </MotionConfig>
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
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      className={cn(
        "relative flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-2xl border px-3.5 py-2.5 shadow-subtle transition-colors duration-300",
        isUpload
          ? "border-violet-500/35 bg-gradient-to-r from-violet-500/12 via-indigo-500/[0.06] to-surface"
          : "border-indigo-500/30 bg-gradient-to-r from-indigo-500/10 via-sky-500/[0.05] to-surface"
      )}
    >
      <div className="flex items-center gap-2.5 text-xs">
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm ring-1 ring-inset ring-white/25 transition-all duration-300",
            isUpload
              ? "bg-gradient-to-br from-violet-500 to-purple-600 shadow-violet-500/30"
              : "bg-gradient-to-br from-indigo-500 to-blue-600 shadow-indigo-500/30"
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
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.95 }}
        onClick={onChangeStep}
        className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-3xs font-bold text-text-secondary shadow-subtle transition-all duration-200 hover:border-indigo-500/40 hover:text-primary active:scale-[0.95]"
      >
        <ArrowLeft className="h-3 w-3" />
        Change Source
      </motion.button>
    </motion.div>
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
  const toggleLayoutId = useId();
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

  const bankActive = source === "aptrun_bank" || isCodingOnly;
  const uploadActive = !isCodingOnly && source === "custom_upload";

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE }}
        className="relative overflow-hidden rounded-2xl border border-border-subtle bg-gradient-to-b from-elevated/60 via-surface to-surface p-4 shadow-[0_8px_24px_-12px_rgba(39,47,92,0.14)] space-y-3.5"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/45 to-transparent"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-tight text-primary">Question Source *</p>
            <p className="text-3xs text-text-muted">
              Switch smoothly between AptRun&apos;s curated bank or custom plain-text template uploads.
            </p>
          </div>
          {isCodingOnly && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-3xs font-bold text-amber-700 dark:text-amber-300 shadow-subtle">
              <Lock className="h-3 w-3" />
              Coding uses AptRun Bank only
            </span>
          )}
        </div>

        {/* Animated Segmented Card Toggle */}
        <div className="relative grid grid-cols-1 gap-2.5 rounded-2xl border border-border-subtle bg-elevated/70 p-1.5 sm:grid-cols-2">
          {/* Option 1: AptRun Question Bank */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSourceChange("aptrun_bank")}
            className={cn(
              "group relative flex items-start gap-3 rounded-xl p-3 text-left transition-colors duration-200 active:scale-[0.97]",
              bankActive ? "text-primary" : "text-text-secondary hover:text-primary"
            )}
          >
            {bankActive && (
              <motion.span
                layoutId={`source-pill-${toggleLayoutId}`}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-xl border border-indigo-500/45 bg-surface shadow-[0_8px_22px_-8px_rgba(79,70,229,0.32)] ring-1 ring-indigo-500/15"
              />
            )}
            <span
              className={cn(
                "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-300",
                bankActive
                  ? "border-transparent bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-[0_6px_14px_-4px_rgba(79,70,229,0.55)] scale-105"
                  : "border-border-subtle bg-surface text-text-secondary group-hover:border-indigo-500/35 group-hover:text-indigo-500"
              )}
            >
              <Library className="h-4 w-4" />
            </span>
            <span className="relative z-10 min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1.5">
                <span className="block text-xs font-bold text-primary">Use AptRun Question Bank</span>
                {bankActive && (
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-3xs text-text-muted">
                Select from curated papers, auto-fill categories, or pick problems
              </span>
            </span>
          </motion.button>

          {/* Option 2: Upload Your Own Questions */}
          <motion.button
            type="button"
            disabled={isCodingOnly}
            whileHover={isCodingOnly ? undefined : { y: -1 }}
            whileTap={isCodingOnly ? undefined : { scale: 0.97 }}
            onClick={() => !isCodingOnly && onSourceChange("custom_upload")}
            className={cn(
              "group relative flex items-start gap-3 rounded-xl p-3 text-left transition-colors duration-200",
              isCodingOnly
                ? "cursor-not-allowed opacity-55"
                : "active:scale-[0.97]",
              uploadActive ? "text-primary" : "text-text-secondary hover:text-primary"
            )}
          >
            {uploadActive && (
              <motion.span
                layoutId={`source-pill-${toggleLayoutId}`}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-xl border border-violet-500/50 bg-surface shadow-[0_8px_22px_-8px_rgba(124,58,237,0.34)] ring-1 ring-violet-500/20"
              />
            )}
            <span
              className={cn(
                "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-300",
                uploadActive
                  ? "border-transparent bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)] scale-105"
                  : isCodingOnly
                    ? "border-border-subtle bg-elevated text-text-muted"
                    : "border-border-subtle bg-surface text-text-secondary group-hover:border-violet-500/35 group-hover:text-violet-500"
              )}
            >
              {isCodingOnly ? <Lock className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            </span>
            <span className="relative z-10 min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1.5">
                <span className="block text-xs font-bold text-primary">Upload Your Own Questions</span>
                {uploadActive && (
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-3xs text-text-muted">
                {isCodingOnly
                  ? "Disabled for Coding (DSA) — select AptRun bank questions"
                  : "Download template, upload text questions & save permanently to DB"}
              </span>
            </span>
          </motion.button>
        </div>

        {/* Smoothly Animated Expandable Upload Guide & Saved Batches Panel */}
        <AnimatePresence initial={false}>
          {uploadActive && uploadParams && (
            <motion.div
              key="custom-upload-drawer"
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.32, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="space-y-3.5 rounded-2xl border border-violet-500/25 bg-gradient-to-b from-violet-500/[0.04] via-surface to-surface p-4 shadow-[0_10px_28px_-14px_rgba(124,58,237,0.22)]">
                {contestFormat === "coding_sql" && (
                  <div className="flex items-start gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-3xs text-sky-700 dark:text-sky-300">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      In <strong>Coding + SQL</strong> contests, template upload adds <strong>SQL problems</strong> (verified in sandbox). Coding (DSA) problems are still picked from the AptRun Bank below.
                    </span>
                  </div>
                )}

                {/* Template Guide Summary */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-primary">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300">
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                      </span>
                      <span>Template Guide for {TRACK_LABELS[targetTrack]}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-3xs font-bold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Plain Text Only · Same Proctoring
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-3xs">
                    <div
                      className={cn(
                        "rounded-xl border p-3 transition-all duration-200",
                        uploadParams.format === "soft_skills"
                          ? "border-violet-500/45 bg-violet-500/[0.06] shadow-subtle"
                          : "border-border-subtle bg-elevated/40 hover:bg-elevated/70"
                      )}
                    >
                      <p className="font-bold text-primary">1. Soft Skills / Aptitude MCQ Template</p>
                      <p className="mt-1 text-text-muted">
                        For Combined, Aptitude, Reasoning, Verbal &amp; Situational contests.
                      </p>
                      <p className="mt-1.5 rounded-md bg-surface/80 px-1.5 py-1 font-mono text-[10px] text-text-secondary border border-border-subtle/70">
                        category, difficulty, question_text, option_a..d, correct_option, explanation
                      </p>
                    </div>
                    <div
                      className={cn(
                        "rounded-xl border p-3 transition-all duration-200",
                        uploadParams.format === "sql"
                          ? "border-sky-500/45 bg-sky-500/[0.06] shadow-subtle"
                          : "border-border-subtle bg-elevated/40 hover:bg-elevated/70"
                      )}
                    >
                      <p className="font-bold text-primary">2. SQL Query Template</p>
                      <p className="mt-1 text-text-muted">
                        For SQL &amp; SQL part of Coding+SQL. Sandbox-verified before saving.
                      </p>
                      <p className="mt-1.5 rounded-md bg-surface/80 px-1.5 py-1 font-mono text-[10px] text-text-secondary border border-border-subtle/70">
                        title, difficulty, description, sql_schema, seed_sql_1, seed_sql_2, reference_sql
                      </p>
                    </div>
                    <div className="rounded-xl border border-dashed border-border-subtle bg-elevated/35 p-3 opacity-80">
                      <p className="flex items-center gap-1 font-bold text-primary">
                        <Lock className="h-3 w-3 text-amber-500" /> 3. Coding (DSA)
                      </p>
                      <p className="mt-1 text-text-muted">
                        No upload template — Coding questions always come from the AptRun Question Bank.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={fullUploadHref}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-3xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(124,58,237,0.55)] ring-1 ring-inset ring-white/20 transition-all duration-200 hover:brightness-110 active:scale-[0.97]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Open Upload &amp; Template Page
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      disabled={downloading !== null}
                      onClick={() => void handleDownloadTemplate("xlsx")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-3xs font-bold text-primary shadow-subtle transition-all duration-200 hover:border-indigo-500/40 hover:bg-surface-hover disabled:opacity-50 active:scale-[0.97]"
                    >
                      <Download className="h-3 w-3" />
                      {downloading === "xlsx" ? "Downloading..." : "Download .xlsx Template"}
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      disabled={downloading !== null}
                      onClick={() => void handleDownloadTemplate("csv")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-3xs font-bold text-text-secondary transition-all duration-200 hover:border-indigo-500/40 hover:text-primary disabled:opacity-50 active:scale-[0.97]"
                    >
                      <Download className="h-3 w-3" />
                      {downloading === "csv" ? "Downloading..." : "CSV"}
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => void loadBatches()}
                      disabled={loadingBatches}
                      className="ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-3xs font-bold text-text-muted transition-colors hover:bg-elevated hover:text-primary"
                      title="Refresh uploaded batches"
                    >
                      <RefreshCw className={cn("h-3 w-3", loadingBatches && "animate-spin")} />
                      Refresh
                    </motion.button>
                  </div>
                </div>

                {/* Saved Upload Batches Picker */}
                <div className="space-y-2 border-t border-border-subtle/80 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-3xs font-bold uppercase tracking-wider text-text-muted">
                      Saved Upload Batches ({targetFormat === "sql" ? "SQL" : "MCQs"} in DB)
                    </span>
                    {selectedBatch && (
                      <button
                        type="button"
                        onClick={() => onSelectBatch(null)}
                        className="text-3xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
                      >
                        Clear selection
                      </button>
                    )}
                  </div>

                  {batchError && <p className="text-3xs text-rose-500">{batchError}</p>}

                  {loadingBatches ? (
                    <p className="py-3 text-center text-3xs text-text-muted">Loading uploaded batches...</p>
                  ) : batches.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-subtle bg-elevated/35 p-3.5 text-center text-3xs text-text-muted">
                      No uploaded {targetFormat === "sql" ? "SQL" : "MCQ"} batches yet. Click{" "}
                      <strong className="text-primary">Open Upload &amp; Template Page</strong> above to download a template and upload your questions into the AptRun DB.
                    </div>
                  ) : (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      {batches.map((b) => {
                        const active = selectedBatch?.id === b.id;
                        return (
                          <motion.button
                            key={b.id}
                            type="button"
                            whileHover={{ x: 2 }}
                            whileTap={{ scale: 0.985 }}
                            onClick={() => onSelectBatch(active ? null : b)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-all duration-200 active:scale-[0.985]",
                              active
                                ? "border-violet-500 bg-violet-500/10 shadow-[0_6px_16px_-8px_rgba(124,58,237,0.35)] ring-1 ring-violet-500/30"
                                : "border-border-subtle bg-elevated/35 hover:border-violet-500/35 hover:bg-elevated/75"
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
                                "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-3xs font-bold transition-colors",
                                active
                                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm"
                                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              )}
                            >
                              {active ? <CheckCircle2 className="h-3 w-3" /> : <Database className="h-3 w-3" />}
                              {active ? "Selected" : `${b.saved_count} Qs`}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}
