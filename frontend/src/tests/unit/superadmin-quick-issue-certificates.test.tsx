import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickIssueCertificateStudio } from "@/components/admin/superadmin/QuickIssueCertificateStudio";

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://localhost:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;
    constructor(message: string, status = 422, errors?: Record<string, string[]>) {
      super(message);
      this.status = status;
      this.errors = errors;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

describe("QuickIssueCertificateStudio", () => {
  const templatesResponse = {
    templates: [
      {
        id: 1,
        slug: "vault-ai-interview",
        name: "Vault AI Interview Cleared",
        category: "vault",
        category_label: "Mellow Vault Readiness",
        icon: "ShieldCheck",
        badge_color: "indigo",
        requires_tech_stack: true,
        tech_stack_label: "Select Tech Stack",
        tech_stack_source: "vault_catalog",
        tech_stacks: [
          { key: "reactjs", label: "ReactJS", group: "Popular" },
          { key: "laravel", label: "Laravel (PHP)", group: "Backend" },
        ],
        title_template: "Mellow Vault AI Interview Cleared — {stack}",
        program_template: "Mellow Vault · 3-Series Technical Qualification",
        description_template: "Awarded for clearing the Mellow Vault proctored 3-series AI technical interview evaluation for {stack}.",
        default_grade_or_score: "Verified Qualified",
        sort_order: 10,
      },
      {
        id: 2,
        slug: "placement-readiness",
        name: "Placement Readiness Benchmark",
        category: "launchpad",
        category_label: "Launchpad Program",
        icon: "Rocket",
        badge_color: "emerald",
        requires_tech_stack: false,
        tech_stack_label: null,
        tech_stack_source: null,
        tech_stacks: [],
        title_template: "AptRun Placement Readiness Certification",
        program_template: "AptRun Launchpad · Readiness Index",
        description_template: "Awarded for crossing the AptRun placement readiness benchmark.",
        default_grade_or_score: "Readiness Verified",
        sort_order: 30,
      },
    ],
    categories: [
      { code: "vault", label: "Mellow Vault Readiness" },
      { code: "launchpad", label: "Launchpad Program" },
    ],
  };

  const issuedCert = {
    id: 99,
    certificate_code: "APTCERT26REACT1",
    status: "verified",
    category: "vault",
    category_label: "Mellow Vault Readiness",
    title: "Mellow Vault AI Interview Cleared — ReactJS",
    description: "Awarded for clearing the Mellow Vault proctored 3-series AI technical interview evaluation for ReactJS.",
    program_name: "Mellow Vault · 3-Series Technical Qualification",
    tech_stack: "ReactJS",
    grade_or_score: "Verified Qualified",
    recipient_name: "Asha Rao",
    recipient_aptrun_id: "APTUSR260001",
    college_name: "Apex Institute",
    issued_at: "2026-12-16",
    expires_at: null,
    revoked_at: null,
    revoked_reason: null,
    issuer: "AptRun · Mellow Vault",
    template_id: 1,
    user_id: 7,
    college_id: 1,
    recipient_email: "asha@apex.edu",
    issued_by_name: "Superadmin",
    notified_at: "2026-12-16T06:00:00Z",
    emailed_at: null,
    created_at: "2026-12-16T06:00:00Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    mockGet.mockImplementation((url: string) => {
      if (url === "/superadmin/certificates/templates") {
        return Promise.resolve(templatesResponse);
      }
      if (url.startsWith("/superadmin/certificates?user_id=")) {
        return Promise.resolve({
          certificates: { data: [], current_page: 1, last_page: 1, total: 0 },
          categories: templatesResponse.categories,
          summary: { total: 0, active: 0, revoked: 0 },
        });
      }
      return Promise.resolve({ data: [] });
    });

    mockPost.mockResolvedValue({
      certificate: issuedCert,
      delivery: {
        notified: true,
        email_dispatched: true,
        recipient_email: "asha@apex.edu",
      },
    });

    mockDelete.mockResolvedValue({ ok: true, deleted_id: 99 });
  });

  it("shows tech stack options, updates live preview, confirms notification & email delivery, and allows immediate deletion", async () => {
    const triggerToast = vi.fn();
    const onIssued = vi.fn();

    render(
      <QuickIssueCertificateStudio
        preselectedUser={{
          id: 7,
          name: "Asha Rao",
          email: "asha@apex.edu",
          aptrun_id: "APTUSR260001",
          college: { name: "Apex Institute" },
        }}
        triggerToast={triggerToast}
        onIssued={onIssued}
      />
    );

    const vaultBtn = await screen.findByRole("button", { name: /^Vault AI Interview Cleared/i });
    fireEvent.click(vaultBtn);

    const reactBtn = await screen.findByRole("button", { name: "ReactJS" });
    fireEvent.click(reactBtn);

    const preview = screen.getByTestId("certificate-live-preview");
    expect(preview).toHaveTextContent("Asha Rao");
    expect(preview).toHaveTextContent("Mellow Vault AI Interview Cleared — ReactJS");
    expect(preview).toHaveTextContent("Stack: ReactJS");

    const issueBtn = screen.getByRole("button", { name: /Issue Certificate/i });
    fireEvent.click(issueBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        "/superadmin/certificates/quick-issue",
        expect.objectContaining({
          template_id: 1,
          tech_stack: "ReactJS",
          user_id: 7,
        })
      );
    });

    expect(await screen.findByText(/APTCERT26REACT1 issued & saved/i)).toBeInTheDocument();
    expect(screen.getByText(/Dashboard Notification Sent/i)).toBeInTheDocument();
    expect(screen.getByText(/PDF Email Dispatched \(asha@apex.edu\)/i)).toBeInTheDocument();

    // Delete from the user's issued certificates ledger anytime
    const deleteBtn = screen.getByRole("button", { name: "Delete APTCERT26REACT1" });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith("/superadmin/certificates/99");
    });
  });
});
