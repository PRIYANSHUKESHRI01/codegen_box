/**
 * Activity-specific wording for the shared proctoring screens
 * (ProctoringConsentGate, ProctoringLockedScreen). The camera/fullscreen/
 * strike mechanics are identical everywhere; only what a lock *does* and
 * what the attempt is called differs. `contest` is the original wording,
 * verbatim, and is the default — existing contest callers pass nothing and
 * render exactly what they always did.
 */
export type ProctoringActivity = "contest" | "soft_skill" | "core_test" | "study";

interface ConsentCopy {
  title: string;
  subtitle: string;
  /** What the lobby calls the attempt: the pill over its heading ("Proctored contest") and its name in the header ("Contest"). */
  badge: string;
  label: string;
  /** The line under the lobby's heading. */
  intro: string;
  strikes: string;
  /** Only for attempts where the editor's clipboard is restricted (contests); omitted = no line shown. */
  paste?: string;
  footer: string;
}

interface LockedCopy {
  title: string;
  body: string;
  note: string;
  backLabel: string;
}

export const CONSENT_COPY: Record<ProctoringActivity, ConsentCopy> = {
  contest: {
    title: "This is a proctored contest",
    subtitle: "Required for every contest problem — not for practice.",
    badge: "Proctored contest",
    label: "Contest",
    intro: "Required for every contest problem. A quick look at your camera, microphone and screen — then you can start.",
    strikes:
      "Leaving this window or tab, exiting fullscreen, opening developer tools, or stopping your camera or screen share counts as a strike. You get 2 warnings — a 3rd strike submits your current code and ends your attempt. This is reported to your TPO and section coordinator.",
    paste:
      "Pasting is limited to code you copied from the contest editor itself — anything copied from elsewhere is blocked and recorded in your report (it isn't a strike).",
    footer: "By continuing you consent to being recorded and monitored for the duration of this contest attempt as described above.",
  },
  soft_skill: {
    title: "This is a proctored assessment",
    subtitle: "Required for every Soft Skills assessment.",
    badge: "Proctored assessment",
    label: "Soft Skills Assessment",
    intro: "A quick look at your camera and screen — then you can begin your assessment.",
    strikes:
      "Minimizing your screen, leaving this window or tab, exiting fullscreen, opening developer tools, or stopping your camera or screen share counts as a strike. You get 2 warnings — a 3rd strike submits the answers you've saved so far and ends your attempt. The result is marked as ended by proctoring and can't count as a pass.",
    paste:
      "Text selection, copying questions, and right-clicking are strictly prohibited and disabled during this assessment.",
    footer: "By continuing you consent to being recorded and monitored for the duration of this assessment.",
  },
  core_test: {
    title: "This is a proctored test",
    subtitle: "Required for every Core Prep test.",
    badge: "Proctored test",
    label: "Core Prep test",
    intro: "Required for every Core Prep test. A quick look at your camera, microphone and screen — then you can start.",
    strikes:
      "Leaving this window or tab, exiting fullscreen, opening developer tools, or stopping your camera or screen share counts as a strike. You get 2 warnings — a 3rd strike submits the answers you've saved so far and ends your attempt. The result is marked as ended by proctoring and can't count as a pass.",
    footer: "By continuing you consent to being recorded and monitored for the duration of this test attempt.",
  },
  study: {
    title: "This is a proctored practice sitting",
    subtitle: "Core Prep practice and Skill Drills are taken under proctoring.",
    badge: "Proctored practice",
    label: "Practice sitting",
    intro: "Nothing here counts against you. A quick look at your camera, microphone and screen — then you can start.",
    strikes:
      "Leaving this window or tab, exiting fullscreen, opening developer tools, or stopping your camera or screen share counts as a strike. You get 2 warnings — a 3rd strike closes this sitting, and you can start a new one straight away. Nothing you do here changes your readiness score.",
    footer: "By continuing you consent to being recorded and monitored for the duration of this sitting.",
  },
};

export const LOCKED_COPY: Record<ProctoringActivity, LockedCopy> = {
  contest: {
    title: "Blocked · Suspicious Activity Detected",
    body: "suspicious activity (such as exiting fullscreen, minimizing the screen for over 15 seconds, switching tabs/windows, opening developer tools, or losing camera/screen share). Whatever code you had open was submitted before access was locked.",
    note: "Session blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.",
    backLabel: "Back to Drive",
  },
  soft_skill: {
    title: "Blocked · Suspicious Activity Detected",
    body: "suspicious activity (such as leaving the exam window, exiting fullscreen, opening developer tools, or stopping camera/screen share). The answers you saved were submitted and this attempt is locked.",
    note: "Session blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.",
    backLabel: "Back to Drive",
  },
  core_test: {
    title: "Blocked · Suspicious Activity Detected",
    body: "suspicious activity (such as leaving the exam window, exiting fullscreen, opening developer tools, or stopping camera/screen share). The answers you saved were submitted and this attempt is locked.",
    note: "Session blocked due to suspicious activity. If this happened by mistake, please contact AptRun Support.",
    backLabel: "Back to Core tests",
  },
  study: {
    title: "This sitting was closed",
    body: "leaving the exam window, exiting fullscreen, opening developer tools, a stopped camera or screen share, or another proctoring finding.",
    note: "The answers you had already given are kept. You can start a new sitting straight away.",
    backLabel: "Back",
  },
};
