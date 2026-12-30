import type { ContestFormat } from "./liveContest";

export interface TpoContestSummaryRow {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  contest_format?: ContestFormat;
  start_at: string | null;
  end_at: string | null;
  status: "draft" | "published" | "cancelled";
  phase: "draft" | "scheduled" | "live" | "ended" | "finalized" | "cancelled";
  finalized_at: string | null;
  last_report_exported_at: string | null;
  branch_audience?: Record<string, unknown> | null;
  problem_count: number;
  total_points: number;
  registered_count: number;
  appeared_count: number;
  solved_any_count: number;
  avg_score: number;
  avg_score_pct: number;
  highest_score: number;
  total_submissions: number;
  accepted_submissions: number;
  flagged_count: number;
  locked_count: number;
}

export interface TpoContestsOverviewResponse {
  college: { id: number; name: string; city: string | null; state: string | null } | null;
  overall: {
    total_contests: number;
    live_contests: number;
    completed_contests: number;
    total_registrations: number;
    total_appeared: number;
    total_submissions: number;
    overall_avg_score_pct: number;
    flagged_sessions: number;
  };
  contests: TpoContestSummaryRow[];
}

export interface TpoContestReportProblem {
  contest_problem_id: number;
  problem_id: number;
  label: string;
  title: string;
  slug: string;
  difficulty: string;
  problem_type: "coding" | "sql" | string;
  points: number;
  attempted_users: number;
  solved_users: number;
  total_submissions: number;
  accepted_submissions: number;
  solve_rate_pct: number;
  acceptance_rate_pct: number;
}

export interface TpoContestProblemCell {
  contest_problem_id: number;
  label: string;
  status: "solved" | "attempted" | "not_attempted";
  points_awarded: number;
  max_points: number;
  attempts: number;
  language: string | null;
  solved_at: string | null;
  last_submitted_at: string | null;
}

export interface TpoContestReportParticipant {
  participant_id: number;
  user_id: number;
  name: string;
  email: string;
  roll_number: string | null;
  branch: string | null;
  branch_code: string | null;
  department: string | null;
  section: string | null;
  study_year: number | null;
  cgpa: string | null;
  registered_at: string | null;
  score: number;
  total_points: number;
  score_pct: number;
  penalty_minutes: number;
  rank: number;
  is_provisional_rank: boolean;
  solved_count: number;
  attempted_count: number;
  total_submissions: number;
  attendance_status: "submitted" | "in_progress" | "not_started";
  proctoring: {
    session_id: number | null;
    status: "clean" | "flagged" | "locked" | "completed" | "not_started";
    raw_status: string | null;
    violation_count: number;
    consented_at: string | null;
    locked_at: string | null;
    risk_level: string | null;
    risk_score: number | null;
  };
  problem_results: TpoContestProblemCell[];
}

export interface TpoContestReportGroup {
  label: string;
  participants_count: number;
  appeared_count: number;
  solved_any_count: number;
  locked_count: number;
  avg_score: number;
  avg_score_pct: number;
  highest_score: number;
}

export interface TpoContestAbsentStudent {
  user_id: number;
  name: string;
  email: string;
  roll_number: string | null;
  branch: string | null;
  section: string | null;
  study_year: number | null;
  status: string;
}

export interface TpoContestDetailedReport {
  college: { id: number; name: string; city: string | null; state: string | null } | null;
  contest: {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    contest_format?: ContestFormat;
    start_at: string | null;
    end_at: string | null;
    status: string;
    phase: string;
    finalized_at: string | null;
    is_finalized: boolean;
    last_report_exported_at: string | null;
    branch_audience?: Record<string, unknown> | null;
    problem_count: number;
    total_points: number;
  };
  summary: {
    eligible_students_count: number;
    registered_count: number;
    appeared_count: number;
    not_started_count: number;
    not_registered_count: number;
    turnout_pct: number;
    solved_any_count: number;
    full_score_count: number;
    avg_score: number;
    avg_score_pct: number;
    median_score: number;
    highest_score: number;
    total_submissions: number;
    accepted_submissions: number;
    proctoring_clean_count: number;
    proctoring_flagged_count: number;
    proctoring_locked_count: number;
  };
  problems: TpoContestReportProblem[];
  branch_breakdown: TpoContestReportGroup[];
  section_breakdown: TpoContestReportGroup[];
  participants: TpoContestReportParticipant[];
  absent_students: TpoContestAbsentStudent[];
}
