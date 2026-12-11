import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { get, post, del, getFile } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  getFile: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  api: { get, post, delete: del, getFile },
  ApiError: class extends Error {
    status: number;
    constructor(msg: string, status = 500) {
      super(msg);
      this.status = status;
    }
  },
}));

vi.mock("@/lib/dialogs", () => ({
  confirmDialog: vi.fn().mockResolvedValue(true),
}));

import { CampusDriveStudioPanel } from "@/components/admin/superadmin/CampusDriveStudioPanel";
import { formatIstDateTime, istDatetimeInputToUtcIso } from "@/lib/datetime";

const options = {
  colleges: [
    { id: 1, name: "Apex Institute of Technology", short_code: "APEX", city: "Bengaluru", state: "KA", is_active: true, students_count: 42, departments: ["engineering"] },
    { id: 2, name: "Meridian Institute", short_code: "MERI", city: "Pune", state: "MH", is_active: true, students_count: 18, departments: ["engineering"] },
  ],
  departments: [
    { code: "engineering", name: "Engineering / B.Tech", short: "B.Tech" },
  ],
  branches: [
    { code: "cse", name: "Computer Science", short: "CSE", discipline_code: "cse", department_code: "engineering" },
    { code: "it", name: "Information Technology", short: "IT", discipline_code: "cse", department_code: "engineering" },
  ],
  study_years: [
    { year: 3, label: "3rd year", graduation_year: 2028 },
    { year: 4, label: "4th year", graduation_year: 2027 },
  ],
  soft_skill_sets: [
    { id: 3, title: "Soft Skill Assessment - Set 1", slug: "set-1", set_number: 1, set_label: "Set 1", description: null, duration_minutes: 45, questions_count: 25, categories: {} },
    { id: 4, title: "Soft Skill Assessment - Set 2", slug: "set-2", set_number: 2, set_label: "Set 2", description: null, duration_minutes: 45, questions_count: 25, categories: {} },
    { id: 5, title: "Soft Skill Assessment - Set 3", slug: "set-3", set_number: 3, set_label: "Set 3", description: null, duration_minutes: 45, questions_count: 25, categories: {} },
  ],
  problems: [
    { id: 101, slug: "e1", title: "Easy One", difficulty: "easy" },
    { id: 102, slug: "e2", title: "Easy Two", difficulty: "easy" },
    { id: 103, slug: "e3", title: "Easy Three", difficulty: "easy" },
    { id: 201, slug: "m1", title: "Medium One", difficulty: "medium" },
    { id: 202, slug: "m2", title: "Medium Two", difficulty: "medium" },
    { id: 203, slug: "m3", title: "Medium Three", difficulty: "medium" },
    { id: 301, slug: "h1", title: "Hard One", difficulty: "hard" },
    { id: 302, slug: "h2", title: "Hard Two", difficulty: "hard" },
    { id: 303, slug: "h3", title: "Hard Three", difficulty: "hard" },
  ],
  curated_interview_sets: [],
  mock_interview_rounds: [],
};

const cohortPreview = {
  total: 4,
  students: [
    { id: 11, name: "Roll One", email: "r1@apex.test", roll_number: "CS001", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, graduation_year: 2027, cgpa: 8.8, rotation_index: 0, assigned_set_id: 3, assigned_set_number: 1, assigned_set_label: "Set 1" },
    { id: 12, name: "Roll Two", email: "r2@apex.test", roll_number: "CS002", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, graduation_year: 2027, cgpa: 8.5, rotation_index: 1, assigned_set_id: 4, assigned_set_number: 2, assigned_set_label: "Set 2" },
    { id: 13, name: "Roll Three", email: "r3@apex.test", roll_number: "CS003", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, graduation_year: 2027, cgpa: 7.9, rotation_index: 2, assigned_set_id: 5, assigned_set_number: 3, assigned_set_label: "Set 3" },
    { id: 14, name: "Roll Four", email: "r4@apex.test", roll_number: "CS004", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, graduation_year: 2027, cgpa: 9.0, rotation_index: 3, assigned_set_id: 3, assigned_set_number: 1, assigned_set_label: "Set 1" },
  ],
  rotation_summary: { "Set 1": 2, "Set 2": 1, "Set 3": 1 },
};

const resultsPayload = {
  summary: {
    total: 2,
    completed: 2,
    passed: 2,
    avg_marks: 80,
    set_breakdown: [
      { set_label: "Set 1", assigned: 1, completed: 1, avg_marks: 88 },
      { set_label: "Set 2", assigned: 1, completed: 1, avg_marks: 72 },
    ],
  },
  rows: [
    {
      id: 1,
      drive: { id: 1, slug: "apex-drive", title: "Apex B.Tech Drive" },
      round: { id: 1, round_number: 1, title: "Round 1 · Soft Skills", round_type: "soft_skills", max_marks: 100, pass_marks: 0 },
      college: { id: 1, name: "Apex Institute of Technology", short_code: "APEX" },
      student: { id: 11, name: "Roll One", email: "r1@apex.test", roll_number: "CS001", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, study_year_label: "4th year", cgpa: 8.8 },
      rotation_index: 0,
      assigned_set_number: 1,
      assigned_set_label: "Set 1",
      status: "completed",
      marks_obtained: 88,
      score_percent: 88,
      passed: true,
      started_at: "2026-12-01T10:00:00Z",
      completed_at: "2026-12-01T10:35:00Z",
    },
    {
      id: 2,
      drive: { id: 1, slug: "apex-drive", title: "Apex B.Tech Drive" },
      round: { id: 1, round_number: 1, title: "Round 1 · Soft Skills", round_type: "soft_skills", max_marks: 100, pass_marks: 0 },
      college: { id: 1, name: "Apex Institute of Technology", short_code: "APEX" },
      student: { id: 12, name: "Roll Low", email: "r2@apex.test", roll_number: "CS002", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, study_year_label: "4th year", cgpa: 7.4 },
      rotation_index: 1,
      assigned_set_number: 2,
      assigned_set_label: "Set 2",
      status: "completed",
      marks_obtained: 64,
      score_percent: 64,
      passed: true,
      started_at: "2026-12-01T10:00:00Z",
      completed_at: "2026-12-01T10:35:00Z",
    },
    {
      id: 3,
      drive: { id: 2, slug: "ended-drive", title: "Ended Past Drive" },
      round: { id: 2, round_number: 1, title: "Round 1 · Soft Skills", round_type: "soft_skills", max_marks: 100, pass_marks: 0 },
      college: { id: 1, name: "Apex Institute of Technology", short_code: "APEX" },
      student: { id: 13, name: "Blocked Expired", email: "r3@apex.test", roll_number: "CS003", department: "engineering", branch: "CSE", branch_code: "cse", study_year: 4, study_year_label: "4th year", cgpa: 8.0 },
      rotation_index: 2,
      assigned_set_number: 3,
      assigned_set_label: "Set 3",
      status: "completed",
      marks_obtained: 0,
      score_percent: 0,
      passed: false,
      is_proctoring_locked: true,
      can_resume: false,
      drive_ended: true,
      resume_disabled_reason: "This placement drive has ended.",
      violation_count: 3,
      started_at: "2026-12-01T10:00:00Z",
      completed_at: "2026-12-01T10:35:00Z",
    },
  ],
};

describe("Campus Drive Studio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockImplementation((path: string) => {
      if (path.includes("/builder-options")) return Promise.resolve(options);
      if (path.includes("/cohort-preview")) return Promise.resolve(cohortPreview);
      if (path.includes("/analytics")) {
        return Promise.resolve({
          college_id: 1,
          total_drives: 1,
          ongoing_drives: 1,
          total_candidates: 4,
          registered_candidates: 3,
          in_progress_count: 1,
          completed_count: 1,
          passed_count: 1,
          blocked_count: 1,
          avg_marks: 88,
          blocked_students: [
            {
              assignment_id: 99,
              user_id: 12,
              name: "Roll Two",
              email: "r2@apex.test",
              roll_number: "CS002",
              drive_title: "Apex B.Tech Drive",
              round_number: 1,
              round_title: "Round 1",
              assigned_set_label: "Set 2",
              branch_code: "cse",
              study_year: 4,
              violation_count: 3,
              locked_at: "2026-12-01T10:20:00Z",
            },
          ],
          branch_breakdown: [{ branch: "CSE", assigned: 4, completed: 1, passed: 1, avg_marks: 88 }],
          year_breakdown: [],
          set_breakdown: [{ set_label: "Set 1", assigned: 2, completed: 1, passed: 1, avg_marks: 88 }],
        });
      }
      if (path.includes("/results")) return Promise.resolve(resultsPayload);
      return Promise.resolve({ drives: [] });
    });
    post.mockResolvedValue({ message: "Created" });
    getFile.mockResolvedValue(new Blob(["Drive,Student\n"]));
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => "blob:mock"), writable: true });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), writable: true });
    }
  });

  it("previews Set 1 -> Set 2 -> Set 3 -> Set 1 roll rotation and schedules a drive", async () => {
    const toastFn = vi.fn();
    render(<CampusDriveStudioPanel triggerToast={toastFn} />);

    fireEvent.click(await screen.findByRole("button", { name: /Conduct New Drive/i }));

    expect(await screen.findByText("CS001")).toBeTruthy();
    expect(screen.getByText("CS004")).toBeTruthy();
    expect(screen.getAllByText("Set 1").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Set 2").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Set 3").length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByPlaceholderText(/B\.Tech 4th Year Campus Drive/i), {
      target: { value: "Apex B.Tech CSE 2026 Drive" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Schedule & Publish Drive/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/campus-drives",
        expect.objectContaining({
          title: "Apex B.Tech CSE 2026 Drive",
          college_id: 1,
          rounds: expect.arrayContaining([
            expect.objectContaining({
              round_number: 1,
              round_type: "soft_skills",
              set_distribution_mode: "roll_rotate",
              config: { question_set_ids: [3, 4, 5] },
            }),
          ]),
        })
      )
    );
  });

  it("filters results in real time by score cutoff and exports CSV with or without scores", async () => {
    const toastFn = vi.fn();
    render(<CampusDriveStudioPanel triggerToast={toastFn} />);

    fireEvent.click(await screen.findByRole("button", { name: /Results & CSV Export/i }));
    expect(await screen.findByText("Roll One")).toBeTruthy();
    expect(screen.getByText("Roll Low")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filter results by college"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Filter results by year"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Filter results by branch"), { target: { value: "cse" } });
    fireEvent.click(screen.getByRole("button", { name: /70\+ Marks/i }));

    // Real-time filtering immediately hides Roll Low (64 marks) while keeping Roll One (88 marks)
    expect(screen.getByText("Roll One")).toBeTruthy();
    expect(screen.queryByText("Roll Low")).toBeNull();

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        expect.stringMatching(/\/superadmin\/campus-drives\/results\?.*college_id=1.*study_year=4.*branch_code=cse.*min_marks=70/)
      )
    );

    fireEvent.click(screen.getByRole("button", { name: /Export CSV · With Scores \(70\+\)/i }));
    await waitFor(() =>
      expect(getFile).toHaveBeenCalledWith(
        expect.stringMatching(/\/superadmin\/campus-drives\/results\/export\?.*college_id=1.*study_year=4.*branch_code=cse.*min_marks=70.*include_scores=1/)
      )
    );

    fireEvent.click(screen.getByRole("button", { name: /Export CSV · Without Scores \(70\+\)/i }));
    await waitFor(() =>
      expect(getFile).toHaveBeenCalledWith(
        expect.stringMatching(/\/superadmin\/campus-drives\/results\/export\?.*college_id=1.*study_year=4.*branch_code=cse.*min_marks=70.*include_scores=0/)
      )
    );
  });

  it("allows scheduling Round 2 on a future date inside the same placement drive", async () => {
    get.mockImplementation((path: string) => {
      if (path.includes("/builder-options")) return Promise.resolve(options);
      if (path.includes("/cohort-preview")) return Promise.resolve(cohortPreview);
      if (path.includes("/analytics")) {
        return Promise.resolve({
          college_id: 1,
          total_drives: 1,
          ongoing_drives: 1,
          total_candidates: 4,
          registered_candidates: 4,
          in_progress_count: 0,
          completed_count: 4,
          passed_count: 0,
          blocked_count: 0,
          avg_marks: 80,
          blocked_students: [],
          branch_breakdown: [],
          year_breakdown: [],
          set_breakdown: [],
        });
      }
      if (path.includes("/results")) return Promise.resolve(resultsPayload);
      return Promise.resolve({
        drives: [
          {
            id: 1,
            slug: "apex-drive",
            title: "Apex B.Tech Drive",
            college_id: 1,
            college: { id: 1, name: "Apex Institute of Technology", short_code: "APEX", city: "Bengaluru" },
            company_name: null,
            department_codes: ["engineering"],
            branch_codes: ["cse"],
            study_years: [4],
            passing_marks: 0,
            status: "published",
            registration_required: true,
            registration_starts_at: null,
            registration_ends_at: null,
            starts_at: null,
            ends_at: null,
            enforce_sequential_rounds: true,
            description: null,
            created_at: "2026-12-01T10:00:00Z",
            candidates_count: 4,
            registered_count: 4,
            completed_count: 4,
            rounds: [
              {
                id: 1,
                round_number: 1,
                title: "Round 1 · Soft Skills Paper",
                round_type: "soft_skills",
                status: "published",
                set_distribution_mode: "roll_rotate",
                max_marks: 100,
                pass_marks: 0,
                duration_minutes: 45,
                scheduled_at: null,
                ends_at: null,
                shortlist_from_previous_round: false,
                min_previous_marks: null,
                question_set_ids: [3, 4, 5],
                assignments_count: 4,
                completed_count: 4,
                passed_count: 4,
              },
            ],
          },
        ],
      });
    });

    const toastFn = vi.fn();
    render(<CampusDriveStudioPanel triggerToast={toastFn} />);

    fireEvent.click(await screen.findByRole("button", { name: /^Add Round$/i }));
    expect(await screen.findByRole("dialog")).toBeTruthy();

    // Random selector shows 9/9 assigned across Set 1, Set 2, Set 3 (1 Easy, 1 Medium, 1 Hard each)
    expect(screen.getByText(/9\/9 assigned/i)).toBeTruthy();

    // Can also switch to Manual Selector and inspect/choose Set 1 Easy slot
    fireEvent.click(screen.getByRole("button", { name: /Manual Selector/i }));
    expect(screen.getByLabelText("Set 1 Easy question")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Schedule Round 2/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/superadmin/campus-drives/apex-drive/rounds",
        expect.objectContaining({
          round_number: 2,
          round_type: "coding",
          set_distribution_mode: "roll_rotate",
          scheduled_at: expect.any(String),
          config: expect.objectContaining({
            selection_mode: "manual",
            coding_sets: expect.arrayContaining([
              expect.objectContaining({ set_number: 1, label: "Set 1" }),
              expect.objectContaining({ set_number: 2, label: "Set 2" }),
              expect.objectContaining({ set_number: 3, label: "Set 3" }),
            ]),
          }),
        })
      )
    );
  });

  it("shows college analytics and disables Resume Test button once a drive has ended", async () => {
    const toastFn = vi.fn();
    render(<CampusDriveStudioPanel triggerToast={toastFn} />);

    expect(await screen.findByText(/Students Blocked by Proctoring/i)).toBeTruthy();
    expect(screen.getByText("CS002")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Resume Test$/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/superadmin/campus-drives/assignments/99/resume-test", {})
    );

    // Switch to Results & CSV Export -> ended drive locked student has disabled Resume Test button
    fireEvent.click(screen.getByRole("button", { name: /Results & CSV Export/i }));
    expect(await screen.findByText("Blocked Expired")).toBeTruthy();
    expect(screen.getByText("Drive Ended")).toBeTruthy();
    const disabledResumeBtn = screen.getByRole("button", { name: /^Resume Test$/i }) as HTMLButtonElement;
    expect(disabledResumeBtn.disabled).toBe(true);
  });

  it("converts studio datetime inputs as exact IST (+05:30) and rejects inverted registration windows", async () => {
    expect(istDatetimeInputToUtcIso("2026-12-08T15:22")).toBe("2026-12-08T09:52:00.000Z");
    expect(formatIstDateTime("2026-12-08T09:52:00.000Z", true)).toContain("3:22 pm IST");

    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(Date.parse("2026-12-08T09:40:00Z")); // 3:10 pm IST

    try {
      const toastFn = vi.fn();
      render(<CampusDriveStudioPanel triggerToast={toastFn} />);

      fireEvent.click(await screen.findByRole("button", { name: /Conduct New Drive/i }));
      await screen.findByText("CS001");

      fireEvent.change(screen.getByPlaceholderText(/B\.Tech 4th Year Campus Drive/i), {
        target: { value: "Mellow Vault Winter Drive" },
      });

      const regOpensInput = screen.getByLabelText(/Registration Opens At \(IST/i);
      const regEndsInput = screen.getByLabelText(/Registration Deadline \(IST/i);
      const startsInput = screen.getByLabelText(/Drive Window Starts At \(IST/i);

      // First verify inverted window (deadline before opens at) is blocked
      fireEvent.change(regOpensInput, { target: { value: "2026-12-08T15:25" } });
      fireEvent.change(regEndsInput, { target: { value: "2026-12-08T15:22" } });
      fireEvent.click(screen.getByRole("button", { name: /Schedule & Publish Drive/i }));

      expect(toastFn).toHaveBeenCalledWith(
        expect.stringMatching(/Registration Deadline \(IST\) must be after Registration Opens At/i),
        "error"
      );
      expect(post).not.toHaveBeenCalledWith("/superadmin/campus-drives", expect.anything());

      // Now set valid IST window: opens 15:15, deadline 15:22, drive starts 15:24
      fireEvent.change(regOpensInput, { target: { value: "2026-12-08T15:15" } });
      fireEvent.change(regEndsInput, { target: { value: "2026-12-08T15:22" } });
      fireEvent.change(startsInput, { target: { value: "2026-12-08T15:24" } });
      fireEvent.click(screen.getByRole("button", { name: /Schedule & Publish Drive/i }));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          "/superadmin/campus-drives",
          expect.objectContaining({
            title: "Mellow Vault Winter Drive",
            registration_starts_at: "2026-12-08T09:45:00.000Z",
            registration_ends_at: "2026-12-08T09:52:00.000Z",
            starts_at: "2026-12-08T09:54:00.000Z",
          })
        )
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
