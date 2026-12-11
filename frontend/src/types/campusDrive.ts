export interface CampusDriveCollegeOption {
  id: number;
  name: string;
  short_code: string;
  city: string | null;
  state: string | null;
  is_active: boolean;
  students_count: number;
  departments: string[];
}

export interface CampusDriveDepartmentOption {
  code: string;
  name: string;
  short: string;
}

export interface CampusDriveBranchOption {
  code: string;
  name: string;
  short: string;
  discipline_code: string;
  department_code: string;
}

export interface CampusDriveStudyYearOption {
  year: number;
  label: string;
  graduation_year: number;
}

export interface CampusDriveSoftSkillSetOption {
  id: number;
  title: string;
  slug: string;
  set_number: number | null;
  set_label: string;
  description: string | null;
  duration_minutes: number;
  questions_count: number;
  categories: Record<string, number>;
}

export interface CampusDriveProblemOption {
  id: number;
  slug: string;
  title: string;
  difficulty: string;
}

export interface CampusDriveCuratedSetOption {
  id: string;
  title: string;
  role_title: string;
  stack_key: string;
  stack_name: string;
  question_count: number;
}

export interface CampusDriveBuilderOptions {
  colleges: CampusDriveCollegeOption[];
  departments: CampusDriveDepartmentOption[];
  branches: CampusDriveBranchOption[];
  study_years: CampusDriveStudyYearOption[];
  soft_skill_sets: CampusDriveSoftSkillSetOption[];
  problems: CampusDriveProblemOption[];
  curated_interview_sets: CampusDriveCuratedSetOption[];
  mock_interview_rounds: { id: string; title: string; role_title: string; stack_name: string; question_count: number }[];
}

export interface CampusDriveCohortStudentPreview {
  id: number;
  name: string;
  email: string;
  roll_number: string | null;
  department: string | null;
  branch: string | null;
  branch_code: string | null;
  study_year: number | null;
  graduation_year: number | null;
  cgpa: number | null;
  rotation_index: number;
  assigned_set_id: number | null;
  assigned_set_number: number | null;
  assigned_set_label: string | null;
}

export interface CampusDriveCohortPreview {
  total: number;
  students: CampusDriveCohortStudentPreview[];
  rotation_summary: Record<string, number>;
}

export type CampusRoundType = "soft_skills" | "coding" | "ai_interview";
export type CampusSetDistributionMode = "roll_rotate" | "single" | "random";

export interface CodingSetConfig {
  set_number: number;
  label: string;
  easy_id: number | null;
  medium_id: number | null;
  hard_id: number | null;
  problem_ids?: number[];
}

export interface CampusDriveRoundSummary {
  id: number;
  round_number: number;
  title: string;
  round_type: CampusRoundType;
  status: string;
  set_distribution_mode: CampusSetDistributionMode;
  max_marks: number;
  pass_marks: number;
  duration_minutes: number;
  scheduled_at?: string | null;
  ends_at?: string | null;
  shortlist_from_previous_round: boolean;
  min_previous_marks: number | null;
  question_set_ids: number[];
  coding_sets?: CodingSetConfig[];
  selection_mode?: "manual" | "random";
  problem_ids?: number[];
  assignments_count: number;
  completed_count: number;
  passed_count: number;
}

export interface CampusDriveSummary {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  company_name: string | null;
  college_id: number;
  college: { id: number; name: string; short_code: string; city: string | null } | null;
  department_codes: string[];
  branch_codes: string[];
  study_years: number[];
  status: string;
  drive_ended?: boolean;
  is_active_window?: boolean;
  registration_open?: boolean;
  registration_status?: "open" | "upcoming" | "closed";
  passing_marks: number;
  enforce_round_sequence: boolean;
  starts_at: string | null;
  registration_starts_at?: string | null;
  registration_ends_at?: string | null;
  ends_at: string | null;
  published_at: string | null;
  candidates_count: number;
  registered_count?: number;
  completed_count: number;
  rounds: CampusDriveRoundSummary[];
  created_at: string | null;
}

export interface CampusDriveResultRow {
  id: number;
  drive: { id: number; slug: string; title: string };
  round: { id: number; round_number: number; title: string; round_type: CampusRoundType; max_marks: number; pass_marks: number };
  college: { id: number; name: string; short_code: string } | null;
  student: {
    id: number;
    name: string;
    email: string;
    roll_number: string | null;
    department: string | null;
    branch: string | null;
    branch_code: string | null;
    study_year: number | null;
    study_year_label: string | null;
    cgpa: number | null;
  };
  rotation_index: number;
  assigned_set_number: number | null;
  assigned_set_label: string | null;
  status: string;
  marks_obtained: number | null;
  score_percent: number | null;
  passed: boolean | null;
  is_proctoring_locked?: boolean;
  can_resume?: boolean;
  drive_ended?: boolean;
  resume_disabled_reason?: string | null;
  violation_count?: number;
  started_at: string | null;
  completed_at: string | null;
}

export interface CampusDriveBlockedStudent {
  assignment_id: number;
  user_id: number;
  name: string | null;
  email: string | null;
  roll_number: string | null;
  drive_title: string | null;
  round_number: number | null;
  round_title: string | null;
  assigned_set_label: string | null;
  branch_code: string | null;
  study_year: number | null;
  violation_count: number;
  can_resume?: boolean;
  drive_ended?: boolean;
  locked_at: string | null;
}

export interface CampusDriveCollegeAnalytics {
  college_id: number | null;
  total_drives: number;
  ongoing_drives: number;
  total_candidates: number;
  registered_candidates: number;
  in_progress_count: number;
  completed_count: number;
  passed_count: number;
  blocked_count: number;
  avg_marks: number | null;
  blocked_students: CampusDriveBlockedStudent[];
  branch_breakdown: { branch: string; assigned: number; completed: number; passed: number; avg_marks: number | null }[];
  year_breakdown: { study_year: number | null; label: string; assigned: number; completed: number; passed: number; avg_marks: number | null }[];
  set_breakdown: { set_label: string; assigned: number; completed: number; passed: number; avg_marks: number | null }[];
}

export interface CampusDriveResultsResponse {
  summary: {
    total: number;
    completed: number;
    passed: number;
    avg_marks: number | null;
    set_breakdown: { set_label: string; assigned: number; completed: number; avg_marks: number | null }[];
  };
  rows: CampusDriveResultRow[];
}

export interface StudentCampusDriveRound {
  assignment_id: number;
  round_number: number;
  title: string;
  round_type: CampusRoundType;
  max_marks: number;
  pass_marks: number;
  duration_minutes: number;
  scheduled_at?: string | null;
  ends_at?: string | null;
  window_open?: boolean;
  drive_ended?: boolean;
  can_resume?: boolean;
  assigned_set_label: string | null;
  assigned_set_number: number | null;
  status: string;
  proctoring_locked?: boolean;
  marks_obtained: number | null;
  score_percent: number | null;
  passed: boolean | null;
  locked: boolean;
  soft_skill_slug: string | null;
  contest_slug: string | null;
  interview_slug: string | null;
}

export interface StudentCampusDrive {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  company_name: string | null;
  college_name: string | null;
  department_codes?: string[];
  branch_codes?: string[];
  study_years?: number[];
  status: string;
  drive_ended?: boolean;
  drive_active?: boolean;
  passing_marks: number;
  starts_at: string | null;
  registration_starts_at?: string | null;
  registration_ends_at?: string | null;
  ends_at: string | null;
  is_registered: boolean;
  registered_at: string | null;
  registration_open: boolean;
  registration_status?: "open" | "upcoming" | "closed";
  can_participate: boolean;
  rounds: StudentCampusDriveRound[];
}
