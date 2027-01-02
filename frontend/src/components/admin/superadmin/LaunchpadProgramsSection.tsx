"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  Loader2,
  Mail,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Shuffle,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatPushTimestamp } from "@/lib/formatPushTime";
import { cn } from "@/lib/utils";
import type {
  CollegeAssessmentBuilderOptions,
  LaunchpadProgramSummary,
  LaunchpadResultRow,
  LaunchpadTrack,
  TargetScopeConfig,
  TargetStudentOption,
} from "@/types/collegeAssessment";
import { LaunchpadStudentProctoringGallery } from "./LaunchpadStudentProctoringGallery";

interface Props {
  options: CollegeAssessmentBuilderOptions | null;
  optionsError?: string | null;
  ensureOptions: (force?: boolean) => Promise<CollegeAssessmentBuilderOptions | null>;
  refreshNonce?: number;
  triggerToast: (msg: string, tone?: "success" | "error") => void;
}

export function LaunchpadProgramsSection({ options, optionsError, ensureOptions, refreshNonce = 0, triggerToast }: Props) {
  const [programs, setPrograms] = useState<LaunchpadProgramSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<"all" | "published" | "draft" | "closed">("all");

  // Publish / Target Wizard Modal
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardProgramSlug, setWizardProgramSlug] = useState<string | null>(null);
  const [wizardTrack, setWizardTrack] = useState<LaunchpadTrack>("tech");
  const [wizardTitle, setWizardTitle] = useState("Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026");
  const [wizardDays, setWizardDays] = useState(21);
  const [collegeIds, setCollegeIds] = useState<number[]>([]);
  const [departmentCodes, setDepartmentCodes] = useState<string[]>([]);
  const [branchCodes, setBranchCodes] = useState<string[]>([]);
  const [studentMode, setStudentMode] = useState<"all_matching" | "selected">("all_matching");
  const [userIds, setUserIds] = useState<number[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [matchingStudents, setMatchingStudents] = useState<TargetStudentOption[]>([]);
  const [matchingTotal, setMatchingTotal] = useState(0);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LaunchpadProgramSummary | null>(null);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState<1 | 2>(1);

  // Results & CSV Drawer
  const [resultsSlug, setResultsSlug] = useState<string | null>(null);
  const [resultsProgram, setResultsProgram] = useState<LaunchpadProgramSummary | null>(null);
  const [resultsSummary, setResultsSummary] = useState<{
    enrolled: number;
    in_progress: number;
    completed: number;
    readiness_qualified: number;
    fully_qualified: number;
    avg_program_score: number | null;
  } | null>(null);
  const [resultsRows, setResultsRows] = useState<LaunchpadResultRow[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [filterCollegeId, setFilterCollegeId] = useState("");
  const [filterBranchCode, setFilterBranchCode] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterQualification, setFilterQualification] = useState("");
  const [filterMinReadiness, setFilterMinReadiness] = useState("");
  const [filterMinAvgScore, setFilterMinAvgScore] = useState("");
  const [filterSort, setFilterSort] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [onlyFlaggedOrProctored, setOnlyFlaggedOrProctored] = useState(false);
  const [pushMailOpen, setPushMailOpen] = useState(false);
  const [pushingMailKey, setPushingMailKey] = useState<string | null>(null);
  const [singleMailQuery, setSingleMailQuery] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);
  const [selectedStudentRow, setSelectedStudentRow] = useState<LaunchpadResultRow | null>(null);
  const [grantingReaccessKey, setGrantingReaccessKey] = useState<string | null>(null);
  const [adjustingSlotIdx, setAdjustingSlotIdx] = useState<number | null>(null);
  const [adjustSoftSkill, setAdjustSoftSkill] = useState("");
  const [adjustCoding, setAdjustCoding] = useState("");
  const [adjustInterview, setAdjustInterview] = useState("");
  const [adjustDeduction, setAdjustDeduction] = useState("0");
  const [adjustReason, setAdjustReason] = useState("");
  const [savingAdjustment, setSavingAdjustment] = useState(false);

  const openAdjustSlot = (idx: number, slot: LaunchpadResultRow["assessment_1"]) => {
    setAdjustingSlotIdx(idx);
    setAdjustSoftSkill(slot.soft_skill_score_percent !== null ? String(slot.soft_skill_score_percent) : "");
    setAdjustCoding(slot.coding_score_percent !== null ? String(slot.coding_score_percent) : "");
    setAdjustInterview(slot.interview_score_percent !== null ? String(slot.interview_score_percent) : "");
    setAdjustDeduction(String(slot.score_deduction_percent ?? 0));
    setAdjustReason(slot.score_adjustment_reason ?? "");
  };

  const handleSaveSlotAdjustment = async (
    userId: number,
    collegeAssessmentId: number,
    slotNum: number,
    resetToRaw = false
  ) => {
    if (!resultsSlug) return;
    try {
      setSavingAdjustment(true);
      const payload = resetToRaw
        ? { reset_to_raw: true }
        : {
            ...(adjustSoftSkill.trim() !== "" ? { soft_skill_score_percent: Number(adjustSoftSkill) } : {}),
            ...(adjustCoding.trim() !== "" ? { coding_score_percent: Number(adjustCoding) } : {}),
            ...(adjustInterview.trim() !== "" ? { interview_score_percent: Number(adjustInterview) } : {}),
            score_deduction_percent: Number(adjustDeduction || 0),
            reason: adjustReason.trim() || null,
          };
      const res = await api.post<{
        message: string;
        assignment: {
          status: LaunchpadResultRow["assessment_1"]["status"];
          soft_skill_score_percent: number | null;
          coding_score_percent: number | null;
          interview_score_percent: number | null;
          raw_overall_score_percent: number | null;
          score_deduction_percent: number;
          score_adjustment_reason: string | null;
          score_adjusted_at: string | null;
          overall_score_percent: number | null;
        };
      }>(
        `/superadmin/launchpad-programs/${encodeURIComponent(resultsSlug)}/students/${userId}/adjust-score/${collegeAssessmentId}`,
        payload
      );
      triggerToast(res.message || `Marks updated for Assessment ${slotNum}.`, "success");
      setAdjustingSlotIdx(null);
      await loadResults(resultsSlug);
      setSelectedStudentRow((prev) => {
        if (!prev || prev.student.id !== userId) return prev;
        const slotKey = `assessment_${slotNum}` as "assessment_1" | "assessment_2" | "assessment_3";
        const updatedSlot = {
          ...prev[slotKey],
          status: res.assignment.status,
          soft_skill_score_percent: res.assignment.soft_skill_score_percent,
          coding_score_percent: res.assignment.coding_score_percent,
          interview_score_percent: res.assignment.interview_score_percent,
          raw_overall_score_percent: res.assignment.raw_overall_score_percent,
          score_deduction_percent: res.assignment.score_deduction_percent,
          score_adjustment_reason: res.assignment.score_adjustment_reason,
          score_adjusted_at: res.assignment.score_adjusted_at,
          overall_score_percent: res.assignment.overall_score_percent,
        };
        const updatedRow = { ...prev, [slotKey]: updatedSlot };
        const scores = [
          updatedRow.assessment_1.overall_score_percent,
          updatedRow.assessment_2.overall_score_percent,
          updatedRow.assessment_3.overall_score_percent,
        ].filter((v): v is number => v !== null);
        updatedRow.program_avg_score = scores.length
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
          : null;
        return updatedRow;
      });
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to update marks.", "error");
    } finally {
      setSavingAdjustment(false);
    }
  };

  const handleGrantReaccess = async (
    userId: number,
    collegeAssessmentId: number,
    studentName: string | null | undefined,
    slotNum: number
  ) => {
    if (!resultsSlug) return;
    const key = `${userId}:${collegeAssessmentId}`;
    try {
      setGrantingReaccessKey(key);
      const res = await api.post<{ message: string }>(
        `/superadmin/launchpad-programs/${encodeURIComponent(resultsSlug)}/students/${userId}/reaccess/${collegeAssessmentId}`
      );
      triggerToast(res.message || `Re-access granted to ${studentName || "student"} for Assessment ${slotNum}.`, "success");
      await loadResults(resultsSlug);
      setSelectedStudentRow((prev) => {
        if (!prev || prev.student.id !== userId) return prev;
        const slotKey = `assessment_${slotNum}` as "assessment_1" | "assessment_2" | "assessment_3";
        return {
          ...prev,
          [slotKey]: {
            ...prev[slotKey],
            abandoned_locked: false,
            abandoned_lock_reason: null,
            blocked_by_proctoring: false,
            reaccess_granted: true,
            reaccess_count: (prev[slotKey].reaccess_count ?? 0) + 1,
          },
        };
      });
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to grant re-access.", "error");
    } finally {
      setGrantingReaccessKey(null);
    }
  };

  const loadPrograms = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get<{ programs: LaunchpadProgramSummary[] }>("/superadmin/launchpad-programs");
      setPrograms(res.programs ?? []);
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to load Launchpad 2026 campaigns.", "error");
    } finally {
      setLoading(false);
    }
  }, [triggerToast]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms, refreshNonce]);

  useEffect(() => {
    if (!wizardOpen) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoadingStudents(true);
      try {
        const params = new URLSearchParams();
        collegeIds.forEach((id) => params.append("college_ids[]", String(id)));
        departmentCodes.forEach((d) => params.append("department_codes[]", d));
        branchCodes.forEach((b) => params.append("branch_codes[]", b));
        if (studentSearch.trim()) params.set("q", studentSearch.trim());
        params.set("limit", "400");
        const res = await api.get<{ students: TargetStudentOption[]; total: number }>(
          `/superadmin/college-assessments/students?${params.toString()}`
        );
        if (!cancelled) {
          setMatchingStudents(res.students ?? []);
          setMatchingTotal(res.total ?? 0);
        }
      } catch {
        if (!cancelled) {
          setMatchingStudents([]);
          setMatchingTotal(0);
        }
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [wizardOpen, collegeIds, departmentCodes, branchCodes, studentSearch]);

  const openPublishWizard = (program?: LaunchpadProgramSummary) => {
    if (program) {
      const scope: TargetScopeConfig = program.target_scope ?? {};
      setWizardProgramSlug(program.slug);
      setWizardTrack(program.track);
      setWizardTitle(program.title);
      setWizardDays(program.duration_days);
      setCollegeIds(scope.college_ids ?? []);
      setDepartmentCodes(scope.department_codes ?? []);
      setBranchCodes(scope.branch_codes ?? []);
      setStudentMode(scope.student_mode ?? "all_matching");
      setUserIds(scope.user_ids ?? []);
    } else {
      setWizardProgramSlug(null);
      setWizardTrack("tech");
      setWizardTitle("Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026");
      setWizardDays(21);
      setCollegeIds([]);
      setDepartmentCodes([]);
      setBranchCodes([]);
      setStudentMode("all_matching");
      setUserIds([]);
    }
    setWizardOpen(true);
    if (!options) {
      void ensureOptions();
    }
  };

  const handlePublishWizardSubmit = async () => {
    const scope: TargetScopeConfig = {
      college_ids: collegeIds,
      department_codes: departmentCodes,
      branch_codes: branchCodes,
      student_mode: studentMode,
      user_ids: studentMode === "selected" ? userIds : [],
    };
    if (studentMode === "selected" && userIds.length === 0) {
      triggerToast("Select at least one student or choose All Matching Students.", "error");
      return;
    }

    try {
      setSubmitting(true);
      if (wizardProgramSlug) {
        const res = await api.post<{ message: string }>(
          `/superadmin/launchpad-programs/${wizardProgramSlug}/publish`,
          {
            track: wizardTrack,
            duration_days: wizardDays,
            target_scope: scope,
          }
        );
        triggerToast(res.message, "success");
      } else {
        const res = await api.post<{ message: string }>("/superadmin/launchpad-programs", {
          title: wizardTitle.trim() || "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
          track: wizardTrack,
          duration_days: wizardDays,
          publish_now: true,
          target_scope: scope,
        });
        triggerToast(res.message, "success");
      }
      setWizardOpen(false);
      await loadPrograms();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to publish Launchpad campaign.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemind = async (slug: string) => {
    try {
      setBusyActionKey(`remind:${slug}`);
      const res = await api.post<{
        message: string;
        reminded_count?: number;
        last_reminded_at?: string | null;
        last_reminded_count?: number | null;
      }>(`/superadmin/launchpad-programs/${slug}/remind`);
      triggerToast(res.message, "success");
      const at = res.last_reminded_at ?? new Date().toISOString();
      const cnt = res.last_reminded_count ?? res.reminded_count ?? null;
      setPrograms((prev) =>
        prev.map((item) =>
          item.slug === slug ? { ...item, last_reminded_at: at, last_reminded_count: cnt } : item
        )
      );
      if (resultsSlug === slug) {
        setResultsProgram((prev) => (prev ? { ...prev, last_reminded_at: at, last_reminded_count: cnt } : prev));
      }
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to send deadline reminder.", "error");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handlePushMail = async (
    targetMode: "not_attempted" | "incomplete" | "all" | "selected",
    opts?: { userId?: number; studentEmail?: string | null; query?: string }
  ) => {
    if (!resultsSlug) return;
    const actionKey = opts?.userId ? `user:${opts.userId}` : `mode:${targetMode}`;
    try {
      setPushingMailKey(actionKey);
      const res = await api.post<{
        queued: number;
        sent_immediately?: number;
        mode?: string;
        last_push_mail_at?: string | null;
        last_push_mail_mode?: string | null;
        last_push_mail_count?: number | null;
        message: string;
      }>(
        `/superadmin/launchpad-programs/${encodeURIComponent(resultsSlug)}/push-mail`,
        {
          target_mode: targetMode,
          ...(opts?.userId ? { user_ids: [opts.userId] } : {}),
          ...(filterCollegeId ? { college_id: Number(filterCollegeId) } : {}),
          ...(filterBranchCode ? { branch_code: filterBranchCode } : {}),
          ...(opts?.query?.trim()
            ? { q: opts.query.trim() }
            : !opts?.userId && filterSearch.trim()
            ? { q: filterSearch.trim() }
            : {}),
        }
      );
      triggerToast(res.message || "Push email dispatched.", res.queued > 0 ? "success" : "error");
      if (res.queued > 0) {
        const at = res.last_push_mail_at ?? new Date().toISOString();
        const modeVal = res.last_push_mail_mode ?? res.mode ?? targetMode;
        const countVal = res.last_push_mail_count ?? res.queued;
        setPrograms((prev) =>
          prev.map((item) =>
            item.slug === resultsSlug
              ? { ...item, last_push_mail_at: at, last_push_mail_mode: modeVal, last_push_mail_count: countVal }
              : item
          )
        );
        setResultsProgram((prev) =>
          prev
            ? { ...prev, last_push_mail_at: at, last_push_mail_mode: modeVal, last_push_mail_count: countVal }
            : prev
        );
        if (opts?.userId) {
          setResultsRows((prev) =>
            prev.map((row) => (row.student.id === opts.userId ? { ...row, last_reminded_at: at } : row))
          );
        }
      }
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to send push mail.", "error");
    } finally {
      setPushingMailKey(null);
    }
  };

  const handleClose = async (slug: string) => {
    try {
      setBusyActionKey(`close:${slug}`);
      await api.post(`/superadmin/launchpad-programs/${slug}/close`);
      triggerToast("Campaign closed.", "success");
      await loadPrograms();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to close campaign.", "error");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleUnpublish = async (slug: string) => {
    try {
      setBusyActionKey(`unpublish:${slug}`);
      const res = await api.post<{ message: string }>(`/superadmin/launchpad-programs/${slug}/unpublish`);
      triggerToast(res.message, "success");
      await loadPrograms();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to unpublish campaign.", "error");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleToggleScoresPublished = async (slug: string, publish: boolean) => {
    try {
      setBusyActionKey(`scores:${slug}`);
      const endpoint = publish ? "publish-scores" : "unpublish-scores";
      const res = await api.post<{ message: string; program?: LaunchpadProgramSummary }>(
        `/superadmin/launchpad-programs/${slug}/${endpoint}`
      );
      triggerToast(res.message || (publish ? "Scores published to students." : "Scores hidden from students."), "success");
      setPrograms((prev) =>
        prev.map((item) => (item.slug === slug ? { ...item, scores_published: publish } : item))
      );
      if (resultsSlug === slug) {
        setResultsProgram((prev) => (prev ? { ...prev, scores_published: publish } : prev));
      }
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Failed to update score visibility.", "error");
    } finally {
      setBusyActionKey(null);
    }
  };

  const openDeleteConfirm = (program: LaunchpadProgramSummary) => {
    setDeleteTarget(program);
    setDeleteConfirmStep(1);
  };

  const closeDeleteConfirm = () => {
    if (deleteTarget && busyActionKey === `delete:${deleteTarget.slug}`) return;
    setDeleteTarget(null);
    setDeleteConfirmStep(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const slug = deleteTarget.slug;
    try {
      setBusyActionKey(`delete:${slug}`);
      const res = await api.delete<{ message?: string }>(`/superadmin/launchpad-programs/${encodeURIComponent(slug)}`);
      triggerToast(res?.message || "Launchpad program deleted.", "success");
      setDeleteTarget(null);
      setDeleteConfirmStep(1);
      if (resultsSlug === slug) {
        setSelectedStudentRow(null);
        setResultsSlug(null);
      }
      await loadPrograms();
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "Unable to delete campaign.", "error");
    } finally {
      setBusyActionKey(null);
    }
  };

  const buildResultsParams = useCallback(
    (overrides?: {
      cid?: string;
      branch?: string;
      st?: string;
      qual?: string;
      minReady?: string;
      minAvg?: string;
      sort?: string;
      q?: string;
    }) => {
      const params = new URLSearchParams();
      const cid = overrides?.cid ?? filterCollegeId;
      const branch = overrides?.branch ?? filterBranchCode;
      const st = overrides?.st ?? filterStatus;
      const qual = overrides?.qual ?? filterQualification;
      const minReady = overrides?.minReady ?? filterMinReadiness;
      const minAvg = overrides?.minAvg ?? filterMinAvgScore;
      const sort = overrides?.sort ?? filterSort;
      const q = overrides?.q ?? filterSearch;
      if (cid) params.set("college_id", cid);
      if (branch) params.set("branch_code", branch);
      if (st) params.set("status", st);
      if (qual) params.set("qualification", qual);
      if (minReady !== "") params.set("min_readiness", minReady);
      if (minAvg !== "") params.set("min_avg_score", minAvg);
      if (sort) params.set("sort", sort);
      if (q.trim()) params.set("q", q.trim());
      return params;
    },
    [filterCollegeId, filterBranchCode, filterStatus, filterQualification, filterMinReadiness, filterMinAvgScore, filterSort, filterSearch]
  );

  const loadResults = useCallback(
    async (
      slug: string,
      overrides?: {
        cid?: string;
        branch?: string;
        st?: string;
        qual?: string;
        minReady?: string;
        minAvg?: string;
        sort?: string;
        q?: string;
      }
    ) => {
      try {
        setResultsLoading(true);
        if (!options) {
          void ensureOptions();
        }
        const qs = buildResultsParams(overrides).toString();
        const res = await api.get<{
          program: LaunchpadProgramSummary;
          summary: {
            enrolled: number;
            in_progress: number;
            completed: number;
            readiness_qualified: number;
            fully_qualified: number;
            avg_program_score: number | null;
          };
          rows: LaunchpadResultRow[];
        }>(`/superadmin/launchpad-programs/${slug}${qs ? `?${qs}` : ""}`);
        setResultsProgram(res.program);
        setResultsSummary(res.summary);
        setResultsRows(res.rows ?? []);
      } catch (err) {
        triggerToast(err instanceof ApiError ? err.message : "Failed to load campaign results.", "error");
      } finally {
        setResultsLoading(false);
      }
    },
    [ensureOptions, buildResultsParams, triggerToast]
  );

  const openResults = async (slug: string) => {
    setFilterCollegeId("");
    setFilterBranchCode("");
    setFilterStatus("");
    setFilterQualification("");
    setFilterMinReadiness("");
    setFilterMinAvgScore("");
    setFilterSort("");
    setFilterSearch("");
    setOnlyFlaggedOrProctored(false);
    setPushMailOpen(false);
    setSingleMailQuery("");
    setResultsSlug(slug);
    await loadResults(slug, { cid: "", branch: "", st: "", qual: "", minReady: "", minAvg: "", sort: "", q: "" });
  };

  const handleExportCsv = async (userId?: number | null, studentName?: string | null) => {
    if (!resultsSlug) return;
    try {
      setExportingCsv(true);
      const params = userId ? new URLSearchParams({ user_id: String(userId) }) : buildResultsParams();
      const qs = params.toString();
      const blob = await api.getFile(`/superadmin/launchpad-programs/${resultsSlug}/export${qs ? `?${qs}` : ""}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = studentName
        ? studentName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : "";
      a.download = userId
        ? `${resultsSlug}-${safeName || `student-${userId}`}-scorecard.csv`
        : `${resultsSlug}-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      triggerToast(userId ? "Individual student CSV exported." : "Program CSV scorecard exported.", "success");
    } catch (err) {
      triggerToast(err instanceof ApiError ? err.message : "CSV export failed.", "error");
    } finally {
      setExportingCsv(false);
    }
  };

  const filteredBranches = useMemo(() => {
    if (!options) return [];
    if (departmentCodes.length === 0) return options.branches;
    return options.branches.filter((b) => departmentCodes.includes(b.department_code));
  }, [options, departmentCodes]);

  const visiblePrograms = useMemo(() => {
    if (statusTab === "all") return programs;
    return programs.filter((p) => p.status === statusTab);
  }, [programs, statusTab]);

  const statusCounts = useMemo(
    () => ({
      all: programs.length,
      published: programs.filter((p) => p.status === "published").length,
      draft: programs.filter((p) => p.status === "draft").length,
      closed: programs.filter((p) => p.status === "closed").length,
    }),
    [programs]
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-50/45 via-surface to-emerald-50/30 p-6 shadow-[0_12px_32px_-12px_rgba(79,70,229,0.16),0_2px_8px_-2px_rgba(15,23,42,0.05)] space-y-5 transition-all duration-300 hover:shadow-[0_16px_38px_-14px_rgba(79,70,229,0.22),0_4px_12px_-2px_rgba(15,23,42,0.07)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500" />
      <div className="relative flex flex-wrap items-start justify-between gap-4 pt-1">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700 shadow-sm">
              <Rocket className="h-3.5 w-3.5" /> Launchpad 2026 Campaign
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 shadow-sm">
              <Shuffle className="h-3.5 w-3.5" /> Set 1 / 2 / 3 Rotation &middot; Dual-Cam Proctored
            </span>
          </div>
          <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-primary">
            Mellow Vault Multi-Disciplinary Internship &amp; Launchpad Program 2026
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-text-muted max-w-3xl">
            Publish 3 proctored assessments per track with automatic Set 1 / Set 2 / Set 3 rotation across college cohorts, 60%+ Readiness Score tracking, live student countdown timers (21 days Tech / 5 days Non-Tech), reminders, and CSV export.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPublishWizard()}
          className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-pill bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-4px_rgba(79,70,229,0.65)] hover:brightness-105 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          New Launchpad Campaign
        </button>
      </div>

      {!loading && programs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: `All (${statusCounts.all})` },
              { key: "published", label: `Published (${statusCounts.published})` },
              { key: "draft", label: `Drafts (${statusCounts.draft})` },
              { key: "closed", label: `Closed (${statusCounts.closed})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusTab(t.key)}
              className={cn(
                "cursor-pointer rounded-pill border px-3 py-1 text-[11px] font-bold transition-all duration-150 active:scale-[0.98]",
                statusTab === t.key
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-subtle"
                  : "border-border-subtle bg-surface text-text-secondary hover:border-indigo-500/40 hover:bg-surface-hover hover:text-primary"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center text-xs text-text-muted">Loading Launchpad programs...</div>
      ) : visiblePrograms.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-subtle bg-surface/60 p-6 text-center text-xs text-text-muted">
          {programs.length === 0
            ? 'Click "New Launchpad Campaign" to publish the Tech (21d) or Non-Tech (5d) campaign for a college cohort.'
            : `No ${statusTab} Launchpad campaigns found.`}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visiblePrograms.map((p) => {
            const isTech = p.track === "tech";
            const colleges = p.target_colleges ?? [];
            const branches = p.target_scope?.branch_codes ?? [];
            const depts = p.target_scope?.department_codes ?? [];
            return (
              <div
                key={p.id}
                className={cn(
                  "group relative overflow-hidden rounded-xl border border-border-subtle border-t-2 bg-surface p-5 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.08)] flex flex-col justify-between gap-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-[0_14px_30px_-10px_rgba(79,70,229,0.2)]",
                  isTech ? "border-t-violet-500" : "border-t-emerald-500"
                )}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide",
                        isTech ? "bg-violet-500/10 text-violet-700" : "bg-emerald-500/10 text-emerald-700"
                      )}
                    >
                      {isTech ? <Code2 className="h-3 w-3" /> : <Briefcase className="h-3 w-3" />}
                      {isTech ? "Tech Track (21 Days)" : "Non-Tech Track (5 Days)"}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase",
                          p.scores_published
                            ? "bg-emerald-500/15 text-emerald-700"
                            : "bg-amber-500/15 text-amber-700"
                        )}
                      >
                        {p.scores_published ? "Scores Published" : "Scores Hidden"}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-[11px] font-bold uppercase",
                          p.status === "published" && "bg-emerald-500/15 text-emerald-700",
                          p.status === "draft" && "bg-amber-500/15 text-amber-700",
                          p.status === "closed" && "bg-slate-500/15 text-slate-600"
                        )}
                      >
                        {p.status === "published" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                        )}
                        {p.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-extrabold leading-snug text-primary">{p.title}</div>
                    {p.subtitle && <p className="mt-0.5 text-[11px] text-text-muted">{p.subtitle}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated/60 px-3 py-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-text-secondary">
                      <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                      {p.status === "published" ? "Published for:" : "Target Colleges:"}
                    </span>
                    {colleges.length > 0 ? (
                      colleges.map((c) => (
                        <span
                          key={c.id}
                          className="rounded-pill bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                        >
                          {c.name}
                          {c.short_code ? ` (${c.short_code})` : ""}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-pill bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-muted border border-border-subtle">
                        {p.status === "draft" ? "Not targeted yet" : "All Matching Colleges"}
                      </span>
                    )}
                    {depts.length > 0 && (
                      <span className="text-[10px] text-text-muted">&middot; Depts: {depts.join(", ")}</span>
                    )}
                    {branches.length > 0 && (
                      <span className="text-[10px] text-text-muted">&middot; Branches: {branches.join(", ")}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> 3 Proctored Assessments
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-indigo-600" /> {p.duration_days}d Window &middot; {p.min_readiness_percent}% Readiness Gate
                    </span>
                  </div>

                  {p.status !== "draft" && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      {(() => {
                        const pushTs = formatPushTimestamp(p.last_push_mail_at);
                        const remTs = formatPushTimestamp(p.last_reminded_at);
                        return (
                          <>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 font-semibold",
                                pushTs
                                  ? "border-violet-500/25 bg-violet-500/10 text-violet-700"
                                  : "border-border-subtle bg-surface-muted text-text-muted"
                              )}
                              title={pushTs ? `Exact: ${pushTs.exact}` : undefined}
                            >
                              <Mail className="h-2.5 w-2.5" />
                              {pushTs
                                ? `Last Push Mail: ${pushTs.combined}${p.last_push_mail_count ? ` (${p.last_push_mail_count})` : ""}`
                                : "Push Mail: Never sent"}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 font-semibold",
                                remTs
                                  ? "border-indigo-500/25 bg-indigo-500/10 text-indigo-700"
                                  : "border-border-subtle bg-surface-muted text-text-muted"
                              )}
                              title={remTs ? `Exact: ${remTs.exact}` : undefined}
                            >
                              <Bell className="h-2.5 w-2.5" />
                              {remTs
                                ? `Last Remind: ${remTs.combined}${p.last_reminded_count ? ` (${p.last_reminded_count})` : ""}`
                                : "Remind: Never sent"}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div className="rounded-lg border border-border-subtle bg-elevated/50 px-2.5 py-2 text-center">
                      <div className="text-[10px] font-semibold text-text-muted">Enrolled</div>
                      <div className="text-sm font-extrabold text-primary">{p.enrolled_count}</div>
                    </div>
                    <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/[0.06] px-2.5 py-2 text-center">
                      <div className="text-[10px] font-semibold text-indigo-700">In Progress</div>
                      <div className="text-sm font-extrabold text-indigo-700">{p.in_progress_count}</div>
                    </div>
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-2.5 py-2 text-center">
                      <div className="text-[10px] font-semibold text-emerald-700">Completed</div>
                      <div className="text-sm font-extrabold text-emerald-700">{p.completed_count}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                  {p.status !== "draft" ? (
                    <button
                      type="button"
                      onClick={() => openResults(p.slug)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-pill bg-primary px-3 py-1.5 text-[11px] font-bold text-white shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-600 hover:shadow-sm active:scale-[0.98]"
                    >
                      <ShieldCheck className="h-3 w-3" />
                      Manage Program
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openResults(p.slug)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-border-subtle bg-surface-muted px-3 py-1.5 text-[11px] font-bold text-primary transition-all duration-150 hover:border-indigo-500/40 hover:bg-surface-hover hover:text-indigo-700 hover:shadow-subtle active:scale-[0.98]"
                    >
                      <Users className="h-3 w-3" />
                      Scorecard &amp; CSV
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openPublishWizard(p)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-pill px-3 py-1.5 text-[11px] font-bold transition-all duration-150 active:scale-[0.98]",
                      p.status === "draft"
                        ? "bg-primary text-white shadow-subtle hover:-translate-y-0.5 hover:bg-indigo-600 hover:shadow-sm"
                        : "border border-border-subtle bg-surface-muted text-primary hover:border-indigo-500/40 hover:bg-surface-hover hover:text-indigo-700 hover:shadow-subtle"
                    )}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {p.status === "draft"
                      ? "Choose Track & Publish"
                      : p.status === "closed"
                      ? "Re-Publish & Reset Timer"
                      : "Targets & Sync"}
                  </button>
                  {p.status !== "draft" && (
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() => void handleToggleScoresPublished(p.slug, !p.scores_published)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 rounded-pill px-3 py-1.5 text-[11px] font-bold shadow-subtle transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
                        p.scores_published
                          ? "border border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20"
                          : "bg-indigo-600 text-white hover:bg-indigo-700"
                      )}
                    >
                      {busyActionKey === `scores:${p.slug}` && <Loader2 className="h-3 w-3 animate-spin" />}
                      {p.scores_published ? "Hide Scores" : "Publish Scores"}
                    </button>
                  )}
                  {p.status !== "draft" && (
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() => handleUnpublish(p.slug)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-slate-500/40 bg-surface-muted px-3 py-1.5 text-[11px] font-bold text-text-secondary transition-all duration-150 hover:border-slate-500/70 hover:bg-surface-hover hover:text-primary active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busyActionKey === `unpublish:${p.slug}` && <Loader2 className="h-3 w-3 animate-spin" />}
                      Unpublish
                    </button>
                  )}
                  {p.status === "published" && (
                    <>
                      <button
                        type="button"
                        disabled={busyActionKey !== null}
                        onClick={() => handleRemind(p.slug)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-bold text-indigo-700 transition-all duration-150 hover:border-indigo-500/60 hover:bg-indigo-500/20 hover:shadow-subtle active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busyActionKey === `remind:${p.slug}` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />}
                        Remind Pending
                      </button>
                      <button
                        type="button"
                        disabled={busyActionKey !== null}
                        onClick={() => handleClose(p.slug)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-amber-500/40 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 transition-all duration-150 hover:border-amber-500/70 hover:bg-amber-500/15 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busyActionKey === `close:${p.slug}` && <Loader2 className="h-3 w-3 animate-spin" />}
                        Close
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busyActionKey !== null}
                    onClick={() => openDeleteConfirm(p)}
                    className="cursor-pointer rounded-pill border border-rose-500/30 p-1.5 text-rose-600 transition-all duration-150 hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    title="Delete Launchpad campaign"
                    aria-label={`Delete ${p.title}`}
                  >
                    {busyActionKey === `delete:${p.slug}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PUBLISH & ROTATION WIZARD MODAL */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
              <div>
                <h3 className="text-base font-extrabold text-primary">
                  Publish Launchpad 2026 Program &amp; Start Countdown
                </h3>
                <p className="text-xs text-text-muted">
                  Step 1: Choose Tech (21d) or Non-Tech (5d) &rarr; Step 2: Select College &rarr; Branch &rarr; Students &rarr; Step 3: Publish with Set 1/2/3 rotation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!options ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 p-10 text-center">
                {optionsError ? (
                  <>
                    <p className="text-xs font-bold text-rose-600">{optionsError}</p>
                    <button
                      type="button"
                      onClick={() => void ensureOptions(true)}
                      className="cursor-pointer rounded-pill bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white transition-all hover:bg-indigo-700"
                    >
                      Retry Loading Colleges &amp; Branches
                    </button>
                  </>
                ) : (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                    <p className="text-xs font-semibold text-text-muted">
                      Loading colleges, departments, branches &amp; student cohorts...
                    </p>
                  </>
                )}
              </div>
            ) : (

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Step 1: Ask Tech vs Non-Tech before Publish */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-primary">
                  1. Which Track Are You Publishing?
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWizardTrack("tech");
                      setWizardDays(21);
                    }}
                    className={cn(
                      "rounded-xl border p-4 text-left transition",
                      wizardTrack === "tech"
                        ? "border-violet-500 bg-violet-500/10 shadow-subtle"
                        : "border-border-subtle hover:bg-surface-hover"
                    )}
                  >
                    <div className="flex items-center gap-2 text-sm font-extrabold text-primary">
                      <Code2 className="h-4 w-4 text-violet-600" /> Tech Track — 21 Days
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      For SDE &amp; Web Engineering roles (₹25k/mo &rarr; ₹4.0 LPA PPO). Countdown starts at{" "}
                      <strong>20d 23h 59m</strong>. Includes 3 Assessments &times; (Soft Skills + DSA/Web Coding + Technical AI Interview).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWizardTrack("non_tech");
                      setWizardDays(5);
                    }}
                    className={cn(
                      "rounded-xl border p-4 text-left transition",
                      wizardTrack === "non_tech"
                        ? "border-emerald-500 bg-emerald-500/10 shadow-subtle"
                        : "border-border-subtle hover:bg-surface-hover"
                    )}
                  >
                    <div className="flex items-center gap-2 text-sm font-extrabold text-primary">
                      <Briefcase className="h-4 w-4 text-emerald-600" /> Non-Tech Track — 5 Days
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      For BD/Onboarding, Digital Marketing &amp; Product Ops (₹20k–25k/mo). Countdown starts at{" "}
                      <strong>4d 23h 59m</strong>. Includes 3 Assessments &times; (Communication/Aptitude Soft Skills + Role/HR AI Interview).
                    </p>
                  </button>
                </div>
              </div>

              {/* Campaign Name & Duration */}
              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-3.5">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-primary">Campaign Name</label>
                  <input
                    type="text"
                    value={wizardTitle}
                    onChange={(e) => setWizardTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-primary">Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={wizardDays}
                    onChange={(e) => setWizardDays(Number(e.target.value) || (wizardTrack === "tech" ? 21 : 5))}
                    className="mt-1 w-full rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs text-primary"
                  />
                </div>
              </div>

              {/* Step 2: Hierarchical College -> Branch -> Student Selection */}
              <div className="rounded-xl border border-border-subtle p-4 space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-primary">
                  2. Target Cohort (College-wise &rarr; Branch-wise &rarr; Student-wise)
                </h4>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-text-secondary">Colleges</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCollegeIds(
                          collegeIds.length === options.colleges.length ? [] : options.colleges.map((c) => c.id)
                        )
                      }
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      {collegeIds.length === options.colleges.length ? "Clear" : "Select All Colleges"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {options.colleges.map((c) => {
                      const active = collegeIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setCollegeIds((prev) =>
                              active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )
                          }
                          className={cn(
                            "rounded-pill border px-2.5 py-1 text-[11px] font-semibold transition",
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-border-subtle bg-surface-muted text-text-secondary hover:bg-surface-hover"
                          )}
                        >
                          {c.short_code || c.name} ({c.students_count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-text-secondary block mb-1">Departments</span>
                  <div className="flex flex-wrap gap-1.5">
                    {options.departments.map((d) => {
                      const active = departmentCodes.includes(d.code);
                      return (
                        <button
                          key={d.code}
                          type="button"
                          onClick={() =>
                            setDepartmentCodes((prev) =>
                              active ? prev.filter((c) => c !== d.code) : [...prev, d.code]
                            )
                          }
                          className={cn(
                            "rounded-pill border px-2.5 py-1 text-[11px] font-semibold transition",
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-border-subtle bg-surface-muted text-text-secondary hover:bg-surface-hover"
                          )}
                        >
                          {d.short || d.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-text-secondary block mb-1">Branches</span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {filteredBranches.map((b) => {
                      const active = branchCodes.includes(b.code);
                      return (
                        <button
                          key={b.code}
                          type="button"
                          onClick={() =>
                            setBranchCodes((prev) =>
                              active ? prev.filter((c) => c !== b.code) : [...prev, b.code]
                            )
                          }
                          className={cn(
                            "rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold transition",
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-border-subtle bg-surface-muted text-text-secondary hover:bg-surface-hover"
                          )}
                        >
                          {b.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border-subtle pt-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-4 text-xs font-bold">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={studentMode === "all_matching"}
                          onChange={() => setStudentMode("all_matching")}
                        />
                        All matching students ({matchingTotal})
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={studentMode === "selected"}
                          onChange={() => setStudentMode("selected")}
                        />
                        Specific students ({userIds.length} selected)
                      </label>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search students..."
                        className="rounded-lg border border-border-subtle bg-surface pl-8 pr-3 py-1 text-xs"
                      />
                    </div>
                  </div>

                  {studentMode === "selected" && (
                    <div className="flex items-center gap-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setUserIds(Array.from(new Set([...userIds, ...matchingStudents.map((s) => s.id)])))}
                        className="font-bold text-primary hover:underline"
                      >
                        Select all shown ({matchingStudents.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserIds([])}
                        className="font-bold text-rose-600 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <div className="max-h-48 overflow-y-auto rounded-lg border border-border-subtle">
                    {loadingStudents ? (
                      <div className="p-4 text-center text-xs text-text-muted">Loading students...</div>
                    ) : matchingStudents.length === 0 ? (
                      <div className="p-4 text-center text-xs text-text-muted">No matching students.</div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-surface-muted/70 text-[10px] uppercase text-text-muted">
                          <tr>
                            {studentMode === "selected" && <th className="p-2 w-8" />}
                            <th className="p-2">Student</th>
                            <th className="p-2">College &amp; Branch</th>
                            <th className="p-2">Rotated Set Assignment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {matchingStudents.map((st, idx) => {
                            const checked = userIds.includes(st.id);
                            const offset = idx % 3;
                            const s1 = (offset % 3) + 1;
                            const s2 = ((offset + 1) % 3) + 1;
                            const s3 = ((offset + 2) % 3) + 1;
                            return (
                              <tr key={st.id} className="hover:bg-surface-hover">
                                {studentMode === "selected" && (
                                  <td className="p-2">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setUserIds((prev) =>
                                          checked ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                                        )
                                      }
                                    />
                                  </td>
                                )}
                                <td className="p-2">
                                  <div className="font-bold text-primary">{st.name}</div>
                                  <div className="text-[11px] text-text-muted">
                                    {st.email} {st.roll_number ? `(${st.roll_number})` : ""}
                                  </div>
                                </td>
                                <td className="p-2 text-[11px]">
                                  {st.college_code || st.college_name || "—"} &middot;{" "}
                                  {st.branch || st.branch_code || st.department || "—"}
                                </td>
                                <td className="p-2 text-[11px] font-mono text-indigo-700">
                                  A1: Set {s1} &rarr; A2: Set {s2} &rarr; A3: Set {s3}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-6 py-4">
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="cursor-pointer rounded-pill border border-border-subtle px-4 py-2 text-xs font-bold text-text-secondary transition-all duration-150 hover:bg-surface-hover hover:text-primary active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !options}
                onClick={handlePublishWizardSubmit}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-indigo-600 px-5 py-2 text-xs font-extrabold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Publish Campaign &amp; Start Countdown
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGN SCORECARD & CSV MODAL */}
      {resultsSlug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 py-4">
              <div>
                <h3 className="text-base font-extrabold text-primary">
                  {resultsProgram?.title ?? "Launchpad Program Scorecard"}
                </h3>
                <p className="text-xs text-text-muted">
                  Readiness Score ({resultsProgram?.min_readiness_percent ?? 60}%+ required) + Assessment 1-3 rotated set scores.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {resultsProgram && resultsProgram.status !== "draft" && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetProgram = resultsProgram;
                      setSelectedStudentRow(null);
                      setResultsSlug(null);
                      openPublishWizard(targetProgram);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-border-subtle bg-surface-muted px-3.5 py-2 text-xs font-bold text-primary shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:bg-surface-hover hover:text-indigo-700 active:scale-[0.98]"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Targets &amp; Sync
                  </button>
                )}
                {resultsProgram && resultsProgram.status === "published" && (
                  <>
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() => void handleRemind(resultsProgram.slug)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs font-bold text-indigo-700 shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busyActionKey === `remind:${resultsProgram.slug}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Bell className="h-3.5 w-3.5" />
                      )}
                      Remind Pending
                    </button>
                    <button
                      type="button"
                      onClick={() => setPushMailOpen((prev) => !prev)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-pill px-3.5 py-2 text-xs font-bold shadow-subtle transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98]",
                        pushMailOpen
                          ? "bg-violet-600 text-white hover:bg-violet-700"
                          : "border border-violet-500/35 bg-violet-500/10 text-violet-700 hover:bg-violet-500/20"
                      )}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Push Mail
                    </button>
                  </>
                )}
                {resultsProgram && (
                  <button
                    type="button"
                    disabled={busyActionKey !== null}
                    onClick={() => void handleToggleScoresPublished(resultsProgram.slug, !resultsProgram.scores_published)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-pill px-4 py-2 text-xs font-bold shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
                      resultsProgram.scores_published
                        ? "border border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20"
                        : "bg-indigo-600 text-white hover:bg-indigo-700"
                    )}
                  >
                    {busyActionKey === `scores:${resultsProgram.slug}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {resultsProgram.scores_published ? "Hide Student Scores" : "Publish Scores to Students"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={() => void handleExportCsv()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  Export Program CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudentRow(null);
                    setResultsSlug(null);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {resultsSummary && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">Enrolled</div>
                    <div className="text-xl font-extrabold text-primary">{resultsSummary.enrolled}</div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">In Progress</div>
                    <div className="text-xl font-extrabold text-amber-600">{resultsSummary.in_progress}</div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">Completed</div>
                    <div className="text-xl font-extrabold text-emerald-600">{resultsSummary.completed}</div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">Readiness 60%+</div>
                    <div className="text-xl font-extrabold text-indigo-600">{resultsSummary.readiness_qualified}</div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">Fully Qualified</div>
                    <div className="text-xl font-extrabold text-emerald-700">{resultsSummary.fully_qualified}</div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                    <div className="text-[11px] font-bold text-text-muted">Avg Score</div>
                    <div className="text-xl font-extrabold text-primary">
                      {resultsSummary.avg_program_score !== null ? `${resultsSummary.avg_program_score}%` : "—"}
                    </div>
                  </div>
                </div>
              )}

              {pushMailOpen && resultsProgram?.status === "published" && (
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.04] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-violet-600" />
                        <h4 className="text-xs font-extrabold text-primary uppercase tracking-wide">
                          Push Email &amp; Assessment Nudge Console
                        </h4>
                        <span className="rounded-pill border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-bold text-text-muted">
                          Scope: {filterCollegeId || filterBranchCode || filterSearch.trim() ? "Active College / Branch / Search Filters" : "All Enrolled Students"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        Sends queued assessment push emails + dashboard alerts in chunks (handles 500+ students smoothly) or sends instantly to a searched single email.
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px]">
                        {(() => {
                          const pushTs = formatPushTimestamp(resultsProgram?.last_push_mail_at);
                          const remTs = formatPushTimestamp(resultsProgram?.last_reminded_at);
                          return (
                            <>
                              <span className="inline-flex items-center gap-1 rounded-pill border border-violet-500/25 bg-surface px-2 py-0.5 font-semibold text-violet-700">
                                <Clock className="h-2.5 w-2.5" />
                                {pushTs
                                  ? `Last Push Mail: ${pushTs.combined}${resultsProgram?.last_push_mail_count ? ` · ${resultsProgram.last_push_mail_count} student(s)` : ""}${resultsProgram?.last_push_mail_mode ? ` · ${resultsProgram.last_push_mail_mode}` : ""}`
                                  : "Last Push Mail: Never sent"}
                              </span>
                              {remTs && (
                                <span className="inline-flex items-center gap-1 rounded-pill border border-indigo-500/25 bg-surface px-2 py-0.5 font-semibold text-indigo-700">
                                  <Bell className="h-2.5 w-2.5" />
                                  Last Reminder: {remTs.combined}
                                  {resultsProgram?.last_reminded_count ? ` · ${resultsProgram.last_reminded_count} pending` : ""}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={pushingMailKey !== null}
                        onClick={() => void handlePushMail("not_attempted")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-violet-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-subtle transition-all hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {pushingMailKey === "mode:not_attempted" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        Push to Not Attempted ({resultsRows.filter((r) => r.status === "enrolled").length})
                      </button>
                      <button
                        type="button"
                        disabled={pushingMailKey !== null}
                        onClick={() => void handlePushMail("incomplete")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-violet-500/40 bg-surface px-3.5 py-1.5 text-[11px] font-bold text-violet-700 transition-all hover:bg-violet-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {pushingMailKey === "mode:incomplete" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        Push to All Incomplete ({resultsRows.filter((r) => r.status !== "completed").length})
                      </button>
                      <button
                        type="button"
                        disabled={pushingMailKey !== null}
                        onClick={() => void handlePushMail("all")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-3.5 py-1.5 text-[11px] font-bold text-primary transition-all hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {pushingMailKey === "mode:all" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Push to All Filtered ({resultsRows.length})
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-violet-500/20 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[240px]">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                        <input
                          type="text"
                          value={singleMailQuery}
                          onChange={(e) => setSingleMailQuery(e.target.value)}
                          placeholder="Search single student by email, name, or roll number to push mail..."
                          className="w-full rounded-lg border border-border-subtle bg-surface pl-8 pr-3 py-1.5 text-xs text-primary placeholder:text-text-muted focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                      {singleMailQuery.trim() !== "" && (
                        <button
                          type="button"
                          onClick={() => setSingleMailQuery("")}
                          className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text-muted hover:text-primary"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {singleMailQuery.trim() !== "" && (
                      <div className="mt-2.5 space-y-1.5 max-h-44 overflow-y-auto">
                        {(() => {
                          const qLower = singleMailQuery.trim().toLowerCase();
                          const matched = resultsRows
                            .filter((r) => {
                              const email = (r.student.email ?? "").toLowerCase();
                              const name = (r.student.name ?? "").toLowerCase();
                              const roll = (r.student.roll_number ?? "").toLowerCase();
                              return email.includes(qLower) || name.includes(qLower) || roll.includes(qLower);
                            })
                            .slice(0, 8);

                          if (matched.length === 0) {
                            return (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border-subtle bg-surface px-3 py-2 text-[11px] text-text-muted">
                                <span>
                                  No candidate in current loaded rows matches &ldquo;{singleMailQuery.trim()}&rdquo;
                                  {(filterCollegeId || filterBranchCode || filterStatus || filterSearch) ? " (table filters may be hiding them)." : "."}
                                </span>
                                <button
                                  type="button"
                                  disabled={pushingMailKey !== null}
                                  onClick={() => void handlePushMail("all", { query: singleMailQuery.trim() })}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-pill bg-violet-600 px-3 py-1 text-[10px] font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                                >
                                  {pushingMailKey === "mode:all" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                                  Find &amp; Push Matching Email
                                </button>
                              </div>
                            );
                          }

                          return matched.map((r) => {
                            const uid = r.student.id;
                            const isSending = uid !== null && pushingMailKey === `user:${uid}`;
                            return (
                              <div
                                key={r.enrollment_id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-primary">{r.student.name || "Student"}</span>
                                  <span className="ml-2 font-mono text-[11px] text-text-muted">{r.student.email}</span>
                                  {r.student.college?.name && (
                                    <span className="ml-2 text-[10px] text-text-muted">· {r.student.college.short_code || r.student.college.name}</span>
                                  )}
                                  {(() => {
                                    const ts = formatPushTimestamp(r.last_reminded_at);
                                    return (
                                      <span className="ml-2 text-[10px] font-medium text-violet-700">
                                        {ts ? `· Last mailed ${ts.combined}` : "· Never pushed"}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "rounded-pill px-2 py-0.5 text-[10px] font-bold",
                                      r.status === "completed"
                                        ? "bg-emerald-500/15 text-emerald-700"
                                        : r.status === "in_progress"
                                        ? "bg-amber-500/15 text-amber-700"
                                        : "bg-slate-500/15 text-slate-700"
                                    )}
                                  >
                                    {r.status === "completed"
                                      ? "Completed (3/3)"
                                      : r.status === "in_progress"
                                      ? `In Progress (${r.assessments_completed}/3)`
                                      : "Not Attempted"}
                                  </span>
                                  {uid && (
                                    <button
                                      type="button"
                                      disabled={pushingMailKey !== null}
                                      onClick={() => void handlePushMail("selected", { userId: uid, studentEmail: r.student.email })}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-pill bg-violet-600 px-3 py-1 text-[10px] font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {isSending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                                      Send Mail
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={filterCollegeId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterCollegeId(val);
                    loadResults(resultsSlug, { cid: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Colleges</option>
                  {options?.colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={filterBranchCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterBranchCode(val);
                    loadResults(resultsSlug, { branch: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Branches</option>
                  {options?.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.short}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterStatus(val);
                    loadResults(resultsSlug, { st: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="enrolled">Not Attempted (Enrolled)</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
                <select
                  value={filterQualification}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterQualification(val);
                    loadResults(resultsSlug, { qual: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">All Qualification</option>
                  <option value="fully_qualified">Fully Qualified</option>
                  <option value="readiness_ready">Readiness 60%+</option>
                  <option value="below_benchmark">Not Yet Qualified</option>
                </select>
                <select
                  value={filterMinReadiness}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterMinReadiness(val);
                    loadResults(resultsSlug, { minReady: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">Any Readiness %</option>
                  <option value="60">Readiness ≥ 60%</option>
                  <option value="75">Readiness ≥ 75%</option>
                  <option value="50">Readiness ≥ 50%</option>
                </select>
                <select
                  value={filterMinAvgScore}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterMinAvgScore(val);
                    loadResults(resultsSlug, { minAvg: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">Any Avg Score %</option>
                  <option value="80">Avg ≥ 80%</option>
                  <option value="60">Avg ≥ 60%</option>
                  <option value="40">Avg ≥ 40%</option>
                </select>
                <select
                  value={filterSort}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilterSort(val);
                    loadResults(resultsSlug, { sort: val });
                  }}
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs"
                >
                  <option value="">Default Order</option>
                  <option value="avg_desc">Highest Avg Score</option>
                  <option value="avg_asc">Lowest Avg Score</option>
                  <option value="readiness_desc">Highest Readiness %</option>
                  <option value="readiness_asc">Lowest Readiness %</option>
                </select>
                <input
                  type="text"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") loadResults(resultsSlug);
                  }}
                  placeholder="Search student, email, or roll..."
                  className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs min-w-[200px]"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-hover">
                  <input
                    type="checkbox"
                    checked={onlyFlaggedOrProctored}
                    onChange={(e) => setOnlyFlaggedOrProctored(e.target.checked)}
                    className="h-3.5 w-3.5 accent-indigo-600"
                  />
                  Proctoring / Locked Only
                </label>
                <button
                  type="button"
                  onClick={() => loadResults(resultsSlug)}
                  className="rounded-lg border border-border-subtle bg-surface-muted px-3 py-1.5 text-xs font-bold text-primary hover:bg-surface-hover"
                >
                  Apply
                </button>
              </div>

              {(() => {
                const displayedRows = onlyFlaggedOrProctored
                  ? resultsRows.filter((r) => {
                      const hasPhotosOrFlags =
                        (r.total_front_photos ?? 0) > 0 ||
                        (r.total_back_photos ?? 0) > 0 ||
                        (r.total_suspicious_photos ?? 0) > 0 ||
                        (r.total_violations ?? 0) > 0;
                      const hasLockedSlot = [r.assessment_1, r.assessment_2, r.assessment_3].some(
                        (s) => Boolean(s.abandoned_locked || s.blocked_by_proctoring)
                      );
                      return hasPhotosOrFlags || hasLockedSlot;
                    })
                  : resultsRows;

                if (resultsLoading) {
                  return <div className="p-8 text-center text-xs text-text-muted">Syncing campaign scorecard...</div>;
                }
                if (displayedRows.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-border-subtle p-8 text-center text-xs text-text-muted">
                      No enrolled students match these filters.
                    </div>
                  );
                }
                return (
                <div className="overflow-x-auto rounded-xl border border-border-subtle">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-muted/70 text-[11px] uppercase text-text-muted">
                      <tr>
                        <th className="p-3">Student</th>
                        <th className="p-3">College &amp; Branch</th>
                        <th className="p-3">Readiness</th>
                        <th className="p-3">Assessment 1</th>
                        <th className="p-3">Assessment 2</th>
                        <th className="p-3">Assessment 3</th>
                        <th className="p-3">Avg</th>
                        <th className="p-3">Proctoring</th>
                        <th className="p-3">Qualified</th>
                        <th className="p-3 text-right">Individual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {displayedRows.map((row) => (
                        <tr
                          key={row.enrollment_id}
                          onClick={() => setSelectedStudentRow(row)}
                          className="cursor-pointer hover:bg-surface-hover"
                        >
                          <td className="p-3">
                            <div className="font-bold text-primary">{row.student.name ?? "Student"}</div>
                            <div className="text-[11px] text-text-muted">
                              {row.student.email} {row.student.roll_number ? `· ${row.student.roll_number}` : ""}
                            </div>
                            {(() => {
                              const ts = formatPushTimestamp(row.last_reminded_at);
                              if (!ts) return null;
                              return (
                                <div className="mt-0.5 text-[10px] font-medium text-violet-700">
                                  Mailed: {ts.combined}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="p-3">
                            <div>{row.student.college?.short_code || row.student.college?.name || "—"}</div>
                            <div className="text-[11px] text-text-muted">
                              {row.student.branch || row.student.branch_code || row.student.department || "—"}
                            </div>
                          </td>
                          <td className="p-3 font-extrabold">
                            <span className={row.readiness_qualified ? "text-emerald-600" : "text-amber-600"}>
                              {row.readiness_score}%
                            </span>
                          </td>
                          {[row.assessment_1, row.assessment_2, row.assessment_3].map((slot, idx) => (
                            <td key={idx} className="p-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10px] text-indigo-600">Set {slot.set}</span>
                                {slot.blocked_by_proctoring && (
                                  <span className="rounded bg-rose-500/15 px-1 py-0.5 text-[9px] font-bold text-rose-700">
                                    Blocked
                                  </span>
                                )}
                                {slot.abandoned_locked && (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
                                    Exited · Locked
                                  </span>
                                )}
                                {!slot.abandoned_locked && slot.reaccess_granted && slot.status !== "completed" && (
                                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                                    Re-access Ready
                                  </span>
                                )}
                                {(slot.score_deduction_percent ?? 0) > 0 && (
                                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">
                                    -{slot.score_deduction_percent}%
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-primary">
                                {slot.overall_score_percent !== null
                                  ? `${slot.overall_score_percent}%`
                                  : slot.status}
                              </div>
                              <div className="text-[10px] text-text-muted space-x-1.5">
                                {slot.soft_skill_score_percent !== null && <span>SS:{slot.soft_skill_score_percent}%</span>}
                                {slot.coding_score_percent !== null && <span>Code:{slot.coding_score_percent}%</span>}
                                {slot.interview_score_percent !== null && <span>AI:{slot.interview_score_percent}%</span>}
                              </div>
                              {(slot.abandoned_locked || slot.blocked_by_proctoring) && row.student.id && slot.college_assessment_id && (
                                <button
                                  type="button"
                                  disabled={grantingReaccessKey === `${row.student.id}:${slot.college_assessment_id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleGrantReaccess(
                                      row.student.id as number,
                                      slot.college_assessment_id as number,
                                      row.student.name,
                                      idx + 1
                                    );
                                  }}
                                  className="mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold text-indigo-700 transition hover:bg-indigo-500/20 disabled:opacity-50"
                                >
                                  {grantingReaccessKey === `${row.student.id}:${slot.college_assessment_id}`
                                    ? "Unlocking..."
                                    : "Grant Re-access"}
                                </button>
                              )}
                            </td>
                          ))}
                          <td className="p-3 font-extrabold text-primary">
                            {row.program_avg_score !== null ? `${row.program_avg_score}%` : "—"}
                          </td>
                          <td className="p-3 text-[11px]">
                            <div className="font-semibold text-primary">
                              Front:{row.total_front_photos ?? 0} · Back:{row.total_back_photos ?? 0}
                            </div>
                            {((row.total_suspicious_photos ?? 0) > 0 || (row.total_violations ?? 0) > 0) && (
                              <div className="text-[10px] font-bold text-rose-600">
                                Susp:{row.total_suspicious_photos ?? 0} · Viol:{row.total_violations ?? 0}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            {row.fully_qualified ? (
                              <span className="rounded-pill bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                Qualified
                              </span>
                            ) : (
                              <span className="rounded-pill bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                                {row.assessments_completed}/3 Done
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              {resultsProgram?.status === "published" && row.student.id && (
                                <button
                                  type="button"
                                  disabled={pushingMailKey !== null}
                                  title={`Send Push Mail to ${row.student.email || "student"}`}
                                  onClick={() =>
                                    void handlePushMail("selected", {
                                      userId: row.student.id as number,
                                      studentEmail: row.student.email,
                                    })
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] font-bold text-violet-700 transition-all duration-150 hover:border-violet-500/60 hover:bg-violet-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {pushingMailKey === `user:${row.student.id}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Mail className="h-3 w-3" />
                                  )}
                                  Mail
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedStudentRow(row)}
                                className="cursor-pointer rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-[11px] font-bold text-primary transition-all duration-150 hover:border-indigo-500/40 hover:bg-surface-hover hover:text-indigo-700 active:scale-[0.98]"
                              >
                                Proctoring &amp; Marks
                              </button>
                              <button
                                type="button"
                                disabled={exportingCsv}
                                title="Export this student's Launchpad CSV"
                                onClick={() => void handleExportCsv(row.student.id, row.student.name)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-bold text-emerald-700 transition-all duration-150 hover:border-emerald-500/60 hover:bg-emerald-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Download className="h-3 w-3" />
                                CSV
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* INDIVIDUAL STUDENT LAUNCHPAD SCORECARD MODAL */}
      {resultsSlug && selectedStudentRow && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 py-4">
              <div>
                <h4 className="text-base font-extrabold text-primary">
                  {selectedStudentRow.student.name ?? "Student Scorecard"}
                </h4>
                <p className="text-xs text-text-muted">
                  {selectedStudentRow.student.email}
                  {selectedStudentRow.student.roll_number ? ` · Roll ${selectedStudentRow.student.roll_number}` : ""}
                  {selectedStudentRow.student.college?.name ? ` · ${selectedStudentRow.student.college.name}` : ""}
                  {selectedStudentRow.student.branch || selectedStudentRow.student.branch_code
                    ? ` · ${selectedStudentRow.student.branch || selectedStudentRow.student.branch_code}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={() => void handleExportCsv(selectedStudentRow.student.id, selectedStudentRow.student.name)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {exportingCsv ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  Export Student CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustingSlotIdx(null);
                    setSelectedStudentRow(null);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Readiness Score</div>
                  <div className={cn("text-xl font-extrabold", selectedStudentRow.readiness_qualified ? "text-emerald-600" : "text-amber-600")}>
                    {selectedStudentRow.readiness_score}%
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Completed</div>
                  <div className="text-xl font-extrabold text-primary">{selectedStudentRow.assessments_completed}/3</div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Program Avg Score</div>
                  <div className="text-xl font-extrabold text-indigo-600">
                    {selectedStudentRow.program_avg_score !== null ? `${selectedStudentRow.program_avg_score}%` : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-3">
                  <div className="text-[11px] font-bold text-text-muted">Status</div>
                  <div className="mt-1">
                    {selectedStudentRow.fully_qualified ? (
                      <span className="rounded-pill bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700">Qualified</span>
                    ) : (
                      <span className="rounded-pill bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-700 capitalize">
                        {selectedStudentRow.status.replace("_", " ")}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {[selectedStudentRow.assessment_1, selectedStudentRow.assessment_2, selectedStudentRow.assessment_3].map((slot, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "rounded-xl border p-4 space-y-3",
                      slot.blocked_by_proctoring ? "border-rose-500/35 bg-rose-500/[0.04]" : "border-border-subtle bg-elevated/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-primary">Assessment {idx + 1}</div>
                        <div className="font-mono text-[10px] text-indigo-600">Rotated Set {slot.set}</div>
                      </div>
                      {slot.blocked_by_proctoring ? (
                        <span className="rounded-pill bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Blocked · 0%
                        </span>
                      ) : slot.abandoned_locked ? (
                        <span className="rounded-pill bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Exited · Locked
                        </span>
                      ) : (
                        <span className="rounded-pill bg-surface px-2 py-0.5 text-[10px] font-bold text-text-secondary capitalize border border-border-subtle">
                          {slot.status.replace("_", " ")}
                        </span>
                      )}
                    </div>
                    {(slot.abandoned_locked || slot.blocked_by_proctoring) && selectedStudentRow.student.id && slot.college_assessment_id && (
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-rose-700 leading-tight">
                          {slot.blocked_by_proctoring && !slot.abandoned_locked
                            ? "Blocked due to proctoring violation."
                            : slot.abandoned_lock_reason || "Student exited mid-sitting."}
                        </span>
                        <button
                          type="button"
                          disabled={grantingReaccessKey === `${selectedStudentRow.student.id}:${slot.college_assessment_id}`}
                          onClick={() =>
                            void handleGrantReaccess(
                              selectedStudentRow.student.id as number,
                              slot.college_assessment_id as number,
                              selectedStudentRow.student.name,
                              idx + 1
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-pill bg-indigo-600 px-3 py-1 text-[10px] font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {grantingReaccessKey === `${selectedStudentRow.student.id}:${slot.college_assessment_id}`
                            ? "Unlocking..."
                            : "Grant Re-access"}
                        </button>
                      </div>
                    )}

                    <div className="border-t border-border-subtle pt-2.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-text-muted">Soft Skills</span>
                        <span className="font-bold text-primary">
                          {slot.soft_skill_score_percent !== null ? `${slot.soft_skill_score_percent}%` : "—"}
                        </span>
                      </div>
                      {(resultsProgram?.track === "tech" || slot.coding_score_percent !== null) && (
                        <div className="flex items-center justify-between">
                          <span className="text-text-muted">Coding Round</span>
                          <span className="font-bold text-primary">
                            {slot.coding_score_percent !== null ? `${slot.coding_score_percent}%` : "—"}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-text-muted">AI Interview</span>
                        <span className="font-bold text-primary">
                          {slot.interview_score_percent !== null ? `${slot.interview_score_percent}%` : "—"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border-subtle pt-1.5 font-extrabold">
                        <span className="text-primary">Overall</span>
                        <span className={slot.blocked_by_proctoring ? "text-rose-600" : "text-indigo-600"}>
                          {slot.overall_score_percent !== null ? `${slot.overall_score_percent}%` : "—"}
                        </span>
                      </div>
                      {(slot.score_deduction_percent ?? 0) > 0 && (
                        <div className="text-[10px] font-bold text-rose-600">
                          Penalty -{slot.score_deduction_percent}%
                          {slot.raw_overall_score_percent != null ? ` (raw ${slot.raw_overall_score_percent}%)` : ""}
                          {slot.score_adjustment_reason ? ` · ${slot.score_adjustment_reason}` : ""}
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 text-[10px] text-text-muted">
                        <span>Front:{slot.front_photos ?? 0} · Back:{slot.back_photos ?? 0}</span>
                        {(slot.violations_count ?? 0) > 0 && (
                          <span className="font-bold text-rose-600">Violations:{slot.violations_count}</span>
                        )}
                      </div>
                      {selectedStudentRow.student.id && slot.college_assessment_id && !slot.blocked_by_proctoring && (
                        <div className="pt-2 border-t border-border-subtle/70">
                          {adjustingSlotIdx === idx ? (
                            <div className="space-y-2 rounded-lg border border-indigo-500/30 bg-surface p-2.5 text-[11px]">
                              <div className="font-bold text-primary">Deduct / Adjust Marks</div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <label className="space-y-0.5">
                                  <span className="text-[10px] text-text-muted">Soft Skills %</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.5}
                                    value={adjustSoftSkill}
                                    onChange={(e) => setAdjustSoftSkill(e.target.value)}
                                    className="w-full rounded border border-border-subtle bg-surface px-1.5 py-1 text-[11px]"
                                  />
                                </label>
                                {(resultsProgram?.track === "tech" || slot.coding_score_percent !== null) && (
                                  <label className="space-y-0.5">
                                    <span className="text-[10px] text-text-muted">Coding %</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      value={adjustCoding}
                                      onChange={(e) => setAdjustCoding(e.target.value)}
                                      className="w-full rounded border border-border-subtle bg-surface px-1.5 py-1 text-[11px]"
                                    />
                                  </label>
                                )}
                                <label className="space-y-0.5">
                                  <span className="text-[10px] text-text-muted">AI Interview %</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.5}
                                    value={adjustInterview}
                                    onChange={(e) => setAdjustInterview(e.target.value)}
                                    className="w-full rounded border border-border-subtle bg-surface px-1.5 py-1 text-[11px]"
                                  />
                                </label>
                                <label className="space-y-0.5">
                                  <span className="text-[10px] font-bold text-rose-600">Deduct Penalty (%)</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={adjustDeduction}
                                    onChange={(e) => setAdjustDeduction(e.target.value)}
                                    className="w-full rounded border border-rose-500/40 bg-surface px-1.5 py-1 text-[11px] font-bold text-rose-700"
                                  />
                                </label>
                              </div>
                              <input
                                type="text"
                                value={adjustReason}
                                onChange={(e) => setAdjustReason(e.target.value)}
                                placeholder="Reason (e.g. phone seen in back cam)"
                                className="w-full rounded border border-border-subtle bg-surface px-2 py-1 text-[11px]"
                              />
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  disabled={savingAdjustment}
                                  onClick={() =>
                                    void handleSaveSlotAdjustment(
                                      selectedStudentRow.student.id as number,
                                      slot.college_assessment_id as number,
                                      idx + 1,
                                      false
                                    )
                                  }
                                  className="cursor-pointer rounded-md bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                                >
                                  {savingAdjustment ? "Saving..." : "Save Marks"}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingAdjustment}
                                  onClick={() => setAdjustingSlotIdx(null)}
                                  className="cursor-pointer rounded-md border border-border-subtle px-2 py-1 text-[10px] font-semibold text-text-muted hover:text-primary"
                                >
                                  Cancel
                                </button>
                                {(slot.score_deduction_percent ?? 0) > 0 && (
                                  <button
                                    type="button"
                                    disabled={savingAdjustment}
                                    onClick={() =>
                                      void handleSaveSlotAdjustment(
                                        selectedStudentRow.student.id as number,
                                        slot.college_assessment_id as number,
                                        idx + 1,
                                        true
                                      )
                                    }
                                    className="cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold text-rose-600 hover:underline"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAdjustSlot(idx, slot)}
                              className="w-full cursor-pointer rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-500/20"
                            >
                              Deduct / Adjust Marks
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {selectedStudentRow.student.id && (
                <LaunchpadStudentProctoringGallery
                  programSlug={resultsSlug}
                  track={resultsProgram?.track ?? "tech"}
                  studentId={selectedStudentRow.student.id}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELETE LAUNCHPAD PROGRAM — 2-STEP CONFIRMATION POPUPS */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="launchpad-delete-modal-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-panel border border-border-subtle bg-surface shadow-2xl">
            {deleteConfirmStep === 1 ? (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
                      <AlertTriangle className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                        Confirmation 1 of 2
                      </div>
                      <h4 id="launchpad-delete-modal-title" className="text-sm font-extrabold text-primary">
                        Are you sure you want to delete this program?
                      </h4>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeDeleteConfirm}
                    className="cursor-pointer rounded-lg p-1 text-text-muted transition-colors hover:bg-surface-hover hover:text-primary"
                    aria-label="Close delete confirmation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3 px-6 py-4 text-xs text-text-secondary">
                  <div className="rounded-lg border border-border-subtle bg-elevated/60 p-3">
                    <div className="font-extrabold text-primary">{deleteTarget.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                      <span className="uppercase font-bold">{deleteTarget.track === "tech" ? "Tech Track" : "Non-Tech Track"}</span>
                      <span>&middot;</span>
                      <span className="capitalize">Status: {deleteTarget.status}</span>
                      <span>&middot;</span>
                      <span>Enrolled: {deleteTarget.enrolled_count}</span>
                    </div>
                  </div>

                  {(deleteTarget.in_progress_count > 0 || deleteTarget.completed_count > 0) && (
                    <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] font-semibold text-rose-700">
                      Students have already started this program ({deleteTarget.in_progress_count} in progress,{" "}
                      {deleteTarget.completed_count} completed). Proceeding will delete their enrollments, attempts,
                      scores, and proctoring records for this program.
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-text-muted">
                    Click <strong className="text-primary">Yes, Continue</strong> to proceed to the final confirmation step.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-6 py-3.5">
                  <button
                    type="button"
                    onClick={closeDeleteConfirm}
                    className="cursor-pointer rounded-pill border border-border-subtle px-4 py-1.5 text-xs font-bold text-text-secondary transition hover:bg-surface-hover hover:text-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmStep(2)}
                    className="cursor-pointer rounded-pill bg-amber-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-subtle transition hover:bg-amber-700 active:scale-[0.98]"
                  >
                    Yes, Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-rose-500/20 bg-rose-500/[0.06] px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600">
                      <Trash2 className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                        Final Confirmation (2 of 2)
                      </div>
                      <h4 id="launchpad-delete-modal-title" className="text-sm font-extrabold text-rose-700">
                        Are you 100% sure? This cannot be undone.
                      </h4>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyActionKey === `delete:${deleteTarget.slug}`}
                    onClick={closeDeleteConfirm}
                    className="cursor-pointer rounded-lg p-1 text-text-muted transition-colors hover:bg-surface-hover hover:text-primary disabled:opacity-50"
                    aria-label="Close final delete confirmation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3 px-6 py-4 text-xs text-text-secondary">
                  <p className="leading-relaxed">
                    You are about to permanently delete{" "}
                    <strong className="text-primary">{deleteTarget.title}</strong> along with all 9 assessment slots,
                    student enrollments ({deleteTarget.enrolled_count}), test attempts, scores, and proctoring snapshots.
                  </p>
                  <p className="rounded-lg border border-rose-500/25 bg-rose-500/[0.05] px-3 py-2 text-[11px] font-bold text-rose-700">
                    This action is permanent and irreversible. Confirm again to delete this Launchpad program now.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-6 py-3.5">
                  <button
                    type="button"
                    disabled={busyActionKey === `delete:${deleteTarget.slug}`}
                    onClick={closeDeleteConfirm}
                    className="cursor-pointer rounded-pill border border-border-subtle px-4 py-1.5 text-xs font-bold text-text-secondary transition hover:bg-surface-hover hover:text-primary disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyActionKey === `delete:${deleteTarget.slug}`}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill bg-rose-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-subtle transition hover:bg-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyActionKey === `delete:${deleteTarget.slug}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Yes, Permanently Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
