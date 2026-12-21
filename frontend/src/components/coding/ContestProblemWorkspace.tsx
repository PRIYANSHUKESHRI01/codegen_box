"use client";

import { SessionLoader } from "@/components/ui/SessionLoader";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Group, Panel, Separator, usePanelRef } from "react-resizable-panels";
import {
  GripVertical,
  GripHorizontal,
  Code2,
  FileText,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  ScanFace,
  ListChecks,
  Rocket,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ProblemHeaderBar } from "@/components/practice/ProblemHeaderBar";
import { ProblemDescriptionPanel } from "@/components/practice/ProblemDescriptionPanel";
import { CodeEditorPanel } from "@/components/practice/CodeEditorPanel";
import { ConsolePanel, ConsoleTab } from "@/components/practice/ConsolePanel";
import { Button } from "@/components/ui/Button";
import { ProblemDetail } from "@/types/problem";
import type { ContestDetail } from "@/types/liveContest";
import { api, API_URL, ApiError } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { toast } from "@/lib/toast";
import { useJudgedRun } from "@/lib/useJudgedRun";
import { useResilientNavigation } from "@/lib/useResilientNavigation";
import { useAuthGuard } from "@/lib/useAuthGuard";
import { pickInitialLanguage, recallLastLanguage, rememberLastLanguage } from "@/lib/studentPreferences";
import { cn } from "@/lib/utils";
import { useProctoring } from "@/lib/proctoring/useProctoring";
import { useVaultDualCamera } from "@/lib/vaultProctoring/useVaultDualCamera";
import { VaultBackCameraCard } from "@/components/proctoring/VaultBackCameraCard";
import { ProctoringConsentGate } from "@/components/proctoring/ProctoringConsentGate";
import { contestProblemHref } from "@/components/contests/ContestProblemRow";
import { loadContestProblem, peekContestProblem, prefetchContestProblem, seedContestProblems } from "@/lib/contestProblemPrefetch";
import { warmUpEditor } from "@/lib/editorWarmup";
import { StrikePill } from "@/components/proctoring/InterviewSessionHud";
import { ProctoringOverlay, ProctoringStatusPill } from "@/components/proctoring/ProctoringOverlay";
import { ProctoringLockedScreen } from "@/components/proctoring/ProctoringLockedScreen";
import { ProctoringScreenFrame } from "@/components/proctoring/ProctoringScreenFrame";
import { RoomBackdrop } from "@/components/dashboard/interviews/room/RoomBackdrop";

function draftKey(contestSlug: string, contestProblemId: string, language: string) {
  return `aptrun:contest-draft:${contestSlug}:${contestProblemId}:${language}`;
}

export function ContestProblemWorkspace({ mode = "contest" }: { mode?: "contest" | "assessment" }) {
  return (
    <Suspense fallback={<SessionLoader />}>
      <ContestProblemWorkspaceContent mode={mode} />
    </Suspense>
  );
}

function ContestProblemWorkspaceContent({ mode }: { mode: "contest" | "assessment" }) {
  const { status, user } = useAuthGuard(["user"]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = searchParams.get("contest") ?? searchParams.get("slug") ?? "";
  const urlProblemId = searchParams.get("contestProblemId") ?? "";
  const assessmentSlug = searchParams.get("assessment") ?? "";
  const campusDriveSlug = searchParams.get("campus_drive") ?? "";
  const campusRoundNum = searchParams.get("round") ?? "";
  const nav = useResilientNavigation();

  const [activeProblemId, setActiveProblemId] = useState(urlProblemId);
  const [proctoringAnchorId, setProctoringAnchorId] = useState(urlProblemId);

  // Sync URL query param changes (e.g. initial arrival or browser Back/Forward), and lock proctoringAnchorId
  // per contest slug so switching Q1 <-> Q2 <-> Q3 never tears down or restarts the proctoring engine.
  useEffect(() => {
    if (urlProblemId) {
      setActiveProblemId(urlProblemId);
      setProctoringAnchorId((prev) => prev || urlProblemId);
    }
  }, [urlProblemId]);

  const prevSlugRef = useRef(slug);
  useEffect(() => {
    if (prevSlugRef.current !== slug) {
      prevSlugRef.current = slug;
      setProctoringAnchorId(urlProblemId);
      setActiveProblemId(urlProblemId);
    }
  }, [slug, urlProblemId]);

  const contestProblemId = activeProblemId || urlProblemId;

  const isCampusDrive = Boolean(campusDriveSlug);
  const isCampusFlow = mode === "assessment" || Boolean(assessmentSlug) || isCampusDrive;
  const isLaunchpadFlow = Boolean(assessmentSlug) && !isCampusDrive;
  const backHref = isCampusDrive
    ? `/dashboard/drives?campusDrive=${encodeURIComponent(campusDriveSlug)}`
    : isLaunchpadFlow
      ? `/dashboard/assessments/view?slug=${encodeURIComponent(assessmentSlug)}`
      : isCampusFlow
        ? "/dashboard/assessments"
        : slug
          ? `/dashboard/contests/view?slug=${slug}`
          : "/dashboard/contests";
  const backLabel = isCampusDrive ? "Back to Placement Drive" : isCampusFlow ? "Back to Campus Assessment" : "Back to Contest";

  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [, setPoints] = useState<number | null>(null);
  const [contestProblems, setContestProblems] = useState<NonNullable<ContestDetail["problems"]>>([]);
  const [submittedProblemIds, setSubmittedProblemIds] = useState<Set<string>>(() => new Set());
  const [solvedProblemIds, setSolvedProblemIds] = useState<Set<string>>(() => new Set());
  const [savedDraftProblemIds, setSavedDraftProblemIds] = useState<Set<string>>(() => new Set());
  const [questionsPreloaded, setQuestionsPreloaded] = useState(false);
  const [dualCameraRequired, setDualCameraRequired] = useState(false);
  const [estimatedDurationSeconds, setEstimatedDurationSeconds] = useState<number>(3600);
  const [contestTitle, setContestTitle] = useState<string>("");
  const [campusSubmitted, setCampusSubmitted] = useState(false);
  const [finishingCampusRound, setFinishingCampusRound] = useState(false);
  const [advancingNextStage, setAdvancingNextStage] = useState(false);
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);
  const [lastSubmittedVerdict, setLastSubmittedVerdict] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "not_found" | "forbidden" | "error">("loading");
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [language, setLanguage] = useState<string>("javascript");
  const [code, setCode] = useState("");
  const [fontSize, setFontSize] = useState(14);
  const [revealedHints, setRevealedHints] = useState(0);
  const [activeExample, setActiveExample] = useState(0);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>("testcase");
  const consolePanel = usePanelRef();
  const mobileConsoleRef = useRef<HTMLDivElement | null>(null);
  const [consoleCollapsed, setConsoleCollapsed] = useState(true);
  const [consoleExpanded, setConsoleExpanded] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [mobileView, setMobileView] = useState<"problem" | "code">("problem");

  const proctoringBasePath = `/contests/${slug}/problems/${proctoringAnchorId || contestProblemId}`;
  const problemBasePath = `/contests/${slug}/problems/${contestProblemId}`;

  // A stable getter (never changes identity) so useProctoring's violation
  // listeners don't need to re-register on every keystroke just because
  // `code` changed — they read the latest value through this ref instead.
  const codeRef = useRef({ code: "", language: "javascript" });
  useEffect(() => {
    codeRef.current = { code, language };
  }, [code, language]);
  const getCurrentCode = useCallback(() => codeRef.current, []);

  const draftSaveTimerRef = useRef<number | null>(null);
  const flushDraftSave = useCallback(
    (targetProblemId?: string | number, targetLang?: string, targetCode?: string) => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
        draftSaveTimerRef.current = null;
      }
      if (typeof window === "undefined" || !slug) return;
      const pid = String(targetProblemId ?? contestProblemId ?? "");
      if (!pid) return;
      const lang = targetLang ?? codeRef.current.language;
      const val = targetCode ?? codeRef.current.code;
      window.localStorage.setItem(draftKey(slug, pid, lang), val);
    },
    [slug, contestProblemId]
  );

  useEffect(() => {
    return () => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
        draftSaveTimerRef.current = null;
      }
    };
  }, []);

  const dualCamStartExtrasRef = useRef<() => Record<string, unknown> | null>(() => null);
  const dualCamSuspiciousRef = useRef<(type: string, data?: Record<string, unknown>) => void>(() => undefined);

  const proctoringReady =
    status === "ready" &&
    !campusSubmitted &&
    Boolean(slug && contestProblemId) &&
    loadState !== "not_found" &&
    loadState !== "forbidden" &&
    loadState !== "error";

  const proctoring = useProctoring({
    basePath: proctoringBasePath,
    activeProblemId: contestProblemId,
    keepKey: isCampusFlow && assessmentSlug ? `assessment:${assessmentSlug}` : undefined,
    requireScreenShare: true,
    requireChromium: true,
    enabled: proctoringReady,
    getCurrentCode,
    getStartExtras: () => dualCamStartExtrasRef.current(),
    onSuspiciousEvent: (type, data) => dualCamSuspiciousRef.current(type, data),
  });

  const handoffPairToken =
    typeof window !== "undefined" && assessmentSlug
      ? window.sessionStorage.getItem(`aptrun:launchpad-pair:${assessmentSlug}`)
      : null;

  const dualCamEnabled = Boolean(
    proctoringReady &&
      dualCameraRequired &&
      proctoring.phase !== "locked" &&
      proctoring.phase !== "completed"
  );

  const dualCam = useVaultDualCamera({
    enabled: dualCamEnabled,
    surface: "contest",
    contestSlug: slug,
    interviewLive: proctoring.phase === "active" || proctoring.phase === "fullscreen_lost",
    interviewEnded: campusSubmitted || proctoring.phase === "locked" || proctoring.phase === "completed",
    frontCameraStream: proctoring.cameraStream,
    estimatedDurationSeconds,
    preferredPairToken: handoffPairToken,
  });

  useEffect(() => {
    dualCamStartExtrasRef.current = () => {
      const token = dualCam.pairToken || handoffPairToken;
      return token ? { pair_token: token } : null;
    };
  }, [dualCam.pairToken, handoffPairToken]);

  useEffect(() => {
    dualCamSuspiciousRef.current = (type, data) => {
      if (dualCamEnabled) dualCam.triggerSuspiciousCapture(type, data);
    };
  }, [dualCamEnabled, dualCam]);

  const prevPhoneLiveRef = useRef(false);
  const backCamBlockedRef = useRef(false);
  const handedOffRef = useRef(false);
  const abandonSentRef = useRef(false);
  const hasEnteredLaunchpadCodingRef = useRef(false);

  useEffect(() => {
    if (isLaunchpadFlow && status === "ready" && loadState === "ready") {
      hasEnteredLaunchpadCodingRef.current = true;
    }
  }, [isLaunchpadFlow, status, loadState]);

  const sendLaunchpadAbandon = useCallback(
    (reason = "Exited Coding round mid-sitting") => {
      if (!isLaunchpadFlow || !assessmentSlug || !hasEnteredLaunchpadCodingRef.current || handedOffRef.current || abandonSentRef.current || campusSubmitted) {
        return;
      }
      abandonSentRef.current = true;
      const token = getToken?.() ?? null;
      try {
        if (typeof fetch === "function") {
          void fetch(`${API_URL ?? ""}/assessments/${encodeURIComponent(assessmentSlug)}/abandon`, {
            method: "POST",
            keepalive: true,
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ reason }),
          }).catch(() => undefined);
        }
      } catch {
        /* ignore unload errors */
      }
    },
    [isLaunchpadFlow, assessmentSlug, campusSubmitted]
  );

  useEffect(() => {
    if (!isLaunchpadFlow || typeof window === "undefined") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasEnteredLaunchpadCodingRef.current && !handedOffRef.current) {
        e.preventDefault();
        e.returnValue = "Exiting mid-assessment will lock your attempt until SuperAdmin grants re-access.";
      }
    };
    const handlePageHide = () => {
      sendLaunchpadAbandon();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
      sendLaunchpadAbandon();
    };
  }, [isLaunchpadFlow, sendLaunchpadAbandon]);

  const handleExitLaunchpadCoding = useCallback(async () => {
    if (!isLaunchpadFlow || !assessmentSlug) {
      nav.go(backHref);
      return;
    }
    if (typeof window !== "undefined" && !window.confirm("Exiting mid-assessment will lock this attempt until SuperAdmin grants re-access. Leave anyway?")) {
      return;
    }
    abandonSentRef.current = true;
    await api
      .post(`/assessments/${encodeURIComponent(assessmentSlug)}/abandon`, {
        reason: "Exited Coding round mid-sitting",
      })
      .catch(() => undefined);
    nav.go(backHref);
  }, [isLaunchpadFlow, assessmentSlug, nav, backHref]);
  useEffect(() => {
    if (!dualCamEnabled) return;
    if (dualCam.isPhoneLive) {
      prevPhoneLiveRef.current = true;
    }
    const isLiveRoom = proctoring.phase === "active" || proctoring.phase === "fullscreen_lost";
    const disconnectedInRoom =
      isLiveRoom &&
      !campusSubmitted &&
      !backCamBlockedRef.current &&
      (Boolean(dualCam.phoneLocked) ||
        dualCam.phoneStatus === "disconnected" ||
        (prevPhoneLiveRef.current && !dualCam.isPhoneLive));

    if (disconnectedInRoom) {
      backCamBlockedRef.current = true;
      const reason =
        dualCam.phoneLockReason ||
        "Your coding round has been blocked because your back-side phone camera disconnected during the test.";
      dualCam.triggerSuspiciousCapture("back_camera_disconnected");
      void api
        .post(`${proctoringBasePath}/proctoring/violations`, {
          type: "back_camera_disconnected",
          meta: { reason },
          current_code: codeRef.current.code,
          language: codeRef.current.language,
        })
        .catch(() => undefined);
      proctoring.lockSession(reason);
    }
  }, [dualCamEnabled, dualCam, proctoring, campusSubmitted, proctoringBasePath]);

  const problemHref = useCallback(
    (targetId: number | string) => {
      if (mode === "assessment" || isCampusDrive) {
        const params = new URLSearchParams({
          slug,
          contestProblemId: String(targetId),
        });
        if (assessmentSlug) params.set("assessment", assessmentSlug);
        if (campusDriveSlug) params.set("campus_drive", campusDriveSlug);
        if (campusRoundNum) params.set("round", campusRoundNum);
        return `/dashboard/assessments/coding?${params.toString()}`;
      }
      return isLaunchpadFlow && assessmentSlug
        ? `${contestProblemHref(slug, targetId)}&assessment=${encodeURIComponent(assessmentSlug)}`
        : contestProblemHref(slug, targetId);
    },
    [mode, slug, isCampusDrive, assessmentSlug, campusDriveSlug, campusRoundNum, isLaunchpadFlow]
  );

  const applyLoadedProblem = useCallback(
    (res: { problem: ProblemDetail; points: number; dual_camera_required?: boolean }) => {
      setProblem(res.problem);
      setPoints(res.points);
      if (typeof res.dual_camera_required === "boolean") {
        setDualCameraRequired(res.dual_camera_required);
      }
      setRevealedHints(0);
      setActiveExample(0);
      setConsoleTab("testcase");
      setLanguage(pickInitialLanguage(Object.keys(res.problem.starter_code ?? {}), user, recallLastLanguage(user?.id)));
      setLoadState("ready");
    },
    [user]
  );

  const handleSwitchProblem = useCallback(
    (targetId: number | string) => {
      const nextId = String(targetId);
      if (!slug || !nextId || nextId === String(contestProblemId)) return;

      // Persist the active question's current buffer synchronously before toggling so no code progress is ever lost.
      if (problem && contestProblemId && typeof window !== "undefined") {
        flushDraftSave(contestProblemId, language, code);
        if (code !== (problem.starter_code[language] ?? "")) {
          setSavedDraftProblemIds((prev) => new Set(prev).add(String(contestProblemId)));
        }
        setSavedAt(Date.now());
      }

      const targetHref = problemHref(nextId);

      // Update address bar cleanly in-place (no Next.js route transition / engine teardown).
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", targetHref);
      }
      setActiveProblemId(nextId);

      // Synchronously apply from memory cache if already loaded/prefetched for 0ms question toggling.
      const cached = peekContestProblem(slug, nextId);
      if (cached) {
        applyLoadedProblem(cached);
      }
    },
    [slug, contestProblemId, problem, language, code, problemHref, applyLoadedProblem]
  );

  useEffect(() => {
    if (status !== "ready") return;
    warmUpEditor();
    if (isCampusFlow) {
      router.prefetch("/dashboard/interviews/session");
    }
      if (!slug) {
        setLoadState("not_found");
        return;
      }
      if (!contestProblemId) {
        return;
      }

    const cached = peekContestProblem(slug, contestProblemId);
    if (cached) {
      applyLoadedProblem(cached);
      return;
    }

    // Wait for the bulk `/contests/${slug}?include_details=1` request below to pre-load all
    // contest problems in one round-trip before falling back to a single-problem fetch.
    if (!questionsPreloaded) return;

    let cancelled = false;

    loadContestProblem(slug, contestProblemId)
      .then((res) => {
        if (cancelled) return;
        applyLoadedProblem(res);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setLoadState("not_found");
        else if (err instanceof ApiError && err.status === 403) {
          setForbiddenMessage(err.message || null);
          setLoadState("forbidden");
        } else setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, slug, contestProblemId]);

  // Bulk-load the coding round's problem list + problem details in a single round-trip while proctoring loads.
  useEffect(() => {
    if (status !== "ready" || !slug) return;
    let cancelled = false;
    setQuestionsPreloaded(false);
    api
      .get<ContestDetail>(`/contests/${slug}?include_details=1`)
      .then((res) => {
        if (cancelled) return;
        if (res.title) setContestTitle(res.title);
        if (typeof res.dual_camera_required === "boolean") {
          setDualCameraRequired(res.dual_camera_required);
        }
        if (res.start_at && res.end_at) {
          const secs = Math.round((Date.parse(res.end_at) - Date.parse(res.start_at)) / 1000);
          if (Number.isFinite(secs) && secs > 60) {
            setEstimatedDurationSeconds(Math.min(14400, secs));
          }
        }
        if (!res.problems || res.problems.length === 0) {
          if (isCampusFlow && !peekContestProblem(slug, contestProblemId)) {
            setLoadState("forbidden");
          } else if (!contestProblemId) {
            setLoadState("not_found");
          }
          return;
        }
        const resolvedProblemId = contestProblemId || String(res.problems[0].id);
        if (!contestProblemId && resolvedProblemId) {
          setActiveProblemId(resolvedProblemId);
          setProctoringAnchorId((prev) => prev || resolvedProblemId);
        }
        let hydratedActive = Boolean(peekContestProblem(slug, resolvedProblemId));
        if (res.problem_details) {
          seedContestProblems(slug, res.problem_details);
          const match = res.problem_details.find((item) => String(item.id) === String(resolvedProblemId));
          if (match) {
            applyLoadedProblem({ problem: match.problem, points: match.points });
            hydratedActive = true;
          }
        }
        setContestProblems(res.problems);
        const solvedFromServer = new Set<string>();
        res.problems.forEach((cp) => {
          if (cp.solved) solvedFromServer.add(String(cp.id));
          if (!res.problem_details && String(cp.id) !== String(resolvedProblemId)) {
            prefetchContestProblem(slug, cp.id);
          }
        });
        // Fallback single fetch only if bulk response did not hydrate the active problem
        if (!hydratedActive && resolvedProblemId) {
          return loadContestProblem(slug, resolvedProblemId)
            .then((single) => {
              if (!cancelled) applyLoadedProblem(single);
            })
            .catch((err) => {
              if (cancelled) return;
              if (err instanceof ApiError && err.status === 404) setLoadState("not_found");
              else if (err instanceof ApiError && err.status === 403) {
                setForbiddenMessage(err.message || null);
                setLoadState("forbidden");
              } else setLoadState("error");
            });
        }
        if (solvedFromServer.size > 0) {
          setSolvedProblemIds((prev) => {
            const next = new Set(prev);
            solvedFromServer.forEach((id) => next.add(id));
            return next;
          });
        }
        // Detect pre-existing localStorage drafts so left toggle indicates saved progress immediately
        if (typeof window !== "undefined") {
          const existingDrafts = new Set<string>();
          res.problems.forEach((cp) => {
            const prefix = `aptrun:contest-draft:${slug}:${cp.id}:`;
            for (let i = 0; i < window.localStorage.length; i++) {
              const k = window.localStorage.key(i);
              if (k && k.startsWith(prefix)) {
                existingDrafts.add(String(cp.id));
                break;
              }
            }
          });
          if (existingDrafts.size > 0) setSavedDraftProblemIds(existingDrafts);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setLoadState("not_found");
        else if (err instanceof ApiError && err.status === 403) {
          setForbiddenMessage(err.message || null);
          setLoadState("forbidden");
        } else if (!peekContestProblem(slug, contestProblemId)) {
          setLoadState("error");
        }
      })
      .finally(() => {
        if (!cancelled) setQuestionsPreloaded(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, slug]);

  const handleFinishCampusDriveRound = useCallback(async () => {
    if (finishingCampusRound) return;
    if (typeof window !== "undefined" && problem && contestProblemId) {
      flushDraftSave(contestProblemId, language, code);
    }
    setFinishingCampusRound(true);
    try {
      if (dualCamEnabled) {
        await Promise.race([
          dualCam.captureFinalScheduledIfNeeded(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
      }
      if (campusDriveSlug) {
        await api.post(
          `/campus-drives/${encodeURIComponent(campusDriveSlug)}/rounds/${encodeURIComponent(campusRoundNum || "2")}/finish`,
          {}
        );
      }
      proctoring.endSession();
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
      setCampusSubmitted(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not finalize coding round. Please try again.");
      setFinishingCampusRound(false);
    }
  }, [finishingCampusRound, problem, contestProblemId, flushDraftSave, language, code, dualCamEnabled, dualCam, campusDriveSlug, campusRoundNum, proctoring]);

  const handleAdvanceToInterview = useCallback(async () => {
    if (isCampusDrive) {
      handleFinishCampusDriveRound();
      return;
    }
    if (!isCampusFlow || !assessmentSlug || advancingNextStage) return;
    if (typeof window !== "undefined" && problem && contestProblemId) {
      flushDraftSave(contestProblemId, language, code);
    }
    setAdvancingNextStage(true);
    setAutoAdvanceCountdown(null);
    try {
      if (dualCamEnabled) {
        await Promise.race([
          dualCam.captureFinalScheduledIfNeeded(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ]);
      }
      const next = await api.post<{
        next_stage: "coding" | "interview" | "complete";
        interview_slug?: string;
        handoff_pair_token?: string | null;
      }>(
        `/assessments/${encodeURIComponent(assessmentSlug)}/advance`,
        { completed_stage: "coding" }
      );
      if (next.next_stage === "interview" && next.interview_slug) {
        handedOffRef.current = true;
        if (typeof window !== "undefined") {
          const carryToken = next.handoff_pair_token || dualCam.pairToken || handoffPairToken;
          if (carryToken) {
            window.sessionStorage.setItem(`aptrun:launchpad-pair:${assessmentSlug}`, carryToken);
          }
        }
        if (proctoring.handOffSession) proctoring.handOffSession();
        else proctoring.endSession();
        toast.success("Coding round submitted! Opening AI Interview...");
        router.push(`/dashboard/interviews/session?slug=${encodeURIComponent(next.interview_slug)}&assessment=${encodeURIComponent(assessmentSlug)}`);
        return;
      }
      handedOffRef.current = true;
      if (typeof window !== "undefined" && assessmentSlug) {
        window.sessionStorage.removeItem(`aptrun:launchpad-pair:${assessmentSlug}`);
      }
      proctoring.endSession();
      nav.go(backHref);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not launch the AI Interview. Returning to Campus Assessment.");
      handedOffRef.current = true;
      proctoring.endSession();
      nav.go(backHref);
    }
  }, [isCampusDrive, handleFinishCampusDriveRound, isCampusFlow, advancingNextStage, problem, contestProblemId, flushDraftSave, language, code, dualCamEnabled, dualCam, handoffPairToken, proctoring, assessmentSlug, router, nav, backHref]);

  useEffect(() => {
    if (isLaunchpadFlow) {
      router.prefetch("/dashboard/interviews/session");
      void api.get("/integrity/policy?surface=interview").catch(() => undefined);
    }
  }, [isLaunchpadFlow, router]);

  useEffect(() => {
    if (autoAdvanceCountdown === null) return;
    if (autoAdvanceCountdown <= 0) {
      void handleAdvanceToInterview();
      return;
    }
    const id = window.setTimeout(() => setAutoAdvanceCountdown((n) => (n !== null ? n - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [autoAdvanceCountdown, handleAdvanceToInterview]);

  const currentProblemIdx = useMemo(
    () => contestProblems.findIndex((p) => String(p.id) === String(contestProblemId)),
    [contestProblems, contestProblemId]
  );
  const nextUnsolvedProblem = useMemo(() => {
    if (contestProblems.length <= 1) return null;
    const isDone = (id: number | string, solved?: boolean) =>
      Boolean(solved) || solvedProblemIds.has(String(id)) || submittedProblemIds.has(String(id));
    const after = contestProblems.slice(currentProblemIdx + 1).find((p) => !isDone(p.id, p.solved));
    if (after) return after;
    return contestProblems.find((p) => String(p.id) !== String(contestProblemId) && !isDone(p.id, p.solved)) ?? null;
  }, [contestProblems, currentProblemIdx, contestProblemId, submittedProblemIds, solvedProblemIds]);

  useEffect(() => {
    if (!problem) return;
    const saved = window.localStorage.getItem(draftKey(slug, contestProblemId, language));
    setCode(saved ?? problem.starter_code[language] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem, language, contestProblemId]);

  const handleLanguageChange = useCallback(
    (next: string) => {
      flushDraftSave();
      setLanguage(next);
      rememberLastLanguage(user?.id, next);
    },
    [flushDraftSave, user?.id]
  );

  const handleCodeChange = useCallback(
    (value: string) => {
      setCode(value);
      if (!problem) return;
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
      }
      const targetId = String(contestProblemId);
      const targetLang = language;
      draftSaveTimerRef.current = window.setTimeout(() => {
        draftSaveTimerRef.current = null;
        if (typeof window !== "undefined") {
          window.localStorage.setItem(draftKey(slug, targetId, targetLang), value);
        }
      }, 250);
      setSavedDraftProblemIds((prev) => {
        if (prev.has(targetId)) return prev;
        const next = new Set(prev);
        next.add(targetId);
        return next;
      });
      setSavedAt(Date.now());
    },
    [problem, contestProblemId, language, slug]
  );

  const handleReset = useCallback(() => {
    if (!problem) return;
    const starter = problem.starter_code[language] ?? "";
    setCode(starter);
    flushDraftSave(contestProblemId, language, starter);
    setSavedAt(Date.now());
  }, [problem, language, flushDraftSave, contestProblemId]);

  const handleRevealNextHint = useCallback(() => setRevealedHints((n) => n + 1), []);

  const ensureConsoleVisible = () => {
    const panel = consolePanel.current;
    if (panel && (panel.isCollapsed() || panel.getSize().asPercentage < 44)) {
      panel.resize("48%");
    }
    setConsoleCollapsed(false);
    setConsoleExpanded(false);
    requestAnimationFrame(() => {
      mobileConsoleRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const handleToggleConsoleExpand = () => {
    const panel = consolePanel.current;
    if (!panel) return;
    if (consoleExpanded) {
      panel.resize("46%");
      setConsoleExpanded(false);
      setConsoleCollapsed(false);
    } else {
      panel.resize("76%");
      setConsoleExpanded(true);
      setConsoleCollapsed(false);
    }
  };

  const handleToggleConsoleCollapse = () => {
    const panel = consolePanel.current;
    if (!panel) return;
    if (consoleCollapsed || panel.isCollapsed()) {
      panel.resize("46%");
      setConsoleCollapsed(false);
      setConsoleExpanded(false);
    } else {
      panel.collapse();
      setConsoleCollapsed(true);
      setConsoleExpanded(false);
    }
  };

  const handleConsoleTabChange = (tab: ConsoleTab) => {
    setConsoleTab(tab);
    if (consoleCollapsed || consolePanel.current?.isCollapsed()) {
      ensureConsoleVisible();
    }
  };

  const judge = useJudgedRun({
    endpoint: problem ? problemBasePath : null,
    language,
    code,
    minCheckingMs: { run: 450, submit: 650 },
    onStart: () => {
      setConsoleTab("result");
      setMobileView("code");
      ensureConsoleVisible();
    },
    onVerdict: (action, verdict) => {
      if (action !== "submit") return;
      const pid = String(contestProblemId);
      const updatedSubmitted = new Set(submittedProblemIds);
      updatedSubmitted.add(pid);
      setSubmittedProblemIds(updatedSubmitted);

      const updatedSolved = new Set(solvedProblemIds);
      if (verdict.all_passed) {
        updatedSolved.add(pid);
        setSolvedProblemIds(updatedSolved);
      }

      if (!isCampusFlow) {
        if (contestProblems.length > 1) {
          toast.success(
            verdict.all_passed
              ? "Question solved! Toggle to another question on the left anytime."
              : "Submission recorded! You can refine or toggle between questions on the left."
          );
        }
        return;
      }
      setLastSubmittedVerdict(verdict.status ?? (verdict.all_passed ? "Accepted" : "Submitted"));

      const allDone =
        contestProblems.length <= 1 ||
        contestProblems.every((p) => updatedSolved.has(String(p.id)) || updatedSubmitted.has(String(p.id)));
      if (allDone && isLaunchpadFlow) {
        setAutoAdvanceCountdown(3);
      } else if (allDone && isCampusDrive) {
        toast.success("All coding questions submitted! Click Finish & Return to Drive when ready.");
      } else {
        toast.success(
          verdict.all_passed
            ? "Problem solved! Toggle to the next question on the left."
            : "Submission recorded! You can refine or toggle to another question on the left."
        );
      }
    },
  });
  const { state: runState, lastAction, result: runResult, error: runError, progress, startedAt, resultKey, execute: executeCode } = judge;

  const handleRun = useCallback(() => {
    flushDraftSave();
    void executeCode("run");
  }, [flushDraftSave, executeCode]);
  const handleSubmit = useCallback(() => {
    flushDraftSave();
    void executeCode("submit");
  }, [flushDraftSave, executeCode]);
  const handleRetry = useCallback(() => {
    if (lastAction) void executeCode(lastAction);
  }, [lastAction, executeCode]);
  const availableLanguages = useMemo(
    () => (problem ? Object.keys(problem.starter_code) : []),
    [problem]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) handleSubmit();
        else handleRun();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status !== "ready") {
    return <SessionLoader />;
  }

  return (
    <DashboardShell
      role="user"
      title={isCampusDrive ? "Placement Drive · Coding Round" : isCampusFlow ? "Launchpad Coding Round" : "Contest Arena"}
      fullBleed
      fitViewport={loadState === "ready" && !campusSubmitted}
      defaultSidebarCollapsed
      hideChrome={isCampusFlow || campusSubmitted || proctoring.phase === "active" || proctoring.phase === "fullscreen_lost"}
    >
      <div className="flex flex-col flex-1 min-h-0">
        {campusSubmitted && (
          <div data-testid="campus-drive-coding-submitted-screen" className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-background p-6 text-center">
            <RoomBackdrop />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-md rounded-[28px] border border-emerald-500/25 bg-surface/95 backdrop-blur-md p-8 shadow-card space-y-6"
            >
              <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
                <motion.span
                  aria-hidden
                  initial={{ scale: 0.8, opacity: 0.55 }}
                  animate={{ scale: 1.4, opacity: 0 }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  className="absolute inset-0 rounded-full bg-emerald-500/25"
                />
                <motion.span
                  aria-hidden
                  initial={{ scale: 0.85, opacity: 0.4 }}
                  animate={{ scale: 1.2, opacity: 0 }}
                  transition={{ duration: 1.8, delay: 0.35, repeat: Infinity, ease: "easeOut" }}
                  className="absolute inset-2 rounded-full bg-emerald-500/20"
                />
                <motion.div
                  initial={{ scale: 0.35, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-[0_18px_40px_-10px_rgba(16,185,129,0.55)] ring-4 ring-emerald-500/20"
                >
                  <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <motion.path
                      d="M5 13l4 4L19 7"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.48, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.18, ease: "easeOut" }}
                className="space-y-2"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-3xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/25">
                  Placement Drive{campusRoundNum ? ` · Round ${campusRoundNum}` : ""}
                </span>
                <h2 className="text-2xl font-black tracking-tight text-primary">Coding Round Submitted</h2>
                <p className="text-xs leading-relaxed text-text-secondary">
                  Your solutions for <strong className="font-semibold text-primary">{contestTitle || "this coding assessment"}</strong> have been securely saved and submitted. Updates will be shared by your placement cell.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.28, ease: "easeOut" }}
                className="grid grid-cols-2 gap-2.5 rounded-2xl border border-border-subtle bg-elevated/75 p-3.5 text-left text-2xs"
              >
                <div>
                  <span className="text-text-muted block">Submitted</span>
                  <span className="font-extrabold text-primary text-sm">
                    {Math.max(submittedProblemIds.size, solvedProblemIds.size)}/{Math.max(1, contestProblems.length)} Questions
                  </span>
                </div>
                <div>
                  <span className="text-text-muted block">Status</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">Submitted</span>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.35, ease: "easeOut" }}
              >
                <button
                  type="button"
                  onClick={() => nav.go(backHref)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition-all hover:brightness-105 active:scale-[0.98]"
                >
                  <span>Back to Placement Drive</span>
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              </motion.div>
            </motion.div>
          </div>
        )}

        {!campusSubmitted && loadState === "not_found" && (
          <CenteredNotice
            heading="Problem not found"
            body={isCampusFlow ? "This coding assessment question doesn't exist." : "This contest problem doesn't exist."}
            onBack={() => nav.go(backHref)}
            backLabel={backLabel}
          />
        )}

        {!campusSubmitted && loadState === "forbidden" && (
          <CenteredNotice
            heading={forbiddenMessage?.toLowerCase().includes("suspicious") || forbiddenMessage?.toLowerCase().includes("locked out") ? "Blocked · Suspicious Activity" : "Not available yet"}
            body={
              forbiddenMessage ??
              (isCampusFlow
                ? "Please unlock this stage from your Campus Assessment dashboard first."
                : "You need to register for this contest before you can open its problems.")
            }
            onBack={() => nav.go(backHref)}
            backLabel={backLabel}
          />
        )}

        {!campusSubmitted && loadState === "error" && (
          <CenteredNotice heading="Couldn't load this problem" body="Something went wrong talking to the server. Please try again." retry />
        )}

        {!campusSubmitted && (loadState === "loading" || loadState === "ready") && proctoring.phase === "idle" && (
          <ProctoringScreenFrame testId="proctoring-preparing">
            <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden bg-background p-6 text-center">
              <RoomBackdrop />
              <div className="relative z-10 flex flex-col items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-primary/30 bg-accent-primary/10 text-accent-primary shadow-md">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-extrabold text-primary">Preparing Proctoring Environment…</h2>
                  <p className="text-xs text-text-muted max-w-sm">
                    Verifying exam rules and pre-loading your coding questions in the background.
                  </p>
                </div>
              </div>
            </div>
          </ProctoringScreenFrame>
        )}

        {!campusSubmitted &&
          (loadState === "loading" || loadState === "ready") &&
          (proctoring.phase === "consent" || proctoring.phase === "starting" || proctoring.phase === "blocked") && (
            <ProctoringConsentGate
              phase={proctoring.phase}
              consentError={proctoring.consentError}
              devicePreviewReady={proctoring.devicePreviewReady}
              previewVideoRef={proctoring.previewVideoRef}
              onEnableDevices={proctoring.enableDevicePreview}
              onConsent={(photo, descriptor) => {
                if (loadState !== "ready" || !questionsPreloaded || !problem) {
                  toast.info("Still finishing loading all coding questions — please wait a moment.");
                  return;
                }
                if (dualCamEnabled && !dualCam.isPhoneLive) {
                  toast.error("Please scan the QR code and connect your back-side phone camera before starting.");
                  return;
                }
                if (photo) proctoring.setBaselineIdentity?.(photo, descriptor);
                void proctoring.grantConsentAndStart();
              }}
              badge={
                isCampusDrive
                  ? "Placement Drive · Coding Assessment"
                  : isCampusFlow
                    ? "Campus Assessment · Coding Round"
                    : "Proctored Coding Contest"
              }
              sessionNote={
                loadState === "ready" && questionsPreloaded
                  ? contestProblems.length > 1
                    ? `All ${contestProblems.length} coding questions pre-loaded & ready`
                    : "Coding challenge pre-loaded & ready"
                  : "Pre-loading all coding questions in background…"
              }
              startLabel={
                loadState !== "ready" || !questionsPreloaded
                  ? "Pre-loading Questions…"
                  : isCampusDrive
                    ? "Start Coding Assessment"
                    : undefined
              }
              requireVerificationPhoto={true}
              cameraStream={proctoring.cameraStream}
              candidateName={user?.name ?? ""}
              onLeave={() => void handleExitLaunchpadCoding()}
              extraGateSlot={dualCamEnabled ? <VaultBackCameraCard dualCam={dualCam} subjectLabel="coding round" /> : undefined}
              extraGatePassed={!dualCamEnabled || dualCam.isPhoneLive}
              extraGatePendingText="Scan the QR code with your phone and connect your back camera before starting."
              preloadedQuestionsCount={contestProblems.length > 0 ? contestProblems.length : (problem ? 1 : 0)}
            />
          )}

        {!campusSubmitted && loadState === "ready" && problem && proctoring.phase === "locked" && (
          <ProctoringLockedScreen session={proctoring.session} onBack={() => nav.go(backHref)} />
        )}

        {!campusSubmitted && loadState === "ready" && problem && (proctoring.phase === "active" || proctoring.phase === "fullscreen_lost") && (
          <>
            <ProctoringOverlay
              phase={proctoring.phase}
              session={proctoring.session}
              lastViolation={proctoring.lastViolation}
              studentName={user?.name ?? "Student"}
              rollNumber={user?.roll_number ?? null}
              onResumeFullscreen={proctoring.resumeFullscreen}
              hideStatusPill
            />

            <ProblemHeaderBar
              problem={problem}
              onBack={() => void handleExitLaunchpadCoding()}
              backPending={nav.pending}
              onRun={handleRun}
              onSubmit={handleSubmit}
              running={runState === "running"}
              activeAction={runState === "running" ? lastAction : null}
              backLabel={backLabel}
              statusSlot={
                (dualCamEnabled || proctoring.session) ? (
                  <div className="flex items-center gap-2">
                    {dualCamEnabled && (
                      <span
                        className={cn(
                          "hidden sm:inline-flex items-center gap-1.5 rounded-control border px-2 py-1 text-2xs font-bold",
                          dualCam.isPhoneLive
                            ? "border-status-success/30 bg-status-success/10 text-status-success"
                            : "border-status-warning/40 bg-status-warning/10 text-status-warning"
                        )}
                        title="Back-side phone camera monitoring status"
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", dualCam.isPhoneLive ? "animate-pulse bg-status-success" : "bg-status-warning")} />
                        {dualCam.isPhoneLive ? "Back Cam Live" : "Back Cam Offline"}
                      </span>
                    )}
                    {proctoring.session ? <ProctoringStatusPill session={proctoring.session} /> : null}
                  </div>
                ) : undefined
              }
              rightSlot={
                isCampusDrive ? (
                  <button
                    type="button"
                    disabled={finishingCampusRound}
                    onClick={() => void handleFinishCampusDriveRound()}
                    className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {finishingCampusRound ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span className="hidden md:inline">{finishingCampusRound ? "Submitting Round..." : "Finish & Return to Drive"}</span>
                    <span className="md:hidden">{finishingCampusRound ? "Submitting..." : "Finish Round"}</span>
                  </button>
                ) : isLaunchpadFlow ? (
                  <button
                    type="button"
                    onClick={() => void handleAdvanceToInterview()}
                    disabled={advancingNextStage}
                    className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {advancingNextStage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                    <span className="hidden md:inline">Finish &amp; Start AI Interview</span>
                    <span className="md:hidden">AI Interview</span>
                  </button>
                ) : undefined
              }
            />

            {isCampusFlow && autoAdvanceCountdown !== null && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
                <div className="w-full max-w-md rounded-[24px] border border-border-strong bg-surface p-6 shadow-2xl space-y-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-primary">Coding Round Submitted!</h3>
                    <p className="text-xs text-text-secondary">
                      Latest verdict: <strong className="text-primary">{lastSubmittedVerdict ?? "Submitted"}</strong>. Launching AI Interview in{" "}
                      <strong className="text-accent-primary">{autoAdvanceCountdown}s</strong>…
                    </p>
                  </div>
                  <div className="flex gap-2.5 pt-1">
                    {nextUnsolvedProblem && (
                      <button
                        type="button"
                        onClick={() => setAutoAdvanceCountdown(null)}
                        className="flex-1 cursor-pointer rounded-full border border-border-subtle px-4 py-2 text-xs font-bold text-text-secondary hover:text-primary"
                      >
                        Solve Next Question
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleAdvanceToInterview()}
                      disabled={advancingNextStage}
                      className="flex-1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-bold text-white"
                    >
                      {advancingNextStage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                      Start AI Interview Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="hidden lg:flex flex-1 min-h-0">
              {contestProblems.length > 0 && (
                <aside className="w-[256px] shrink-0 border-r border-border-subtle bg-surface/95 flex flex-col justify-between overflow-hidden">
                  <div className="flex-1 min-h-0 flex flex-col">
                    {isCampusDrive ? (
                      <div className="px-3.5 pt-3 pb-2.5 border-b border-border-subtle bg-gradient-to-b from-indigo-500/[0.06] to-transparent space-y-1.5 shrink-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                            <Rocket className="w-3.5 h-3.5" />
                            Campus Drive · Round {campusRoundNum || 2}
                          </span>
                          <span className="text-[10px] font-bold text-text-muted">Coding</span>
                        </div>
                        <p className="text-[10px] text-text-muted leading-tight">
                          Toggle between Q1–Q3 anytime. Your code progress saves automatically per question.
                        </p>
                      </div>
                    ) : isLaunchpadFlow ? (
                      <div className="px-3.5 pt-3 pb-2.5 border-b border-border-subtle bg-gradient-to-b from-indigo-500/[0.06] to-transparent space-y-2 shrink-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                            <Rocket className="w-3.5 h-3.5" />
                            Launchpad · Stage 2
                          </span>
                          <span className="text-[10px] font-bold text-text-muted">Coding</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-[9px] font-bold text-center">
                          <span className="rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 py-1 px-1 truncate">
                            1. Soft ✓
                          </span>
                          <span className="rounded-md bg-indigo-600 text-white py-1 px-1 truncate">
                            2. Coding
                          </span>
                          <span className="rounded-md bg-elevated text-text-muted py-1 px-1 truncate">
                            3. Interview
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="px-3.5 pt-3 pb-2.5 border-b border-border-subtle bg-gradient-to-b from-accent-primary/[0.06] to-transparent space-y-1 shrink-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-accent-primary truncate">
                            <ListChecks className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{contestTitle || "Proctored Contest"}</span>
                          </span>
                        </div>
                        <p className="text-[10px] text-text-muted leading-tight">
                          {contestProblems.length > 1
                            ? `Toggle between Q1–Q${contestProblems.length} anytime. Code saves automatically per question.`
                            : "Full proctoring active. Code progress saves automatically."}
                        </p>
                      </div>
                    )}
                    <div className="px-3.5 py-3 border-b border-border-subtle flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <ListChecks className="w-4 h-4 text-accent-primary shrink-0" />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">Questions</span>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">
                        {solvedProblemIds.size}/{contestProblems.length} Solved
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                      {contestProblems.map((cp, idx) => {
                        const pid = String(cp.id);
                        const isCurrent = pid === String(contestProblemId);
                        const isSolved = solvedProblemIds.has(pid) || Boolean(cp.solved);
                        const isAttempted = !isSolved && submittedProblemIds.has(pid);
                        const hasDraft = savedDraftProblemIds.has(pid);
                        return (
                          <button
                            key={cp.id}
                            type="button"
                            onMouseEnter={() => prefetchContestProblem(slug, cp.id)}
                            onClick={() => handleSwitchProblem(cp.id)}
                            className={cn(
                              "w-full text-left rounded-xl p-2.5 border transition-all flex flex-col gap-1.5",
                              isCurrent
                                ? "bg-accent-primary/10 border-accent-primary/50 shadow-sm"
                                : isSolved
                                ? "bg-emerald-500/[0.06] border-emerald-500/30 hover:bg-emerald-500/10"
                                : "bg-elevated/40 border-border-subtle hover:border-border-strong hover:bg-elevated/70"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide",
                                  isCurrent
                                    ? "bg-accent-primary text-white"
                                    : isSolved
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                    : "bg-surface text-text-secondary border border-border-subtle"
                                )}
                              >
                                Q{idx + 1}
                              </span>
                              {isSolved ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Solved
                                </span>
                              ) : isAttempted ? (
                                <span className="text-[10px] font-bold text-amber-500">Submitted</span>
                              ) : hasDraft ? (
                                <span className="text-[10px] font-bold text-sky-600 dark:text-sky-300">Saved</span>
                              ) : (
                                <span className="text-[10px] font-semibold text-text-muted">{cp.points} pts</span>
                              )}
                            </div>

                            <p className={cn("text-xs font-bold leading-snug line-clamp-2", isCurrent ? "text-primary" : "text-text-secondary")}>
                              {cp.problem.title}
                            </p>

                            <div className="flex items-center justify-between text-[10px] font-semibold text-text-muted">
                              <span
                                className={cn(
                                  "capitalize",
                                  cp.problem.difficulty === "easy"
                                    ? "text-emerald-500"
                                    : cp.problem.difficulty === "hard"
                                    ? "text-rose-500"
                                    : "text-amber-500"
                                )}
                              >
                                {cp.problem.difficulty}
                              </span>
                              <span>{cp.points} pts</span>
                            </div>
                          </button>
                        );
                      })}

                      {nextUnsolvedProblem && (submittedProblemIds.has(String(contestProblemId)) || solvedProblemIds.has(String(contestProblemId))) && (
                        <button
                          type="button"
                          onClick={() => handleSwitchProblem(nextUnsolvedProblem.id)}
                          className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-accent-primary/35 bg-accent-primary/10 px-3 py-2 text-[11px] font-bold text-accent-primary hover:bg-accent-primary/15 transition-colors"
                        >
                          <span>Next Unsolved</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3 border-t border-border-subtle bg-elevated/40 space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-text-muted px-0.5">
                      <span className="inline-flex items-center gap-1 text-emerald-500 font-bold">
                        <ScanFace className="w-3.5 h-3.5" />
                        AI Proctor Active
                      </span>
                      {proctoring.session && <StrikePill session={proctoring.session} className="py-0.5 px-2 text-[10px]" />}
                    </div>
                    {isCampusDrive ? (
                      <button
                        type="button"
                        onClick={handleFinishCampusDriveRound}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white shadow-sm transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Finish &amp; Return to Drive</span>
                      </button>
                    ) : isLaunchpadFlow ? (
                      <button
                        type="button"
                        onClick={() => void handleAdvanceToInterview()}
                        disabled={advancingNextStage}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white shadow-sm transition-colors disabled:opacity-60"
                      >
                        {advancingNextStage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                        <span>Finish &amp; Start AI Interview</span>
                      </button>
                    ) : null}
                  </div>
                </aside>
              )}

              <Group orientation="horizontal" className="h-full w-full flex-1 min-h-0">
                <Panel defaultSize="42%" minSize="28%" maxSize="62%">
                  <div className="h-full border-r border-border-subtle">
                    <ProblemDescriptionPanel
                      problem={problem}
                      revealedHints={revealedHints}
                      onRevealNextHint={handleRevealNextHint}
                      preventCopy
                    />
                  </div>
                </Panel>
                <ResizeHandle direction="horizontal" />
                <Panel defaultSize="58%" minSize="38%">
                  <Group orientation="vertical" className="h-full w-full">
                    <Panel defaultSize="92%" minSize="22%">
                      <CodeEditorPanel
                        language={language}
                        availableLanguages={availableLanguages}
                        onLanguageChange={handleLanguageChange}
                        code={code}
                        onCodeChange={handleCodeChange}
                        onReset={handleReset}
                        fontSize={fontSize}
                        onFontSizeChange={setFontSize}
                        savedAt={savedAt}
                        onRun={handleRun}
                        onSubmit={handleSubmit}
                        restrictClipboard
                        disableCopyPaste
                      />
                    </Panel>
                    <ResizeHandle direction="vertical" />
                    <Panel
                      defaultSize="42px"
                      collapsedSize="42px"
                      collapsible
                      minSize="20%"
                      panelRef={consolePanel}
                      onResize={(size) => {
                        const isCollapsedNow = size.asPercentage <= 10;
                        setConsoleCollapsed(isCollapsedNow);
                        if (!isCollapsedNow && size.asPercentage < 65) {
                          setConsoleExpanded(false);
                        }
                      }}
                    >
                      <ConsolePanel
                        examples={problem.examples}
                        activeExample={activeExample}
                        onSelectExample={setActiveExample}
                        activeTab={consoleTab}
                        onTabChange={handleConsoleTabChange}
                        lastAction={lastAction}
                        runState={runState}
                        runResult={runResult}
                        errorMessage={runError}
                        progress={progress}
                        startedAt={startedAt}
                        resultKey={resultKey}
                        caseCounts={problem.case_counts}
                        isSql={problem.problem_type === "sql"}
                        expanded={consoleExpanded}
                        onToggleExpand={handleToggleConsoleExpand}
                        collapsed={consoleCollapsed}
                        onToggleCollapse={handleToggleConsoleCollapse}
                        onSubmit={handleSubmit}
                        onRetry={handleRetry}
                      />
                    </Panel>
                  </Group>
                </Panel>
              </Group>
            </div>

            <div className="flex lg:hidden flex-col flex-1 min-h-0">
              {contestProblems.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border-subtle bg-elevated/40 px-3 py-2 shrink-0">
                  {contestProblems.map((cp, idx) => {
                    const pid = String(cp.id);
                    const isCurrent = pid === String(contestProblemId);
                    const isSolved = solvedProblemIds.has(pid) || Boolean(cp.solved);
                    return (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => handleSwitchProblem(cp.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border whitespace-nowrap transition-colors",
                          isCurrent
                            ? "bg-accent-primary text-white border-accent-primary"
                            : isSolved
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-surface text-text-secondary border-border-subtle"
                        )}
                      >
                        {isSolved && <CheckCircle2 className="w-3 h-3" />}
                        <span>Q{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex border-b border-border-subtle shrink-0">
                <button
                  onClick={() => setMobileView("problem")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition-colors",
                    mobileView === "problem" ? "border-accent-primary text-accent-primary" : "border-transparent text-text-muted"
                  )}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Problem
                </button>
                <button
                  onClick={() => setMobileView("code")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition-colors",
                    mobileView === "code" ? "border-accent-primary text-accent-primary" : "border-transparent text-text-muted"
                  )}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Code
                </button>
              </div>

              <div className="flex-1 min-h-0">
                {mobileView === "problem" ? (
                  <ProblemDescriptionPanel
                    problem={problem}
                    revealedHints={revealedHints}
                    onRevealNextHint={handleRevealNextHint}
                    preventCopy
                  />
                ) : (
                  <div className="flex flex-col h-full">
                    <div className="flex-1 min-h-0">
                      <CodeEditorPanel
                        language={language}
                        availableLanguages={availableLanguages}
                        onLanguageChange={handleLanguageChange}
                        code={code}
                        onCodeChange={handleCodeChange}
                        onReset={handleReset}
                        fontSize={fontSize}
                        onFontSizeChange={setFontSize}
                        savedAt={savedAt}
                        onRun={handleRun}
                        onSubmit={handleSubmit}
                        restrictClipboard
                        disableCopyPaste
                      />
                    </div>
                    <div ref={mobileConsoleRef} className="h-72 border-t border-border-subtle shrink-0">
                      <ConsolePanel
                        examples={problem.examples}
                        activeExample={activeExample}
                        onSelectExample={setActiveExample}
                        activeTab={consoleTab}
                        onTabChange={setConsoleTab}
                        lastAction={lastAction}
                        runState={runState}
                        runResult={runResult}
                        errorMessage={runError}
                        progress={progress}
                        startedAt={startedAt}
                        resultKey={resultKey}
                        caseCounts={problem.case_counts}
                        isSql={problem.problem_type === "sql"}
                        onSubmit={handleSubmit}
                        onRetry={handleRetry}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}

function ResizeHandle({ direction }: { direction: "horizontal" | "vertical" }) {
  return (
    <Separator
      className={cn(
        "group relative bg-border-subtle hover:bg-accent-primary/40 transition-colors shrink-0",
        direction === "horizontal" ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize"
      )}
    >
      <div
        className={cn(
          "absolute flex items-center justify-center text-text-muted group-hover:text-accent-primary transition-colors pointer-events-none",
          direction === "horizontal" ? "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-3" : "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-3"
        )}
      >
        {direction === "horizontal" ? <GripVertical className="w-3 h-3" /> : <GripHorizontal className="w-3 h-3" />}
      </div>
    </Separator>
  );
}

function CenteredNotice({ heading, body, onBack, backLabel = "Back", retry }: { heading: string; body: string; onBack?: () => void; backLabel?: string; retry?: boolean }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center max-w-sm space-y-3">
        <h3 className="text-lg font-bold text-primary">{heading}</h3>
        <p className="text-sm text-text-secondary">{body}</p>
        {retry ? (
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            Retry
          </Button>
        ) : (
          onBack && (
            <Button variant="outline" size="sm" onClick={onBack}>
              {backLabel}
            </Button>
          )
        )}
      </div>
    </div>
  );
}
