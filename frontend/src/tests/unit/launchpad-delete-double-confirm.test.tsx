import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { LaunchpadProgramsSection } from "@/components/admin/superadmin/LaunchpadProgramsSection";

const mockGet = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/api", () => ({
  API_URL: "http://127.0.0.1:8000/api",
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn(),
    delete: (...args: unknown[]) => mockDelete(...args),
    getFile: vi.fn(),
  },
}));

const startedProgram = {
  id: 7,
  slug: "mellow-vault-launchpad-2026",
  title: "Mellow Vault Multi-Disciplinary Internship & Launchpad Program 2026",
  subtitle: "Tech Track · Software Development & Web Engineering Intern-to-PPO (21-Day Sprint)",
  description: null,
  track: "tech" as const,
  status: "closed" as const,
  duration_days: 21,
  min_readiness_percent: 60,
  passing_score_percent: 60,
  enforce_proctoring: true,
  target_scope: { college_ids: [1] },
  target_colleges: [{ id: 1, name: "Demo University", short_code: "DEMOUN" }],
  starts_at: "2026-12-01T00:00:00Z",
  ends_at: "2026-12-22T00:00:00Z",
  published_at: "2026-12-01T00:00:00Z",
  scores_published: false,
  scores_published_at: null,
  enrolled_count: 1,
  in_progress_count: 1,
  completed_count: 0,
};

describe("LaunchpadProgramsSection 2-step delete confirmation", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockDelete.mockReset();
  });

  it("requires two separate confirmation popups before deleting a started Launchpad program", async () => {
    let programsList = [startedProgram];
    mockGet.mockImplementation((path: string) => {
      if (path === "/superadmin/launchpad-programs") {
        return Promise.resolve({ programs: programsList });
      }
      return Promise.resolve({});
    });
    mockDelete.mockImplementation(() => {
      programsList = [];
      return Promise.resolve({ message: "Launchpad program deleted." });
    });

    const triggerToast = vi.fn();

    render(
      <LaunchpadProgramsSection
        options={null}
        ensureOptions={vi.fn()}
        triggerToast={triggerToast}
      />
    );

    const deleteBtn = await screen.findByRole("button", {
      name: `Delete ${startedProgram.title}`,
    });

    // Click trash -> Popup 1 appears; API not called yet
    fireEvent.click(deleteBtn);
    expect(screen.getByText(/Confirmation 1 of 2/i)).toBeTruthy();
    expect(screen.getByText(/Are you sure you want to delete this program\?/i)).toBeTruthy();
    expect(screen.getByText(/Students have already started this program/i)).toBeTruthy();
    expect(mockDelete).not.toHaveBeenCalled();

    // Cancel on Popup 1 -> closes without deleting
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();

    // Open again -> Advance from Popup 1 to Popup 2
    fireEvent.click(deleteBtn);
    fireEvent.click(screen.getByRole("button", { name: /Yes, Continue/i }));

    expect(screen.getByText(/Final Confirmation \(2 of 2\)/i)).toBeTruthy();
    expect(screen.getByText(/Are you 100% sure\? This cannot be undone\./i)).toBeTruthy();
    expect(mockDelete).not.toHaveBeenCalled();

    // Cancel on Popup 2 -> closes without deleting
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();

    // Complete both popups -> triggers DELETE endpoint and refreshes list
    fireEvent.click(deleteBtn);
    fireEvent.click(screen.getByRole("button", { name: /Yes, Continue/i }));
    fireEvent.click(screen.getByRole("button", { name: /Yes, Permanently Delete/i }));

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockDelete).toHaveBeenCalledWith(
        `/superadmin/launchpad-programs/${startedProgram.slug}`
      );
      expect(triggerToast).toHaveBeenCalledWith("Launchpad program deleted.", "success");
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
