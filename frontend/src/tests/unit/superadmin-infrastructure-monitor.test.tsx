import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();
const mockToast = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (...args: unknown[]) => mockApiGet(...args),
    post: (...args: unknown[]) => mockApiPost(...args),
  },
  ApiError: class ApiError extends Error {
    status = 400;
  },
}));

vi.mock("@/components/ui/Toggle", () => ({
  Toggle: ({ checked, label, onChange, disabled }: any) => (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onChange}>
      {label}
    </button>
  ),
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

import { InfrastructurePanel } from "@/components/admin/superadmin/InfrastructurePanel";

const sampleHealth = {
  overall_status: "degraded" as const,
  counts: { healthy: 6, degraded: 1, offline: 1, disabled: 1 },
  total_services: 9,
  services: [
    {
      key: "database",
      name: "Primary Database",
      category: "Core Data",
      status: "healthy",
      latency_ms: 2.1,
      summary: "MYSQL 8.0 connected cleanly",
      details: {},
      diagnostic: null,
      fix_actions: [],
    },
    {
      key: "scheduler",
      name: "Cron Scheduler",
      category: "Automation",
      status: "offline",
      latency_ms: null,
      summary: "No scheduler heartbeat recorded yet",
      details: {},
      diagnostic: "Check crontab for schedule:run",
      fix_actions: [{ action: "run_scheduler", label: "Run Scheduler Now", tone: "primary" }],
    },
    {
      key: "sql_sandbox",
      name: "SQL Compiler & Judge",
      category: "Code Judge",
      status: "degraded",
      latency_ms: 8.4,
      summary: "MySQL Ephemeral Sandbox verified (8.4ms) · 12 orphaned table(s)",
      details: {},
      diagnostic: "12 orphaned _sbx_ tables detected.",
      fix_actions: [{ action: "cleanup_sql_sandbox", label: "Clean Orphaned (12)", tone: "primary" }],
    },
  ],
  judge: {
    nodes: [{ name: "10.0.0.5:2000", status: "healthy", latency_ms: 14, in_flight: 1, max_jobs: 8, breaker_open: false, runtimes: ["python", "cpp"] }],
    queues: { high: { name: "judge-high", depth: 0 } },
    totals: { nodes: 1, healthy_nodes: 1, capacity: 8, in_flight: 1, queued: 0, estimated_wait_seconds: null },
    stats: { completed: 12, failed: 0, avg_wait_ms: 12, avg_exec_ms: 95, window_minutes: 5, throughput_per_minute: 2.4 },
  },
  server_timestamp: "2026-12-21T09:00:00Z",
};

describe("SuperAdmin InfrastructurePanel", () => {
  beforeEach(() => {
    cleanup();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
    mockToast.mockReset();

    mockApiGet.mockImplementation((url: string) => {
      if (url === "/superadmin/infrastructure/health") return Promise.resolve(sampleHealth);
      if (url === "/superadmin/feature-flags") return Promise.resolve({ flags: [] });
      if (url === "/superadmin/infrastructure/client-release") {
        return Promise.resolve({
          cache_epoch: 3,
          force_logout_epoch: 1,
          notice: null,
          active_sessions: 42,
          updated_at: null,
          server_timestamp: "2026-12-21T09:00:00Z",
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  it("renders live infrastructure status cards and executes one-click fixes for SuperAdmin", async () => {
    mockApiPost.mockResolvedValueOnce({
      action: "cleanup_sql_sandbox",
      message: "Dropped 12 orphaned SQL sandbox table(s).",
      health: {
        ...sampleHealth,
        overall_status: "operational",
        counts: { healthy: 8, degraded: 0, offline: 0, disabled: 1 },
      },
    });

    render(<InfrastructurePanel triggerToast={mockToast} />);

    await waitFor(() => {
      expect(screen.getByText("Infrastructure Degraded")).toBeTruthy();
      expect(screen.getByTestId("infra-card-database")).toBeTruthy();
      expect(screen.getByTestId("infra-card-scheduler")).toBeTruthy();
      expect(screen.getByTestId("infra-card-sql_sandbox")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Clean Orphaned \(12\)/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith("/superadmin/infrastructure/fix", { action: "cleanup_sql_sandbox" });
      expect(mockToast).toHaveBeenCalledWith("Dropped 12 orphaned SQL sandbox table(s).");
      expect(screen.getByText("All Systems Operational")).toBeTruthy();
    });
  });

  it("hides remediation buttons when rendered in readOnly staff mode", async () => {
    render(<InfrastructurePanel triggerToast={mockToast} readOnly />);

    await waitFor(() => {
      expect(screen.getByTestId("infra-card-scheduler")).toBeTruthy();
    });

    expect(screen.queryByRole("button", { name: /Run Scheduler Now/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Clean Orphaned/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Clear All Users' Cache/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Force Cache Clear & Logout Everyone/i })).toBeNull();
  });

  it("lets SuperAdmin trigger global browser cache clear and force logout", async () => {
    mockApiPost
      .mockResolvedValueOnce({
        message: "Browser cache epoch bumped to v4. All active clients will refresh cleanly.",
        release: {
          cache_epoch: 4,
          force_logout_epoch: 1,
          notice: "Release 4",
          active_sessions: 42,
          updated_at: "2026-12-21T09:05:00Z",
          server_timestamp: "2026-12-21T09:05:00Z",
        },
      })
      .mockResolvedValueOnce({
        message: "Global cache cleared (v5) and 41 active session(s) signed out.",
        revoked_tokens: 41,
        release: {
          cache_epoch: 5,
          force_logout_epoch: 2,
          notice: "Force logout",
          active_sessions: 1,
          updated_at: "2026-12-21T09:06:00Z",
          server_timestamp: "2026-12-21T09:06:00Z",
        },
      });

    render(<InfrastructurePanel triggerToast={mockToast} />);

    await waitFor(() => {
      expect(screen.getByTestId("infra-client-release-panel")).toBeTruthy();
      expect(screen.getByText("v3")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Clear All Users' Cache/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith("/superadmin/infrastructure/clear-client-cache", {});
      expect(screen.getByText("v4")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Force Cache Clear & Logout Everyone/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith("/superadmin/infrastructure/force-logout-all", {});
      expect(screen.getByText("v5")).toBeTruthy();
      expect(screen.getByText("#2")).toBeTruthy();
    });
  });
});
