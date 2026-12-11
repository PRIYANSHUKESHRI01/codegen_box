"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Camera, ClipboardX, Maximize, Mic, Smartphone } from "lucide-react";
import { InterviewLobby, type LobbyRule } from "@/components/dashboard/interviews/room/InterviewLobby";
import { useIntegrityUi } from "@/lib/integrity/store";
import type { ProctoringPhase } from "@/lib/proctoring/types";
import { IntegrityDisclosure } from "./IntegrityDisclosure";
import { CONSENT_COPY, type ProctoringActivity } from "./proctoringCopy";
import { ProctoringScreenFrame } from "./ProctoringScreenFrame";

/**
 * Shown BEFORE any contest problem content is ever rendered — a student
 * cannot see the problem, let alone the editor, without granting camera/mic
 * access and starting fullscreen. This is deliberate: proctoring must be
 * active from the very first moment they could start reading/solving, not
 * bolted on after the fact.
 *
 * Two-step flow: "Enable Camera & Mic" grants access and shows a live
 * self-check preview so the student can confirm positioning/lighting
 * BEFORE committing to the timed, fullscreen attempt. Once that attempt
 * starts, the camera is never shown again — only this pre-start screen
 * ever renders a preview.
 *
 * When the server runs the exam-integrity layer, a system-check list sits between the two: screen sharing,
 * the single-screen check and the Guardian, each with what to do about it — and Start stays disabled until
 * every required row is green. What is recorded and for how long is spelled out from the server's own policy.
 *
 * The screen itself is the AI interview's lobby (InterviewLobby) — full-window, on the room's own backdrop, with the microphone meter —
 * so every proctored surface (contests, Core tests and practice, Soft Skills tests, Skill Drills, interviews) is entered the same way. It
 * is drawn over the whole window by ProctoringScreenFrame, so the page around the gate does not matter.
 */
export function ProctoringConsentGate({
  phase,
  consentError,
  devicePreviewReady,
  previewVideoRef,
  onEnableDevices,
  onConsent,
  activity = "contest",
  cameraStream = null,
  candidateName = "",
  onLeave,
  startLabel,
  badge,
  sessionNote,
  requireVerificationPhoto,
  extraGateSlot,
  extraGatePassed = true,
  extraGatePendingText,
  preloadedQuestionsCount,
}: {
  phase: ProctoringPhase;
  consentError: string | null;
  devicePreviewReady: boolean;
  previewVideoRef: React.RefObject<HTMLVideoElement>;
  onEnableDevices: () => void;
  onConsent: (verifiedPhoto?: string | null, verifiedDescriptor?: number[] | null) => void;
  /** Which kind of attempt this gates — only changes the wording (see proctoringCopy.ts). Defaults to the original contest copy. */
  activity?: ProctoringActivity;
  /** The same stream the attempt will use; the lobby reads it to show the microphone level. Without it the meter simply stays quiet. */
  cameraStream?: MediaStream | null;
  /** For the greeting. Left out, the heading drops the name. */
  candidateName?: string;
  /** Leaves without starting. When given, the lobby shows a "Leave" button. */
  onLeave?: () => void;
  /** Optional custom button label for beginning the assessment. */
  startLabel?: string;
  /** Optional badge text override (e.g. "Launchpad Assessment"). */
  badge?: string;
  /** Optional context line beside the header label. */
  sessionNote?: string;
  /** Override whether a baseline verification photo step is required before starting. */
  requireVerificationPhoto?: boolean;
  /** Optional extra gate card (e.g. back-side phone camera QR pairing). */
  extraGateSlot?: ReactNode;
  /** Whether the extra gate check is satisfied (defaults to true when omitted). */
  extraGatePassed?: boolean;
  /** Message shown in the bottom bar when `extraGatePassed` is false. */
  extraGatePendingText?: string;
  /** Number of questions already preloaded while on the proctoring lobby. */
  preloadedQuestionsCount?: number;
}) {
  const copy = CONSENT_COPY[activity];
  const integrity = useIntegrityUi().policy !== null;
  const needsPhoto = requireVerificationPhoto ?? activity === "soft_skill";

  const rules: LobbyRule[] = [
    { icon: Maximize, text: "Your screen will switch to fullscreen for the duration of your attempt. Exiting it is logged as a violation." },
    ...(extraGateSlot
      ? [
          {
            icon: Smartphone,
            text: "Your back-side phone camera stays positioned behind you so your screen is visible. Random compressed photos from both cameras and instant alert snapshots are stored for 30 days.",
          },
        ]
      : []),
    ...(activity === "soft_skill"
      ? [
          {
            icon: Camera,
            text: "Your camera stays active for continuous proctoring — camera/gaze alerts show as warnings without strikes, and microphone speech detection is not used.",
          },
        ]
      : !integrity
        ? [
            {
              icon: Camera,
              text: "Your camera turns on and records for your own attempt only — video stays in your browser and is never uploaded or stored. It won't be shown on screen once your attempt begins.",
            },
            { icon: Mic, text: "Your microphone records alongside the camera, for the same reason." },
          ]
        : []),
    { icon: AlertTriangle, tone: "warn", text: copy.strikes },
    ...(copy.paste ? [{ icon: ClipboardX, text: copy.paste }] : []),
  ];

  return (
    <ProctoringScreenFrame testId="proctoring-lobby">
      <InterviewLobby
        sessionLabel={copy.label}
        sessionNote={sessionNote}
        candidateName={candidateName}
        badge={badge ?? copy.badge}
        intro={copy.intro}
        previewVideoRef={previewVideoRef}
        cameraStream={cameraStream}
        devicePreviewReady={devicePreviewReady}
        onEnableDevices={onEnableDevices}
        onConsent={onConsent}
        starting={phase === "starting"}
        blocked={phase === "blocked"}
        startLabel={startLabel ?? "Start Proctored Session"}
        consentError={consentError}
        rules={rules}
        disclosure={integrity ? <IntegrityDisclosure /> : null}
        footer={integrity ? copy.footer.replace(" Video stays in your browser.", "") : copy.footer}
        onLeave={onLeave}
        requireVerificationPhoto={needsPhoto}
        extraGateSlot={extraGateSlot}
        extraGatePassed={extraGatePassed}
        extraGatePendingText={extraGatePendingText}
        preloadedQuestionsCount={preloadedQuestionsCount}
      />
    </ProctoringScreenFrame>
  );
}
