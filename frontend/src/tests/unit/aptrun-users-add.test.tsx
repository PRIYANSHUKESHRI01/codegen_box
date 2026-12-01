import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AptRunUsersPanel } from "@/components/admin/superadmin/AptRunUsersPanel";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock("@/lib/download", () => ({
  downloadApiFile: vi.fn(),
}));

describe("AptRunUsersPanel — Direct Add User", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockImplementation((url: string) => {
      if (url.includes("/superadmin/marketing-employees")) {
        return Promise.resolve({ employees: [] });
      }
      if (url.includes("/superadmin/users/facets")) {
        return Promise.resolve({
          total: 1,
          roles: { user: 1 },
          without_college: 1,
          colleges: [{ id: 1, name: "Apex Institute", short_code: "APEX", city: "Bengaluru", accounts: 1 }],
        });
      }
      return Promise.resolve({
        data: [
          {
            id: 10,
            name: "Existing Learner",
            handle: "existing_1",
            email: "existing@aptrun.test",
            role: "user",
            is_blocked: false,
            created_at: "2026-12-01T00:00:00Z",
          },
        ],
        current_page: 1,
        last_page: 1,
        total: 1,
      });
    });

    mockPost.mockResolvedValue({
      user: {
        id: 99,
        name: "Riya Verma",
        email: "riya@aptrun.test",
        role: "user",
      },
      temporary_password: "CustomUserPass#2026",
      credentials_email_sent: false,
    });
  });

  it("opens Add User modal from AptRun Users, posts to /superadmin/users, and shows created credentials", async () => {
    const triggerToast = vi.fn();
    render(<AptRunUsersPanel triggerToast={triggerToast} />);

    const addBtn = await screen.findByRole("button", { name: /^Add User$/i });
    fireEvent.click(addBtn);

    expect(await screen.findByText(/Add New AptRun User/i)).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Aarav Sharma/i), {
      target: { value: "Riya Verma" },
    });
    fireEvent.change(screen.getByPlaceholderText(/aarav@college\.edu/i), {
      target: { value: "riya@aptrun.test" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Leave blank to auto-generate/i), {
      target: { value: "CustomUserPass#2026" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create User/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        "/superadmin/users",
        expect.objectContaining({
          name: "Riya Verma",
          email: "riya@aptrun.test",
          role: "user",
          password: "CustomUserPass#2026",
        })
      );
    });

    expect(await screen.findByText("CustomUserPass#2026")).toBeTruthy();
    expect(triggerToast).toHaveBeenCalledWith("Created account for Riya Verma.");
  });
});
