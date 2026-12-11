import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiDriveSummary } from "@/lib/studentDrives";

const get = vi.fn();
let authStatus: "loading" | "ready" = "ready";
let user: Record<string, unknown> | null = { role: "user", name: "Asha Rao", college: { name: "NIT Demo" } };

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: { get: (p: string) => get(p), post: vi.fn(), put: vi.fn(), delete: vi.fn() } };
});
vi.mock("@/lib/useAuthGuard", () => ({ useAuthGuard: () => ({ status: authStatus, user: authStatus === "ready" ? user : null }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/dashboard/drives", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) => (
    <main aria-label={title}>
      <p>{subtitle}</p>
      {children}
    </main>
  ),
}));
vi.mock("@/components/ui/SessionLoader", () => ({ SessionLoader: () => <div>loading session</div> }));
vi.mock("@/components/ui/CompanyLogo", () => ({ CompanyLogo: ({ name }: { name: string }) => <span aria-hidden>{name[0]}</span> }));

import { exploreTiles } from "@/components/dashboard/home/ExploreGrid";
import { UpcomingDrivesPage, matchesQuery } from "@/components/dashboard/drives/UpcomingDrivesPage";
import { CampusDriveDetailContent } from "@/components/dashboard/drives/CampusDriveDetailContent";
import { DEFAULT_CAPABILITIES } from "@/lib/departments";
import { groupDrives, mapDriveFromApi } from "@/lib/studentDrives";

const NOW = Date.parse("2026-10-28T10:00:00Z");
const hours = (h: number) => new Date(NOW + h * 3_600_000).toISOString();

const drive = (id: number, name: string, at: string, over: Partial<ApiDriveSummary> = {}): ApiDriveSummary => ({
  id,
  title: `${name} Hiring`,
  company: { id, name, slug: name.toLowerCase(), logo: null },
  role_title: "Software Engineer",
  ctc_range: "6–8 LPA",
  drive_date: at,
  duration_minutes: 90,
  eligibility: { min_cgpa: "6.5", max_backlogs: 0, eligible_branches: null },
  student_eligibility: { status: "eligible", reasons: [] },
  my_application: null,
  ...over,
});

// jsdom has no IntersectionObserver (the portal kit's counters wait to scroll into view); every real browser does.
class InstantObserver {
  constructor(private cb: IntersectionObserverCallback) {}
  observe(el: Element) {
    this.cb([{ isIntersecting: true, target: el } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

vi.stubGlobal("IntersectionObserver", InstantObserver);

beforeEach(() => {
  get.mockReset();
  authStatus = "ready";
  user = { role: "user", name: "Asha Rao", college: { name: "NIT Demo" } };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("groupDrives", () => {
  const cards = [
    mapDriveFromApi(drive(1, "Later", hours(72)), NOW),
    mapDriveFromApi(drive(2, "Soon", hours(5), { my_application: { stage: "registered", stage_label: "Registered", ctc_offered: null, is_terminal: false } }), NOW),
    mapDriveFromApi(drive(3, "Gone", hours(-48)), NOW),
    mapDriveFromApi(drive(4, "Barred", hours(10), { student_eligibility: { status: "not_eligible", reasons: ["CGPA below 6.5"] } }), NOW),
  ];

  it("puts what is ahead soonest-first and what is behind most-recent-first", () => {
    const g = groupDrives(cards);
    expect(g.upcoming.map((d) => d.company.name)).toEqual(["Soon", "Barred", "Later"]);
    expect(g.past.map((d) => d.company.name)).toEqual(["Gone"]);
    expect(g.next?.company.name).toBe("Soon");
  });

  it("counts only upcoming drives as eligible, but any drive the student applied to as applied", () => {
    const g = groupDrives(cards);
    expect(g.eligible).toBe(2);
    expect(g.applied).toBe(1);
  });

  it("is empty-safe", () => {
    expect(groupDrives([])).toEqual({ upcoming: [], past: [], next: null, eligible: 0, applied: 0 });
  });
});

describe("matchesQuery", () => {
  const d = mapDriveFromApi(drive(1, "Infosys", hours(5)), NOW);
  it("matches company, role and title, in any case, every word", () => {
    expect(matchesQuery(d, "")).toBe(true);
    expect(matchesQuery(d, "INFOS")).toBe(true);
    expect(matchesQuery(d, "software infosys")).toBe(true);
    expect(matchesQuery(d, "infosys designer")).toBe(false);
  });
});

describe("exploreTiles", () => {
  const ids = (caps = DEFAULT_CAPABILITIES, domainPrep: { label: string } | null = null) => exploreTiles({ caps, domainPrep }).map((t) => t.id);

  it("offers a door to every sidebar section a CSE student has, in the rail's order", () => {
    expect(ids()).toEqual(["practice", "learning", "soft", "projects", "report", "drives", "pyq", "mock", "vault", "contests", "leaderboard"]);
  });

  it("never offers a door the student's programme lacks", () => {
    const noCoding = { ...DEFAULT_CAPABILITIES, coding_practice: false, contests: false, company_prep: false, project_lab: false };
    const got = ids(noCoding, { label: "Commerce Prep" });
    expect(got).toEqual(["domain", "learning", "soft", "report", "drives", "mock", "vault"]);
    expect(got).not.toContain("practice");
    expect(got).not.toContain("contests");
  });

  it("names the Domain Prep tile with the department's own word", () => {
    expect(exploreTiles({ caps: DEFAULT_CAPABILITIES, domainPrep: { label: "Management Prep" } }).find((t) => t.id === "domain")?.title).toBe("Management Prep");
  });

  it("gives every tile a destination and a button label, and never an Overview anchor", () => {
    for (const t of exploreTiles({ caps: DEFAULT_CAPABILITIES, domainPrep: { label: "Core Prep" } })) {
      expect(t.href.startsWith("/dashboard"), t.id).toBe(true);
      expect(t.href, t.id).not.toContain("#");
      expect(t.cta.length, t.id).toBeGreaterThan(3);
    }
  });
});

describe("UpcomingDrivesPage", () => {
  const serve = (drives: ApiDriveSummary[], access = true, campusDrives: unknown[] = []) =>
    get.mockImplementation((path: string) => {
      if (path === "/drives") return Promise.resolve({ drives, drive_access: access });
      if (path === "/campus-drives") return Promise.resolve({ campus_drives: campusDrives });
      return Promise.reject(new Error(`unexpected ${path}`));
    });

  it("lists the college's drives with eligibility, and opens each one's prep pack", async () => {
    serve([drive(1, "Infosys", hours(30)), drive(2, "Wipro", hours(8), { student_eligibility: { status: "not_eligible", reasons: ["CGPA below 6.5"] } })]);
    render(<UpcomingDrivesPage />);

    expect(await screen.findByRole("heading", { name: "Infosys" })).toBeTruthy();
    expect(screen.getByText("NIT Demo", { exact: false })).toBeTruthy();
    expect(screen.getByText("CGPA below 6.5")).toBeTruthy();

    // soonest first
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Wipro", "Infosys"]);

    const link = screen.getByRole("heading", { name: "Infosys" }).closest("a");
    expect(link?.getAttribute("href")).toBe("/dashboard/drives?driveId=1");
  });

  it("filters by eligibility and by search, and says so when nothing matches", async () => {
    serve([drive(1, "Infosys", hours(30)), drive(2, "Wipro", hours(8), { student_eligibility: { status: "not_eligible", reasons: ["CGPA below 6.5"] } })]);
    render(<UpcomingDrivesPage />);
    await screen.findByRole("heading", { name: "Infosys" });

    fireEvent.click(screen.getByRole("tab", { name: "Not eligible" }));
    expect(screen.queryByRole("heading", { name: "Infosys" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Wipro" })).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("No drives match that")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("heading", { name: "Infosys" })).toBeTruthy();
  });

  it("keeps past drives and applications on their own tabs", async () => {
    serve([
      drive(1, "Infosys", hours(30)),
      drive(2, "OldCo", hours(-100)),
      drive(3, "AppliedCo", hours(50), { my_application: { stage: "online_test", stage_label: "Online test", ctc_offered: null, is_terminal: false } }),
    ]);
    render(<UpcomingDrivesPage />);
    await screen.findByRole("heading", { name: "Infosys" });
    expect(screen.queryByRole("heading", { name: "OldCo" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: /Past/ }));
    expect(screen.getByRole("heading", { name: "OldCo" })).toBeTruthy();
    expect(screen.getByText("Drive concluded")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /Applied/ }));
    expect(screen.getByRole("heading", { name: "AppliedCo" })).toBeTruthy();
    expect(screen.getAllByText("Online test").length).toBeGreaterThan(0);
  });

  it("explains an empty list rather than showing a blank page", async () => {
    serve([]);
    render(<UpcomingDrivesPage />);
    expect(await screen.findByText("No drives yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Company PYQs/ }).getAttribute("href")).toBe("/dashboard/company-prep");
  });

  it("points at the plans when the plan does not include drives", async () => {
    serve([], false);
    render(<UpcomingDrivesPage />);
    expect(await screen.findByText(/aren’t part of your plan/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /See plans/ }).getAttribute("href")).toBe("/dashboard/billing");
  });

  it("guides direct candidates without a college to get hired via Mellow Vault and score 60% in Vault AI", async () => {
    user = { role: "user", name: "Rohan", college: null };
    serve([], false);
    render(<UpcomingDrivesPage />);
    expect(await screen.findByText(/Get Hired via Mellow Vault/i)).toBeTruthy();
    expect(screen.getByText(/60% or higher/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Take Vault AI Interview/i }).getAttribute("href")).toBe("/dashboard/vault-interviews");
    expect(screen.getByRole("link", { name: /Open Mellow Vault/i }).getAttribute("href")).toBe("/dashboard/vault");
    expect(screen.getByText(/Direct Hiring Coming to AptRun Soon/i)).toBeTruthy();
  });

  it("tells a failed load apart from an empty one, and retries", async () => {
    get.mockRejectedValueOnce(new Error("offline"));
    render(<UpcomingDrivesPage />);
    expect(await screen.findByText(/couldn’t load your drives/)).toBeTruthy();

    serve([drive(1, "Infosys", hours(30))]);
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Infosys" })).toBeTruthy());
  });

  it("shows scheduled Campus Drives directly inside the Upcoming section with only the drive name (no college name)", async () => {
    serve(
      [],
      true,
      [
        {
          id: 501,
          slug: "spring-drive-2026",
          title: "Spring Placement Drive 2026",
          description: "Round 1 Soft Skills & Round 2 Coding",
          company_name: null,
          college_name: "Secret College Name",
          branch_codes: ["cse"],
          study_years: [4],
          status: "published",
          passing_marks: 0,
          starts_at: hours(2),
          registration_ends_at: hours(1),
          ends_at: hours(72),
          is_registered: false,
          registered_at: null,
          registration_open: true,
          can_participate: false,
          drive_ended: false,
          drive_active: true,
          rounds: [
            {
              assignment_id: 9001,
              round_number: 1,
              title: "Round 1 · Soft Skills Paper",
              round_type: "soft_skills",
              max_marks: 100,
              pass_marks: 0,
              duration_minutes: 45,
              scheduled_at: null,
              ends_at: null,
              window_open: true,
              drive_ended: false,
              can_resume: true,
              assigned_set_label: "Set 1",
              assigned_set_number: 1,
              status: "assigned",
              marks_obtained: null,
              score_percent: null,
              passed: null,
              locked: true,
              soft_skill_slug: "s1",
              contest_slug: null,
              interview_slug: null,
            },
          ],
        },
      ]
    );
    render(<UpcomingDrivesPage />);
    expect(await screen.findByRole("heading", { name: "Spring Placement Drive 2026" })).toBeTruthy();
    expect(screen.queryByText(/Secret College Name/)).toBeNull();
    expect(screen.queryByText("No upcoming drives")).toBeNull();
    const cardLink = screen.getByRole("link", { name: /Spring Placement Drive 2026/i });
    expect(cardLink.getAttribute("href")).toBe("/dashboard/drives?campusDrive=spring-drive-2026");
    expect(screen.getByText("Register for Drive")).toBeTruthy();
    expect(screen.getByText(/Eligible · Open for Registration/i)).toBeTruthy();
  });

  it("shows 'Registration Opens' instead of 'Registration Closed' when registration_starts_at is in the future, and shows Register button when open with IST time", async () => {
    // 2026-12-08T09:49:00Z == Tue, 8 Dec, 3:19 pm IST
    vi.setSystemTime(Date.parse("2026-12-08T09:49:00Z"));

    const baseDrive = {
      id: 701,
      slug: "mellow-vault-winter-drive",
      title: "Mellow Vault Winter Drive",
      description: null,
      company_name: null,
      college_name: "Apex",
      branch_codes: ["cse"],
      study_years: [4],
      status: "published",
      passing_marks: 0,
      starts_at: "2026-12-08T09:54:00Z", // 3:24 pm IST
      registration_starts_at: "2026-12-08T09:50:00Z", // 3:20 pm IST (1 min ahead)
      registration_ends_at: "2026-12-08T09:52:00Z", // 3:22 pm IST (3 min ahead)
      ends_at: null,
      is_registered: false,
      registered_at: null,
      registration_open: false,
      registration_status: "upcoming",
      can_participate: false,
      drive_ended: false,
      drive_active: false,
      rounds: [
        {
          assignment_id: 9101,
          round_number: 1,
          title: "Round 1 · Soft Skills & Aptitude Paper",
          round_type: "soft_skills",
          max_marks: 100,
          pass_marks: 0,
          duration_minutes: 45,
          scheduled_at: null,
          ends_at: null,
          window_open: true,
          drive_ended: false,
          can_resume: true,
          assigned_set_label: "Set 1",
          assigned_set_number: 1,
          status: "assigned",
          marks_obtained: null,
          score_percent: null,
          passed: null,
          locked: true,
          soft_skill_slug: "s1",
          contest_slug: null,
          interview_slug: null,
        },
      ],
    };

    serve([], true, [baseDrive]);
    render(<CampusDriveDetailContent driveSlug="mellow-vault-winter-drive" />);

    expect(await screen.findByRole("heading", { name: "Mellow Vault Winter Drive" })).toBeTruthy();
    expect(screen.queryByText("Registration Closed")).toBeNull();
    expect(screen.getByText(/Registration Opens .*3:20 pm IST/)).toBeTruthy();
    expect(screen.getByText(/Registration opens on .*3:20 pm IST · closes .*3:22 pm IST/)).toBeTruthy();

    cleanup();

    // Now when registration is open (registration_starts_at null/past, 3 minutes left until 3:22 pm IST)
    serve([], true, [
      {
        ...baseDrive,
        registration_starts_at: null,
        registration_open: true,
        registration_status: "open",
      },
    ]);
    render(<CampusDriveDetailContent driveSlug="mellow-vault-winter-drive" />);

    expect(await screen.findByRole("button", { name: /Register for Drive/i })).toBeTruthy();
    expect(screen.getByText(/Register before .*3:22 pm IST to participate\./i)).toBeTruthy();
    expect(screen.getByText("Drive starts in")).toBeTruthy();
    expect(screen.getByText("05")).toBeTruthy();
  });

  it("shows a live countdown timer inside the Campus Drive card for when the drive or next round starts", async () => {
    vi.setSystemTime(Date.parse("2026-12-08T09:49:00Z"));

    const registeredFutureDrive = {
      id: 702,
      slug: "future-campus-drive",
      title: "Future Campus Drive",
      description: "Scheduled campus assessment",
      company_name: null,
      college_name: "Apex",
      branch_codes: ["cse"],
      study_years: [4],
      status: "published",
      passing_marks: 0,
      starts_at: "2026-12-08T10:50:15Z", // 1 hr 1 min 15 sec ahead
      registration_starts_at: null,
      registration_ends_at: null,
      ends_at: "2026-12-08T14:00:00Z",
      is_registered: true,
      registered_at: "2026-12-08T09:00:00Z",
      registration_open: true,
      registration_status: "open",
      can_participate: false,
      drive_ended: false,
      drive_active: false,
      rounds: [
        {
          assignment_id: 9201,
          round_number: 1,
          title: "Aptitude Round",
          round_type: "soft_skills",
          max_marks: 100,
          pass_marks: 0,
          duration_minutes: 45,
          scheduled_at: null,
          ends_at: null,
          window_open: false,
          drive_ended: false,
          can_resume: false,
          assigned_set_label: "Set 1",
          assigned_set_number: 1,
          status: "assigned",
          marks_obtained: null,
          score_percent: null,
          passed: null,
          locked: false,
          soft_skill_slug: "s1",
          contest_slug: null,
          interview_slug: null,
        },
      ],
    };

    serve([], true, [registeredFutureDrive]);
    render(<CampusDriveDetailContent driveSlug="future-campus-drive" />);

    expect(await screen.findByRole("heading", { name: "Future Campus Drive" })).toBeTruthy();
    expect(screen.getByText("Drive starts in")).toBeTruthy();
    expect(screen.getAllByText("01").length).toBe(2);
    expect(screen.getByText("15")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Start Round/i })).toBeNull();
    expect(screen.getByText(/01:01:15/)).toBeTruthy();
  });

  it("shows accurate registration countdowns on UpcomingDrivesPage and clear closed reason when deadline passed", async () => {
    // 2026-12-08T09:49:00Z == 3:19 pm IST
    vi.setSystemTime(Date.parse("2026-12-08T09:49:00Z"));

    serve([], true, [
      {
        id: 801,
        slug: "open-3-min-left",
        title: "Open 3 Min Left Drive",
        description: null,
        company_name: null,
        college_name: "Apex",
        branch_codes: ["cse"],
        study_years: [4],
        status: "published",
        passing_marks: 0,
        starts_at: "2026-12-08T09:54:00Z", // 3:24 pm IST
        registration_starts_at: null,
        registration_ends_at: "2026-12-08T09:52:00Z", // 3:22 pm IST (3 min left!)
        ends_at: "2026-12-08T11:00:00Z",
        is_registered: false,
        registered_at: null,
        registration_open: true,
        registration_status: "open",
        can_participate: false,
        drive_ended: false,
        drive_active: false,
        rounds: [
          {
            assignment_id: 9301,
            round_number: 1,
            title: "Aptitude Round",
            round_type: "soft_skills",
            max_marks: 100,
            pass_marks: 0,
            duration_minutes: 45,
            scheduled_at: null,
            ends_at: null,
            window_open: false,
            drive_ended: false,
            can_resume: false,
            assigned_set_label: "Set 1",
            assigned_set_number: 1,
            status: "assigned",
            marks_obtained: null,
            score_percent: null,
            passed: null,
            locked: true,
            soft_skill_slug: "s1",
            contest_slug: null,
            interview_slug: null,
          },
        ],
      },
      {
        id: 802,
        slug: "closed-before-start",
        title: "Closed Before Start Drive",
        description: null,
        company_name: null,
        college_name: "Apex",
        branch_codes: ["cse"],
        study_years: [4],
        status: "published",
        passing_marks: 0,
        starts_at: "2026-12-08T09:52:00Z", // 3:22 pm IST (3 min until start)
        registration_starts_at: null,
        registration_ends_at: "2026-12-08T09:48:00Z", // closed 1 min ago
        ends_at: "2026-12-08T11:00:00Z",
        is_registered: false,
        registered_at: null,
        registration_open: false,
        registration_status: "closed",
        can_participate: false,
        drive_ended: false,
        drive_active: false,
        rounds: [],
      },
    ]);

    render(<UpcomingDrivesPage />);
    expect(await screen.findByRole("heading", { name: "Open 3 Min Left Drive" })).toBeTruthy();
    expect(screen.getByText("Eligible · Open for Registration")).toBeTruthy();
    expect(screen.getByText("Reg closes in")).toBeTruthy();
    expect(screen.getByText("00:03:00")).toBeTruthy();
    expect(screen.getByText("Registration Closed")).toBeTruthy();
  });

  it("uses server_now offset so client clock skew never causes false Registration Closed", async () => {
    // Client clock thinks it is 3:25 pm IST (after 3:22 pm deadline),
    // but server_now reports 3:19 pm IST (3 minutes remaining!).
    vi.setSystemTime(Date.parse("2026-12-08T09:55:00Z"));

    get.mockImplementation((path: string) => {
      if (path === "/drives") return Promise.resolve({ drives: [], drive_access: true });
      if (path === "/campus-drives") {
        return Promise.resolve({
          server_now: "2026-12-08T09:49:00Z",
          campus_drives: [
            {
              id: 803,
              slug: "skew-drive",
              title: "Clock Skew Protected Drive",
              description: null,
              company_name: null,
              college_name: "Apex",
              branch_codes: ["cse"],
              study_years: [4],
              status: "published",
              passing_marks: 0,
              starts_at: "2026-12-08T09:54:00Z",
              registration_starts_at: null,
              registration_ends_at: "2026-12-08T09:52:00Z",
              ends_at: "2026-12-08T11:00:00Z",
              is_registered: false,
              registered_at: null,
              registration_open: true,
              registration_status: "open",
              can_participate: false,
              drive_ended: false,
              drive_active: false,
              rounds: [],
            },
          ],
        });
      }
      return Promise.resolve({});
    });

    render(<CampusDriveDetailContent driveSlug="skew-drive" />);
    expect(await screen.findByRole("button", { name: /Register for Drive/i })).toBeTruthy();
    expect(screen.queryByText("Registration Closed")).toBeNull();
    expect(screen.getByText("00:03:00")).toBeTruthy();
  });
});
