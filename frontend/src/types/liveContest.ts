// Mirrors the JSON shapes returned by ContestController/ContestSubmissionController/AdminContestController
// — the REAL, backend-backed rated-contest engine (see backend/app/Models/Contest.php).
// Named distinctly from types/contest.ts, which already holds unrelated
// illustrative types for the logged-out landing page's marketing preview
// (components/contests/ContestPreview.tsx) — not the same feature.

import type { ProblemDetail } from "./problem";

export type ContestFormat = "coding" | "sql" | "coding_sql" | "soft_skills";

export interface ContestSoftSkillSummary {
  id: number;
  slug: string;
  duration_minutes: number;
  pass_percentage: number | null;
  max_attempts: number | null;
  question_count: number;
  in_progress_session_id?: number | null;
  completed_session_ids?: number[];
  attempts_taken?: number;
  best_score_percent?: number | null;
  passed?: boolean;
  can_attempt?: boolean;
}

export interface ContestSummary {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  start_at: string;
  end_at: string;
  is_rated: boolean;
  has_started: boolean;
  has_ended: boolean;
  is_finalized: boolean;
  is_registered: boolean;
  problem_count: number;
  total_points: number;
  contest_type: "general" | "daily" | "company" | "tpo_mock" | "college_assessment";
  contest_format?: ContestFormat;
  soft_skill_assessment?: ContestSoftSkillSummary | null;
  is_placement_drive?: boolean;
  dual_camera_required?: boolean;
  /** Daily Challenge editions only: when sign-up opens (15 h before) and closes (1 min before); null for every other contest. */
  registration: { state: "not_open" | "open" | "closed"; opens_at: string; closes_at: string } | null;
  company: { id: number; name: string; logo: string | null } | null;
}

export interface LiveContestProblemRef {
  id: number;
  points: number;
  solved?: boolean;
  problem: {
    id: number;
    slug: string;
    title: string;
    difficulty: string;
    problem_type?: "coding" | "sql";
  };
}

export interface LiveContestProblemDetailItem {
  id: number;
  points: number;
  solved?: boolean;
  problem: ProblemDetail;
}

export interface ContestDetail extends ContestSummary {
  problems?: LiveContestProblemRef[];
  problem_details?: LiveContestProblemDetailItem[];
}

export interface ContestLeaderboardRow {
  rank: number;
  user: { id: number; name: string; handle: string };
  score: number;
  penalty_minutes: number;
  rating_before: number | null;
  rating_after: number | null;
}

export interface ContestLeaderboard {
  is_finalized: boolean;
  leaderboard: ContestLeaderboardRow[];
}

export interface ContestProblemDetail {
  problem: ProblemDetail;
  points: number;
}
