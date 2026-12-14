import { cleanup, fireEvent, render, renderHook, screen, waitFor, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => true,
}));

const { apiGetMock, apiGetFileMock, apiPostMock, apiPostFormDataMock } = vi.hoisted(() => ({
  apiGetMock: vi.fn(),
  apiGetFileMock: vi.fn(),
  apiPostMock: vi.fn(),
  apiPostFormDataMock: vi.fn(),
}));

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,QR") },
}));

vi.mock("@/lib/auth", () => ({
  getToken: () => "jwt-test",
}));

vi.mock("@/lib/api", () => ({
  API_URL: "http://localhost:8000/api",
  ApiError: class extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: apiGetMock,
    getFile: apiGetFileMock,
    post: apiPostMock,
    postFormData: apiPostFormDataMock,
  },
}));

import { buildStratifiedRandomSchedule } from "@/lib/vaultProctoring/captureHelpers";
import * as captureHelpers from "@/lib/vaultProctoring/captureHelpers";
import { useVaultDualCamera } from "@/lib/vaultProctoring/useVaultDualCamera";
import { VaultBackCameraCard } from "@/components/proctoring/VaultBackCameraCard";
import { InterviewLobby } from "@/components/dashboard/interviews/room/InterviewLobby";
import { VaultProctoringPanel } from "@/components/admin/superadmin/VaultProctoringPanel";
import { VaultStackQuotaCard } from "@/components/dashboard/vaultAi/VaultStackQuotaCard";
import { VaultProctoringAuditNotice } from "@/components/dashboard/vaultAi/VaultProctoringAuditNotice";
import { VaultAiLockedPanel } from "@/components/dashboard/vaultAi/VaultAiLockedPanel";
import { VaultAiActionModal } from "@/components/admin/superadmin/VaultAiActionModal";
import type { UseVaultDualCameraResult } from "@/lib/vaultProctoring/useVaultDualCamera";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const makeDualCam = (over: Partial<UseVaultDualCameraResult> = {}): UseVaultDualCameraResult => ({
  loading: false,
  error: null,
  pairToken: "tok_abc123",
  pairCode: "482910",
  qrUrl: "https://aptrun.com/proctor-cam?t=tok_abc123",
  qrImageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
  phoneStatus: "pending",
  isPhoneLive: false,
  cameraLabel: null,
  remoteStream: null,
  previewDataUrl: null,
  scheduledFrontCount: 0,
  scheduledBackCount: 0,
  suspiciousCount: 0,
  regeneratePair: vi.fn(async () => undefined),
  triggerSuspiciousCapture: vi.fn(),
  captureFinalScheduledIfNeeded: vi.fn(async () => undefined),
  ...over,
});

describe("Vault AI Dual-Camera Proctoring", () => {
  it("schedules 5 stratified random photo offsets distributed across a 15-minute interview", () => {
    const slots = buildStratifiedRandomSchedule(900, 5);
    expect(slots).toHaveLength(5);
    expect(slots.map((s) => s.slotIndex)).toEqual([1, 2, 3, 4, 5]);
    for (let i = 0; i < slots.length; i++) {
      expect(slots[i].offsetMs).toBeGreaterThanOrEqual(12_000);
      expect(slots[i].offsetMs).toBeLessThanOrEqual(828_000);
      if (i > 0) {
        expect(slots[i].offsetMs).toBeGreaterThan(slots[i - 1].offsetMs);
      }
    }
  });

  it("renders QR code and 6-digit pairing code when waiting for back-side phone camera, then shows Live preview once connected", () => {
    const { rerender } = render(<VaultBackCameraCard dualCam={makeDualCam()} />);
    expect(screen.getByAltText("QR code to pair back-side phone camera")).toBeTruthy();
    expect(screen.getByText(/Code: 482910/)).toBeTruthy();
    expect(screen.getByText("Waiting")).toBeTruthy();

    rerender(
      <VaultBackCameraCard
        dualCam={makeDualCam({
          phoneStatus: "connected",
          isPhoneLive: true,
          cameraLabel: "Back Dual Camera",
          previewDataUrl: "data:image/jpeg;base64,/9j/4AAQ",
        })}
      />
    );
    expect(screen.getByText("Live")).toBeTruthy();
    expect(screen.getByAltText("Back-side phone camera alignment preview")).toBeTruthy();
    expect(screen.getByText(/Confirm your screen is completely visible/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /See 3 camera placement examples/i }));
    expect(screen.getByText("Place Behind & To Your Side")).toBeTruthy();
    expect(screen.getByText("Prop Upright on Stand or Books")).toBeTruthy();
    expect(screen.getByText("Full Screen & Hands Visible")).toBeTruthy();
  });

  it("blocks Start on Vault AI Lobby until the back-side phone camera is connected", () => {
    render(
      <InterviewLobby
        sessionLabel="Vault AI Interview"
        candidateName="Riya Sharma"
        previewVideoRef={{ current: null }}
        cameraStream={null}
        devicePreviewReady
        onEnableDevices={vi.fn()}
        onConsent={vi.fn()}
        starting={false}
        blocked={false}
        startLabel="Start Proctored Interview"
        consentError={null}
        rules={[]}
        disclosure={null}
        footer="Consent footer"
        requireVerificationPhoto={false}
        extraGateSlot={<VaultBackCameraCard dualCam={makeDualCam()} />}
        extraGatePassed={false}
        extraGatePendingText="Connect your back phone camera first."
      />
    );

    const btn = screen.getByRole("button", { name: "Connect back phone camera to start" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("renders Superadmin VaultProctoringPanel KPIs, session rows, and opens photo inspection drawer", async () => {
    apiGetMock.mockImplementation((path: string) => {
      if (path.startsWith("/superadmin/vault-proctoring/sessions?")) {
        return Promise.resolve({
          summary: {
            active_sessions: 12,
            connected_phones: 11,
            total_photos: 140,
            suspicious_photos: 6,
            total_storage_kb: 2450.5,
            retention_days: 30,
          },
          data: [
            {
              interview_session_id: 91,
              status: "completed",
              started_at: "2026-12-05T10:00:00Z",
              completed_at: "2026-12-05T10:15:00Z",
              score_percent: 82,
              student: { id: 7, name: "Riya Sharma", email: "riya@apex.edu", roll_number: "CS201", college: "Apex" },
              interview: { id: 33, title: "Backend (Laravel) — Set 1", stack_key: "laravel", series_number: 1, set_number: 1 },
              proctoring: { locked: false, violation_count: 1, integrity_uuid: "uuid-1", risk_level: "medium", risk_score: 25 },
              back_phone: { status: "completed", is_live: false, camera_label: "Pixel Rear", connected_at: null, last_heartbeat_at: null },
              photos: { total: 11, front_scheduled: 5, front_suspicious: 1, back_scheduled: 5, back_suspicious: 0, total_bytes: 198000 },
            },
          ],
          meta: { total: 1, page: 1, per_page: 20, last_page: 1 },
        });
      }
      if (path === "/superadmin/vault-proctoring/sessions/91") {
        return Promise.resolve({
          session: {
            interview_session_id: 91,
            status: "completed",
            started_at: "2026-12-05T10:00:00Z",
            completed_at: "2026-12-05T10:15:00Z",
            score_percent: 82,
            locked: false,
            violation_count: 1,
            student: { id: 7, name: "Riya Sharma", email: "riya@apex.edu", roll_number: "CS201", college: "Apex" },
            interview: { id: 33, title: "Backend (Laravel) — Set 1", stack_key: "laravel", series_number: 1, set_number: 1 },
            back_phone: { status: "completed", camera_label: "Pixel Rear", device_meta: null, connected_at: null, last_heartbeat_at: null },
          },
          photos: [
            {
              id: 501,
              interview_session_id: 91,
              camera_source: "back_phone",
              capture_trigger: "suspicious",
              suspicious_reason: "phone_detected",
              slot_index: null,
              width: 640,
              height: 480,
              size_bytes: 18432,
              meta: null,
              captured_at: "2026-12-05T10:05:00Z",
              expires_at: "2027-01-04T10:05:00Z",
              days_remaining: 30,
            },
          ],
          violations: [],
        });
      }
      return Promise.resolve({});
    });
    apiGetFileMock.mockResolvedValue(new Blob(["jpeg"], { type: "image/jpeg" }));

    render(<VaultProctoringPanel />);

    await waitFor(() => expect(screen.getByText("Riya Sharma")).toBeTruthy());
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("30-Day Auto-Delete Active")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /View Photos \(11\)/i }));
    await waitFor(() => expect(screen.getByText(/Alert: phone detected/i)).toBeTruthy());
  });

  it("renders VaultBackCameraCard cleanly without local dev QR simulator controls", () => {
    render(<VaultBackCameraCard dualCam={makeDualCam()} />);
    expect(screen.getByText(/482910/)).toBeTruthy();
    expect(screen.queryByText(/Test in New Tab/i)).toBeNull();
    expect(screen.queryByText(/Phone LAN\/Tunnel URL/i)).toBeNull();
  });

  it("displays 2-tech-stack limit message and attempted stack scores in VaultStackQuotaCard", () => {
    const onSelectStack = vi.fn();
    render(
      <VaultStackQuotaCard
        quota={{
          max_base_stacks: 2,
          extra_stacks: 0,
          max_stacks: 2,
          used_count: 2,
          remaining_count: 0,
          limit_reached: true,
          attempted_stack_keys: ["laravel", "react"],
          attempted_stacks: [
            {
              stack_key: "laravel",
              stack_name: "Laravel",
              role_key: "backend",
              status: "qualified",
              average: 81.5,
              scores: { "1": 80, "2": 82, "3": 82.5 },
              current_attempt: 1,
              max_attempts: 3,
              qualified_at: "2026-12-01T10:00:00Z",
              updated_at: "2026-12-01T10:00:00Z",
            },
            {
              stack_key: "react",
              stack_name: "React",
              role_key: "frontend",
              status: "in_progress",
              average: 54,
              scores: { "1": 54 },
              current_attempt: 2,
              max_attempts: 3,
              qualified_at: null,
              updated_at: "2026-12-02T10:00:00Z",
            },
          ],
        }}
        blockedForStackName="Python"
        onSelectStack={onSelectStack}
      />
    );

    expect(screen.getByText("You have already attempted 2 tech stacks")).toBeTruthy();
    expect(screen.getByText("81.5%")).toBeTruthy();
    expect(screen.getByText("54%")).toBeTruthy();
    expect(screen.getByText("Laravel")).toBeTruthy();
    expect(screen.getByText("React")).toBeTruthy();
  });

  it("lets Superadmin re-give 1 or 2 Vault AI tech-stack interview slots in VaultAiActionModal", async () => {
    apiPostMock.mockResolvedValue({ student: { id: 7 } });
    const onDone = vi.fn();
    render(
      <VaultAiActionModal
        studentId={7}
        studentName="Riya Sharma"
        action={{ kind: "grant_stacks", defaultSlots: 2 }}
        onClose={vi.fn()}
        onDone={onDone}
      />
    );

    expect(screen.getByText("+1 Tech Stack Access")).toBeTruthy();
    expect(screen.getByText("+2 Tech Stack Access")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: "Approved 2 additional stack retries" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Grant +2 Stacks" }));

    await waitFor(() =>
      expect(apiPostMock).toHaveBeenCalledWith("/superadmin/vault-ai/students/7/grant-stacks", {
        slots: 2,
        reason: "Approved 2 additional stack retries",
      })
    );
    expect(onDone).toHaveBeenCalled();
  });

  it("shows provisional proctoring audit warning alongside score", () => {
    render(<VaultProctoringAuditNotice score={76} />);
    expect(screen.getByText(/You scored 76% — good work!/i)).toBeTruthy();
    expect(screen.getByText(/you will be disqualified/i)).toBeTruthy();
  });

  it("auto-requests camera & mic on InterviewLobby mount while keeping photo & start manual", () => {
    const onEnableDevices = vi.fn();
    render(
      <InterviewLobby
        sessionLabel="Vault AI Interview"
        candidateName="Riya"
        previewVideoRef={{ current: null }}
        cameraStream={null}
        devicePreviewReady={false}
        onEnableDevices={onEnableDevices}
        onConsent={vi.fn()}
        starting={false}
        blocked={false}
        startLabel="Start Proctored Interview"
        consentError={null}
        rules={[]}
        disclosure={null}
        footer="Footer"
      />
    );

    expect(onEnableDevices).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Take Photo \(Manual\)/i)).toBeTruthy();
    expect(screen.getByText(/Start Interview \(Manual\)/i)).toBeTruthy();
  });

  it("blocks starting the interview in InterviewLobby when extraGatePassed (back phone cam) is false", () => {
    const onConsent = vi.fn();
    render(
      <InterviewLobby
        sessionLabel="Mock AI Interview"
        candidateName="Riya"
        previewVideoRef={{ current: null }}
        cameraStream={null}
        devicePreviewReady={true}
        onEnableDevices={vi.fn()}
        onConsent={onConsent}
        starting={false}
        blocked={false}
        startLabel="Start Proctored Interview"
        consentError={null}
        rules={[]}
        disclosure={null}
        footer="Footer"
        requireVerificationPhoto={false}
        extraGateSlot={<div data-testid="qr-card">Scan QR</div>}
        extraGatePassed={false}
        extraGatePendingText="Connect back phone cam first."
      />
    );

    const startBtn = screen.getByRole("button", { name: "Connect back phone camera to start" }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);
    fireEvent.click(startBtn);
    expect(onConsent).not.toHaveBeenCalled();
  });

  it("disqualifies student and renders disqualified lock screen", async () => {
    apiPostMock.mockResolvedValue({ student: { id: 7, vault_ai_disqualified_at: "2026-12-05T10:00:00Z" } });
    const onDone = vi.fn();
    render(
      <VaultAiActionModal
        studentId={7}
        studentName="Riya Sharma"
        action={{ kind: "disqualify" }}
        onClose={vi.fn()}
        onDone={onDone}
      />
    );

    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: "Phone detected behind laptop screen in back camera captures" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Disqualify & Send Email" }));

    await waitFor(() =>
      expect(apiPostMock).toHaveBeenCalledWith("/superadmin/vault-ai/students/7/disqualify", {
        reason: "Phone detected behind laptop screen in back camera captures",
      })
    );
    expect(onDone).toHaveBeenCalled();

    cleanup();
    render(
      <VaultAiLockedPanel
        access={{
          state: "locked",
          audience: "direct",
          study_year: null,
          year_label: null,
          reasons: ["disqualified"],
          required_days: null,
          first_login_at: null,
          unlocks_at: null,
          days_remaining: null,
          waiting_period_met: null,
          readiness: null,
          disqualified: true,
          disqualified_reason: "Phone detected behind laptop screen in back camera captures",
        }}
      />
    );
    expect(screen.getByText("Disqualified from the Vault AI Interview")).toBeTruthy();
    expect(screen.getByText(/Phone detected behind laptop screen/i)).toBeTruthy();
  });

  it("sends exact custom disqualification message for email highlight when provided", async () => {
    apiPostMock.mockResolvedValue({ student: { id: 7, vault_ai_disqualified_at: "2026-12-05T10:00:00Z" } });
    render(
      <VaultAiActionModal
        studentId={7}
        studentName="Riya Sharma"
        action={{ kind: "disqualify" }}
        onClose={vi.fn()}
        onDone={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Violation \/ Audit Reason/i), {
      target: { value: "Secondary screen spotted in back phone capture" },
    });
    fireEvent.change(screen.getByLabelText(/Exact Disqualification Message/i), {
      target: { value: "At 14:22 IST, a second smartphone reading answers was visible behind your monitor." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Disqualify & Send Email" }));

    await waitFor(() =>
      expect(apiPostMock).toHaveBeenCalledWith("/superadmin/vault-ai/students/7/disqualify", {
        reason: "Secondary screen spotted in back phone capture",
        custom_message: "At 14:22 IST, a second smartphone reading answers was visible behind your monitor.",
      })
    );
  });

  it("captures front and back photos every 30s and on suspicious activity via useVaultDualCamera", async () => {
    vi.useFakeTimers();
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    try {
      const jpegSpy = vi
        .spyOn(captureHelpers, "captureCompressedJpeg")
        .mockResolvedValue({ blob: new Blob(["jpg"], { type: "image/jpeg" }), width: 480, height: 360 });

      apiPostMock.mockImplementation((path: string) => {
        if (path === "/vault-proctoring/pair-session") {
          return Promise.resolve({
            pair_token: "tok_30s",
            pair_code: "123456",
            status: "connected",
            is_live: true,
            qr_path: "/proctor-cam?t=tok_30s",
            qr_url: "https://aptrun.com/proctor-cam?t=tok_30s",
            stun_servers: ["stun:stun.l.google.com:19302"],
            expires_at: "2026-12-14T12:00:00Z",
            scheduled_interval_seconds: 30,
            scheduled_photos_target: 30,
            retention_days: 30,
          });
        }
        return Promise.resolve({ ok: true });
      });

      apiGetMock.mockResolvedValue({
        pair_token: "tok_30s",
        status: "connected",
        is_live: true,
        camera_label: "Rear",
        scheduled_count: 0,
        suspicious_count: 0,
        preview_data_url: null,
        webrtc_phone: null,
        pending_desktop_capture: null,
      });
      apiPostFormDataMock.mockResolvedValue({ stored: true });

      const fakeStream = {} as MediaStream;
      const { result, unmount } = renderHook(() =>
        useVaultDualCamera({
          enabled: true,
          interviewSlug: "mock-laravel-r1",
          interviewLive: true,
          interviewEnded: false,
          frontCameraStream: fakeStream,
          estimatedDurationSeconds: 900,
        })
      );

      // Flush initial pair-session creation
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(result.current.pairToken).toBe("tok_30s");

      // Advance 30s -> first scheduled capture
      await act(async () => {
        vi.advanceTimersByTime(30_000);
        await Promise.resolve();
        await Promise.resolve();
      });

      // Advance another 30s -> second scheduled capture
      await act(async () => {
        vi.advanceTimersByTime(30_000);
        await Promise.resolve();
        await Promise.resolve();
      });

      const scheduledCalls = apiPostFormDataMock.mock.calls.filter(
        ([path, form]) => path === "/vault-proctoring/photos" && (form as FormData).get("capture_trigger") === "scheduled"
      );
      expect(scheduledCalls.length).toBeGreaterThanOrEqual(2);
      expect((scheduledCalls[0][1] as FormData).get("slot_index")).toBe("1");
      expect((scheduledCalls[1][1] as FormData).get("slot_index")).toBe("2");

      // Trigger suspicious activity capture
      await act(async () => {
        result.current.triggerSuspiciousCapture("tab_switch");
        await Promise.resolve();
        await Promise.resolve();
      });

      const suspiciousCalls = apiPostFormDataMock.mock.calls.filter(
        ([path, form]) => path === "/vault-proctoring/photos" && (form as FormData).get("capture_trigger") === "suspicious"
      );
      expect(suspiciousCalls.length).toBe(1);
      expect((suspiciousCalls[0][1] as FormData).get("suspicious_reason")).toBe("tab_switch");
      expect((suspiciousCalls[0][1] as FormData).get("pair_token")).toBe("tok_30s");

      unmount();
      jpegSpy.mockRestore();
    } finally {
      playSpy.mockRestore();
      vi.useRealTimers();
    }
  });
});
