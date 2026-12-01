import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { resetToasts } from "@/lib/toast";

const get = vi.fn();
const post = vi.fn();
const del = vi.fn();

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    api: {
      get: (p: string) => get(p),
      post: (p: string, b?: unknown) => post(p, b),
      put: vi.fn(),
      delete: (p: string) => del(p),
    },
  };
});

const me = {
  current: {
    id: 5,
    name: "Maya Marketing",
    role: "admin_marketing",
    permissions: ["leads", "lead_outreach"],
  } as Record<string, unknown>,
};

vi.mock("@/lib/useAuthGuard", () => ({
  useAuthGuard: () => ({ status: "ready", user: me.current }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/components/ui/SessionLoader", () => ({
  SessionLoader: () => <div>loading</div>,
}));
vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <main aria-label={title}>{children}</main>
  ),
}));
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("framer-motion")>()),
  useReducedMotion: () => true,
}));

import MarketingCampaignsPage from "@/app/marketing/campaigns/page";

const SAMPLE_TEMPLATE = {
  id: 1,
  created_by: null,
  name: "Lead Welcome & Practice Path Kickoff",
  slug: "welcome-direct-nurture",
  category: "nurture",
  subject: "{{first_name}}, start your sprint",
  preview_text: "Timed coding + AI interview",
  body_html: "<p>Hi {{first_name}}, welcome!</p>",
  cta_label: "Open AptRun",
  cta_url: "https://aptrun.com/dashboard",
  is_system: true,
  created_at: "2026-12-01T00:00:00Z",
};

const SAMPLE_CAMPAIGN = {
  id: 42,
  public_uid: "uuid-42",
  name: "December Cohort Kickoff",
  subject: "Unlock AptRun Arena",
  audience_type: "direct_leads",
  status: "sent",
  creator_name: "Maya Marketing",
  scheduled_at: null,
  started_at: "2026-12-01T08:00:00Z",
  completed_at: "2026-12-01T08:02:00Z",
  total_recipients: 100,
  sent_count: 100,
  failed_count: 0,
  skipped_opt_out_count: 2,
  unique_opens_count: 58,
  total_opens_count: 91,
  unique_clicks_count: 24,
  total_clicks_count: 35,
  unsubscribe_count: 1,
  open_rate: 58.0,
  click_rate: 24.0,
  click_to_open_rate: 41.4,
  last_event_at: "2026-12-01T09:00:00Z",
  created_at: "2026-12-01T08:00:00Z",
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  del.mockReset();
  resetToasts();
  me.current = {
    id: 5,
    name: "Maya Marketing",
    role: "admin_marketing",
    permissions: ["leads", "lead_outreach"],
  };

  get.mockImplementation((path: string) => {
    if (path.startsWith("/marketing/campaigns/42")) {
      return Promise.resolve({
        campaign: {
          ...SAMPLE_CAMPAIGN,
          preview_text: "Preview",
          from_name: "AptRun Growth Team",
          reply_to: null,
          body_html: "<p>Hello</p>",
          cta_label: "Join",
          cta_url: "https://aptrun.com/pricing",
          audience_filters: null,
        },
        links: [
          {
            id: 7,
            campaign_id: 42,
            link_token: "lnk7",
            original_url: "https://aptrun.com/pricing",
            label: "Join",
            total_clicks: 35,
            unique_clicks: 24,
          },
        ],
        timeline: [{ date: "2026-12-01", sent: 100, opens: 58, clicks: 24 }],
        recent_events: [],
        recipients: { data: [], current_page: 1, last_page: 1, total: 0 },
      });
    }
    if (path.startsWith("/marketing/campaigns")) {
      return Promise.resolve({
        campaigns: { data: [SAMPLE_CAMPAIGN], current_page: 1, last_page: 1, total: 1 },
        kpis: {
          total_campaigns: 1,
          active_or_scheduled: 0,
          total_sent: 100,
          avg_open_rate: 58.0,
          avg_click_rate: 24.0,
          total_unsubscribes: 1,
        },
      });
    }
    if (path.startsWith("/marketing/templates")) {
      return Promise.resolve({ templates: [SAMPLE_TEMPLATE] });
    }
    return Promise.reject(new ApiError("Unexpected GET: " + path, 404));
  });

  post.mockImplementation((path: string) => {
    if (path === "/marketing/audiences/preview") {
      return Promise.resolve({
        eligible_count: 14,
        total_matched: 15,
        suppressed_count: 1,
        sample: [{ email: "aarav@aptrun.test", name: "Aarav", recipient_type: "user" }],
      });
    }
    if (path === "/marketing/campaigns") {
      return Promise.resolve({ campaign: { ...SAMPLE_CAMPAIGN, id: 99, name: "New Launch" } });
    }
    return Promise.resolve({});
  });
});

afterEach(cleanup);

describe("AptRun Marketing Campaign Studio", () => {
  it("loads campaign KPIs, opens telemetry drawer with click attribution", async () => {
    render(<MarketingCampaignsPage />);

    expect(await screen.findByText("December Cohort Kickoff")).toBeTruthy();
    expect(screen.getAllByText("58%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("24%").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Report" }));

    expect(await screen.findByText("Link Click Attribution")).toBeTruthy();
    expect(screen.getByText("https://aptrun.com/pricing")).toBeTruthy();
    expect(screen.getByText("41.4%")).toBeTruthy();
  });

  it("opens composer modal, previews audience count, and submits campaign", async () => {
    render(<MarketingCampaignsPage />);
    await screen.findByText("December Cohort Kickoff");

    fireEvent.click(screen.getByRole("button", { name: /New Email Campaign/i }));
    expect(await screen.findByText(/Create Tracked Bulk Email Campaign/i)).toBeTruthy();

    await waitFor(() => expect(post).toHaveBeenCalledWith("/marketing/audiences/preview", expect.any(Object)));
    expect(await screen.findByText(/14 eligible/i)).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Dec Direct Leads Reactivation/i), {
      target: { value: "Winter Arena Blast" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Now/i }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/marketing/campaigns",
        expect.objectContaining({
          name: "Winter Arena Blast",
          action: "send",
        })
      )
    );
  });

  it("denies access cleanly when employee lacks lead_outreach permission", async () => {
    me.current = { id: 6, name: "ReadOnly", role: "admin_marketing", permissions: ["leads"] };
    render(<MarketingCampaignsPage />);

    expect((await screen.findAllByText(/access/i)).length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });
});
