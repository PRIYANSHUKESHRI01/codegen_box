import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VerifyPortal } from "@/components/verify/VerifyPortal";
import { LandingVerifySection } from "@/components/landing/LandingVerifySection";
import { GlobalSearchModal } from "@/components/navigation/GlobalSearchModal";
import { CertificatesPanel } from "@/components/admin/superadmin/CertificatesPanel";
import { VaultProctoringPanel } from "@/components/admin/superadmin/VaultProctoringPanel";

const push = vi.fn();
const replace = vi.fn();
let currentSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => currentSearchParams,
}));

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
const del = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (path: string) => get(path),
      post: (path: string, body?: unknown) => post(path, body),
      put: (path: string, body?: unknown) => put(path, body),
      delete: (path: string) => del(path),
    },
  };
});

describe("VerifyPortal, GlobalSearchModal & CertificatesPanel", () => {
  beforeEach(() => {
    if (typeof window !== "undefined" && !("IntersectionObserver" in window)) {
      class MockIntersectionObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
      vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    }
    currentSearchParams = new URLSearchParams();
    push.mockReset();
    replace.mockReset();
    get.mockReset();
    post.mockReset();
    put.mockReset();
    del.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("verifies a certificate code submitted on VerifyPortal", async () => {
    get.mockResolvedValueOnce({
      found: true,
      kind: "certificate",
      verified: true,
      certificate: {
        certificate_code: "APTCERT26DEMO01",
        recipient_name: "Alex Chen",
        recipient_aptrun_id: "APTUSR260004",
        college_name: "Apex Institute of Technology",
        category: "launchpad",
        category_label: "Launchpad Placement Readiness",
        title: "Placement Readiness & Core Track",
        program_name: "AptRun Launchpad 2026",
        description: null,
        grade_or_score: "92% Score",
        issued_at: "2026-12-10",
        expires_at: null,
        status: "verified",
        revoked_at: null,
        revoked_reason: null,
      },
    });

    render(<VerifyPortal />);

    const input = screen.getByLabelText("Certificate ID or AptRun User ID");
    fireEvent.change(input, { target: { value: "APTCERT26DEMO01" } });
    fireEvent.click(screen.getByRole("button", { name: /^Verify$/i }));

    await waitFor(() => {
      expect(get).toHaveBeenCalledWith("/public/verify?q=APTCERT26DEMO01");
    });

    expect(await screen.findByText("Alex Chen")).toBeTruthy();
    expect(screen.getAllByText("APTCERT26DEMO01").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("APTUSR260004")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Download PDF/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Add to LinkedIn/i })).toBeTruthy();
    expect(screen.getByText(/OFFICIAL SEAL/i)).toBeTruthy();
  });

  it("renders holder and credentials when looking up an APTUSR ID", async () => {
    currentSearchParams = new URLSearchParams("id=APTUSR260004");
    get.mockResolvedValueOnce({
      found: true,
      kind: "user",
      holder: {
        name: "Alex Chen",
        aptrun_id: "APTUSR260004",
        college_name: "Apex Institute",
        member_since_year: "2026",
      },
      certificates: [],
    });

    render(<VerifyPortal />);

    expect(await screen.findByText("Alex Chen")).toBeTruthy();
    expect(screen.getByText("0 Credentials on Record")).toBeTruthy();
  });

  it("shows direct verify action inside GlobalSearchModal for APTCERT queries", async () => {
    get.mockResolvedValue({
      query: "APTCERT26K7M4P9",
      verification: {
        found: true,
        kind: "certificate",
        verified: true,
        certificate: {
          certificate_code: "APTCERT26K7M4P9",
          recipient_name: "Meera Shah",
          recipient_aptrun_id: "APTUSR260012",
          college_name: "Apex Institute",
          category: "hackathon",
          category_label: "Hackathon & Sprint",
          title: "Hackathon Winner",
          program_name: null,
          description: null,
          grade_or_score: null,
          issued_at: "2026-12-10",
          expires_at: null,
          status: "verified",
          revoked_at: null,
          revoked_reason: null,
        },
      },
      articles: [],
      problems: [],
    });

    const onClose = vi.fn();
    render(<GlobalSearchModal open onClose={onClose} />);

    const input = screen.getByLabelText("Search AptRun or enter Certificate / User ID");
    fireEvent.change(input, { target: { value: "APTCERT26K7M4P9" } });

    await waitFor(() => {
      expect(get).toHaveBeenCalledWith("/public/search?q=APTCERT26K7M4P9");
    });

    expect(await screen.findByText(/Meera Shah/i)).toBeTruthy();
  });

  it("lists and revokes certificates in Superadmin CertificatesPanel", async () => {
    get.mockResolvedValue({
      certificates: {
        data: [
          {
            id: 11,
            certificate_code: "APTCERT26M9K2P1",
            user_id: 5,
            recipient_name: "Bala Iyer",
            recipient_email: "bala@apex.test",
            recipient_aptrun_id: "APTUSR260005",
            college_name: "Apex Institute",
            category: "course",
            category_label: "Course / Skill Track",
            title: "System Design Mastery",
            program_name: null,
            description: null,
            grade_or_score: "95%",
            issued_at: "2026-12-10",
            expires_at: null,
            status: "active",
            effective_status: "verified",
            revoked_at: null,
            revoked_reason: null,
            issuer_name: "Superadmin",
          },
        ],
        current_page: 1,
        last_page: 1,
        total: 1,
      },
      categories: [{ code: "course", label: "Course / Skill Track" }],
      summary: { total: 1, active: 1, revoked: 0 },
    });

    const toast = vi.fn();
    render(<CertificatesPanel triggerToast={toast} />);

    expect(await screen.findByText("APTCERT26M9K2P1")).toBeTruthy();
    expect(screen.getByText("Bala Iyer")).toBeTruthy();
    expect(screen.getByText("APTUSR260005")).toBeTruthy();
  });

  it("verifies certificates inline on the public LandingVerifySection without login", async () => {
    get.mockResolvedValueOnce({
      found: true,
      kind: "certificate",
      verified: true,
      certificate: {
        certificate_code: "APTCERT26LAND01",
        recipient_name: "Priya Nair",
        recipient_aptrun_id: "APTUSR260099",
        college_name: "Apex Institute",
        category: "vault",
        category_label: "Mellow Vault Verified",
        title: "Mellow Vault Verified Talent",
        program_name: "AptRun Vault 2026",
        description: null,
        grade_or_score: "91% Readiness",
        issued_at: "2026-12-11",
        expires_at: null,
        status: "verified",
        revoked_at: null,
        revoked_reason: null,
      },
    });

    render(<LandingVerifySection />);

    const input = screen.getByLabelText("Verify Certificate or User ID");
    fireEvent.change(input, { target: { value: "APTCERT26LAND01" } });
    fireEvent.click(screen.getByRole("button", { name: /^Verify$/i }));

    await waitFor(() => {
      expect(get).toHaveBeenCalledWith("/public/verify?q=APTCERT26LAND01");
    });

    expect(await screen.findByText("Priya Nair")).toBeTruthy();
    expect(screen.getByText("Verified Authentic")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Full Certificate/i })).toBeTruthy();
  });

  it("opens CertificateInspectModal and deletes a certificate in CertificatesPanel", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    del.mockResolvedValueOnce({ ok: true, deleted_id: 21 });
    get.mockResolvedValue({
      certificates: {
        data: [
          {
            id: 21,
            certificate_code: "APTCERT26DEL99",
            milestone_key: "readiness_60:user:9",
            user_id: 9,
            college_id: 1,
            recipient_name: "Sneha Rao",
            recipient_email: "sneha@apex.test",
            recipient_aptrun_id: "APTUSR260009",
            college_name: "Apex Institute",
            category: "launchpad",
            category_label: "Launchpad Program",
            title: "AptRun Placement Readiness",
            program_name: "AptRun Launchpad",
            description: null,
            grade_or_score: "76%",
            issued_at: "2026-12-10",
            expires_at: null,
            status: "verified",
            revoked_at: null,
            revoked_reason: null,
            issuer: "AptRun · Mellow Vault",
            issued_by_name: null,
            notified_at: "2026-12-10T10:00:00Z",
            emailed_at: "2026-12-10T10:00:01Z",
            created_at: "2026-12-10T10:00:00Z",
          },
        ],
        current_page: 1,
        last_page: 1,
        total: 1,
      },
      categories: [{ code: "launchpad", label: "Launchpad Program" }],
      summary: { total: 1, active: 1, revoked: 0 },
    });

    const toast = vi.fn();
    render(<CertificatesPanel triggerToast={toast} />);

    fireEvent.click(await screen.findByText("APTCERT26DEL99"));
    expect(await screen.findByRole("dialog", { name: /Manage Certificate APTCERT26DEL99/i })).toBeTruthy();
    expect(screen.getByText(/readiness_60:user:9/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    await waitFor(() => {
      expect(del).toHaveBeenCalledWith("/superadmin/certificates/21");
    });
  });

  it("supports Send Certificate and Grant Re-Access & +1 Extra Chance in VaultProctoringPanel", async () => {
    get.mockImplementation((path: string) => {
      if (path.startsWith("/superadmin/vault-proctoring/sessions?")) {
        return Promise.resolve({
          summary: { active_sessions: 0, connected_phones: 0, total_photos: 2, suspicious_photos: 0, total_storage_kb: 120, retention_days: 30 },
          data: [
            {
              interview_session_id: 501,
              status: "completed",
              started_at: "2026-12-10T10:00:00Z",
              completed_at: "2026-12-10T10:25:00Z",
              score_percent: 84,
              student: {
                id: 88,
                name: "Kiran Patel",
                email: "kiran@apex.test",
                roll_number: "CS88",
                college: "Apex Institute",
                vault_ai_disqualified_at: null,
                vault_ai_disqualified_reason: null,
                vault_certificate: null,
              },
              interview: { id: 12, title: "Full Stack Series 1", stack_key: "fullstack", series_number: 1, set_number: 1 },
              proctoring: { locked: false, violation_count: 0, integrity_uuid: null, risk_level: "low", risk_score: 0 },
              back_phone: null,
              photos: { total: 2, front_scheduled: 2, front_suspicious: 0, back_scheduled: 0, back_suspicious: 0, total_bytes: 120000 },
            },
          ],
          meta: { total: 1, page: 1, per_page: 20, last_page: 1 },
        });
      }
      if (path === "/superadmin/vault-proctoring/sessions/501") {
        return Promise.resolve({
          session: {
            interview_session_id: 501,
            status: "completed",
            started_at: "2026-12-10T10:00:00Z",
            completed_at: "2026-12-10T10:25:00Z",
            score_percent: 84,
            locked: false,
            violation_count: 0,
            student: {
              id: 88,
              name: "Kiran Patel",
              email: "kiran@apex.test",
              roll_number: "CS88",
              college: "Apex Institute",
              vault_ai_disqualified_at: null,
              vault_ai_disqualified_reason: null,
              vault_certificate: null,
            },
            interview: { id: 12, title: "Full Stack Series 1", stack_key: "fullstack", series_number: 1, set_number: 1 },
            back_phone: null,
          },
          photos: [],
          violations: [],
        });
      }
      return Promise.resolve({});
    });

    post.mockResolvedValue({
      ok: true,
      message: "Certificate APTCERT26VLT01 issued and emailed to Kiran Patel.",
      certificate: { certificate_code: "APTCERT26VLT01", status: "verified", issued_at: "2026-12-11" },
    });

    const toast = vi.fn();
    render(<VaultProctoringPanel triggerToast={toast} />);

    fireEvent.click(await screen.findByRole("button", { name: /Review Photos \(2\)/i }));
    const sendButtons = await screen.findAllByRole("button", { name: /Send Certificate/i });
    fireEvent.click(sendButtons[0]);

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/superadmin/vault-ai/students/88/send-certificate",
        expect.objectContaining({ interview_session_id: 501, stack_key: "fullstack" })
      );
    });
  });

  it("grants re-access & +1 extra chance with email to disqualified student in VaultProctoringPanel", async () => {
    get.mockImplementation((path: string) => {
      if (path.startsWith("/superadmin/vault-proctoring/sessions?")) {
        return Promise.resolve({
          summary: { active_sessions: 0, connected_phones: 0, total_photos: 1, suspicious_photos: 1, total_storage_kb: 40, retention_days: 30 },
          data: [
            {
              interview_session_id: 601,
              status: "completed",
              started_at: "2026-12-10T10:00:00Z",
              completed_at: "2026-12-10T10:25:00Z",
              score_percent: 0,
              student: {
                id: 91,
                name: "Riya Sharma",
                email: "riya@apex.test",
                roll_number: "CS91",
                college: "Apex Institute",
                vault_ai_disqualified_at: "2026-12-10T12:00:00Z",
                vault_ai_disqualified_reason: "Phone glare caught in frame",
                vault_certificate: null,
              },
              interview: { id: 15, title: "Backend Series 1", stack_key: "backend", series_number: 1, set_number: 1 },
              proctoring: { locked: true, violation_count: 1, integrity_uuid: null, risk_level: "high", risk_score: 80 },
              back_phone: null,
              photos: { total: 1, front_scheduled: 0, front_suspicious: 1, back_scheduled: 0, back_suspicious: 0, total_bytes: 40000 },
            },
          ],
          meta: { total: 1, page: 1, per_page: 20, last_page: 1 },
        });
      }
      if (path === "/superadmin/vault-proctoring/sessions/601") {
        return Promise.resolve({
          session: {
            interview_session_id: 601,
            status: "completed",
            started_at: "2026-12-10T10:00:00Z",
            completed_at: "2026-12-10T10:25:00Z",
            score_percent: 0,
            locked: true,
            violation_count: 1,
            student: {
              id: 91,
              name: "Riya Sharma",
              email: "riya@apex.test",
              roll_number: "CS91",
              college: "Apex Institute",
              vault_ai_disqualified_at: "2026-12-10T12:00:00Z",
              vault_ai_disqualified_reason: "Phone glare caught in frame",
              vault_certificate: null,
            },
            interview: { id: 15, title: "Backend Series 1", stack_key: "backend", series_number: 1, set_number: 1 },
            back_phone: null,
          },
          photos: [],
          violations: [],
        });
      }
      return Promise.resolve({});
    });

    post.mockResolvedValue({
      extra_chance_meta: { ok: true, email_sent: true, total_extra_stacks: 1 },
    });

    const toast = vi.fn();
    render(<VaultProctoringPanel triggerToast={toast} />);

    fireEvent.click(await screen.findByRole("button", { name: /Review Photos \(1\)/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Grant Re-Access & \+1 Extra Chance/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Confirm Re-Access \(\+1 Chance\) & Email/i }));

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/superadmin/vault-ai/students/91/grant-extra-chance",
        expect.objectContaining({ stack_key: "backend" })
      );
    });
  });
});
