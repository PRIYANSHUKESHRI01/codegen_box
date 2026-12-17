import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiKeysPanel } from "@/components/admin/superadmin/GeminiKeysPanel";

const get = vi.fn();
const post = vi.fn();
const confirm = vi.fn();
const toast = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (p: string) => get(p),
      post: (p: string, b?: unknown) => post(p, b),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});
vi.mock("@/lib/dialogs", () => ({ confirmDialog: (o: unknown) => confirm(o) }));

const SCHEDULE_FIXTURE = {
  keys: [
    {
      id: 1,
      label: "Gemini Key 1",
      api_key_masked: "AQ.Ab8R...2dKPA",
      has_key: true,
      order_index: 1,
      duration_hours: 4,
      is_active: true,
      is_exhausted: false,
      exhausted_until: null,
      is_available: true,
      cooldown_type: "none",
      cooldown_seconds_remaining: 0,
      status_badge: "healthy",
      total_requests: 100,
      successful_requests: 99,
      failed_requests: 1,
      input_tokens: 120000,
      output_tokens: 30000,
      estimated_cost_usd: 0.111,
      estimated_cost_inr: 9.55,
      traffic_share_percent: 25,
      success_rate_percent: 99,
      last_used_at: "2026-12-17T07:00:00Z",
      last_error_at: null,
      last_error_message: null,
    },
  ],
  summary: {
    routing_strategy: "round_robin_pool",
    timezone: "Asia/Kolkata",
    current_time_local: "12:30:00",
    current_date_local: "2026-12-17",
    total_keys: 1,
    active_keys: 1,
    healthy_keys: 1,
    rpm_cooldown_keys: 0,
    daily_exhausted_keys: 0,
    inactive_keys: 0,
    unconfigured_keys: 0,
    aggregate_rpm_capacity: 15,
    aggregate_rpd_capacity: 1500,
    total_requests: 100,
    successful_requests: 99,
    failed_requests: 1,
    reliability_rate_percent: 99,
    total_input_tokens: 120000,
    total_output_tokens: 30000,
    total_spend_usd: 0.111,
    total_spend_inr: 9.55,
    today_spend_usd: 0.045,
    today_spend_inr: 3.87,
    month_spend_usd: 0.111,
    month_spend_inr: 9.55,
    usd_to_inr_rate: 86,
    primary_model: "gemini-2.5-flash",
    spend_by_model: [
      { model: "gemini-2.5-flash", calls: 100, ok_calls: 99, input_tokens: 120000, output_tokens: 30000, cost_usd: 0.111, cost_inr: 9.55 },
    ],
    spend_by_feature: [
      { feature: "interview_scoring", calls: 100, ok_calls: 99, input_tokens: 120000, output_tokens: 30000, cost_usd: 0.111, cost_inr: 9.55 },
    ],
    daily_spend_7d: [
      { day: "2026-12-17", calls: 100, errors: 1, cost_usd: 0.111, cost_inr: 9.55 },
    ],
    effective_key_label: "Round-Robin Pool (1/1 Active Ready)",
    fallback_env_available: true,
  },
};

beforeEach(() => {
  get.mockReset().mockResolvedValue(SCHEDULE_FIXTURE);
  post.mockReset();
  toast.mockReset();
  confirm.mockReset().mockResolvedValue(true);
});

afterEach(cleanup);

describe("GeminiKeysPanel cost & spend tracking", () => {
  it("renders total USD/INR spend, feature/model breakdowns, and resets pool stats on confirmation", async () => {
    post.mockResolvedValueOnce({
      message: "Pool request counters and spend logs have been reset.",
      schedule: {
        ...SCHEDULE_FIXTURE,
        keys: [{ ...SCHEDULE_FIXTURE.keys[0], total_requests: 0, successful_requests: 0, failed_requests: 0, estimated_cost_usd: 0, estimated_cost_inr: 0 }],
        summary: { ...SCHEDULE_FIXTURE.summary, total_requests: 0, total_spend_usd: 0, total_spend_inr: 0 },
      },
    });

    render(<GeminiKeysPanel triggerToast={toast} />);

    expect(await screen.findByText(/Gemini API Spend & Token Cost Tracker/i)).toBeTruthy();
    expect(screen.getAllByText("$0.11").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("₹9.55").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("AI Interview Scoring")).toBeTruthy();
    expect(screen.getByText("Primary: gemini-2.5-flash")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Reset Stats/i }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/superadmin/gemini-keys/reset-stats", {}));
    expect(toast).toHaveBeenCalledWith("Pool request counters and spend logs have been reset.", "success");
  });
});
