/** `practice` = built by the student themselves in the Practice interview studio; only they ever see it. */
export type InterviewType = "general" | "company" | "tpo_mock" | "company_hiring" | "practice";
export type InterviewStatus = "draft" | "published" | "cancelled";
export type InterviewSessionStatus = "invited" | "in_progress" | "completed";
export type QuestionCategory = "technical" | "behavioral" | "hr" | "situational" | "aptitude";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type QuestionDifficultyFilter = QuestionDifficulty | "mixed";

export interface BankQuestion {
  id: number;
  question_text: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  expected_duration_seconds: number;
  tags: string[] | null;
  discipline?: string | null;
  notes_for_reviewer?: string | null;
}

export interface MockInterviewBlueprint {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  role_title: string;
  tech_stack: string[];
  difficulty: QuestionDifficultyFilter;
  categories: QuestionCategory[];
  question_count: number;
  duration_seconds: number;
  discipline: string | null;
  prompt_hint: string | null;
}

export interface DisciplineOption {
  key: string;
  label: string;
}

export interface AttachedInterviewQuestion {
  id: number;
  interview_id: number;
  interview_question_bank_id: number;
  display_order: number;
  question_bank: BankQuestion;
}

export interface InterviewSummary {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  status: InterviewStatus;
  interview_type: InterviewType;
  is_mock: boolean;
  company_id: number | null;
  placement_drive_id: number | null;
  owning_college_id: number | null;
  owning_company_id: number | null;
  /** Which branches this is for; null = everyone. */
  branch_audience?: { disciplines?: string[]; branches?: string[] } | null;
  target_role?: string | null;
  tech_stack?: string[] | null;
  difficulty_level?: QuestionDifficultyFilter | null;
  discipline?: string | null;
  sessions_count?: number;
  /** College mock interviews: the window students may start it in (null = no window), and the audience beyond branch. */
  opens_at?: string | null;
  closes_at?: string | null;
  qualifying_score_percent?: string | number | null;
  audience_filter?: { years: number[]; sections: string[]; student_ids: number[] } | null;
  schedule_state?: "unscheduled" | "upcoming" | "open" | "closed";
  audience_label?: string;
  audience_size?: number | null;
  completed_count?: number;
  in_progress_count?: number;
  average_score?: number | null;
  question_count?: number;
  announced_at?: string | null;
  placement_drive?: { id: number; title: string; role_title: string } | null;
  company?: { id: number; name: string; logo: string | null } | null;
}

export interface StudentInterviewSummary {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  interview_type: InterviewType;
  is_mock: boolean;
  company: { id: number; name: string; logo: string | null } | null;
  question_count: number;
  /** Sum of each question's expected_duration_seconds plus a flat prep allowance — null if the interview has no questions yet. */
  estimated_total_seconds: number | null;
  my_session_status: InterviewSessionStatus | null;
  forfeited?: boolean;
  /** The college's window for this interview (all null/"unscheduled" = none): students cannot start before it opens or after it closes. */
  opens_at?: string | null;
  closes_at?: string | null;
  schedule_state?: "unscheduled" | "upcoming" | "open" | "closed";
  /** Made for the student's branch (not merely open to it); these are listed first. Absent from an older API. */
  for_your_branch?: boolean;
  /** A Vault AI Interview qualification set: sat in the Vault AI Interview's own pages, never in the Mock AI Interview's. Absent from an older API. */
  is_qualification?: boolean;
  /** Whether this is a study set (no AI scoring / no dual-camera requirement). */
  study?: boolean;
  /** Whether this interview requires dual-camera (front webcam + back-side phone QR) proctoring. */
  dual_camera_required?: boolean;
  /** Where a qualification set sits in the student's series; null for every other interview. */
  qualification?: { stack_key: string | null; role_key: string | null; series_number: number | null; set_number: number | null } | null;
  /** The interviewer's real voice can be heard before starting (the line it opens with); null/absent when only the browser voice is available. */
  voice_preview?: { text: string } | null;
}

export interface InterviewProctoringSummary {
  id: number;
  status: "active" | "locked" | "completed";
  violation_count: number;
  locked_at: string | null;
  violations?: {
    id: number;
    type: string;
    counted_toward_lock: boolean;
    occurred_at: string;
  }[];
}

export interface InterviewSessionRow {
  id: number;
  interview_id: number;
  user_id: number;
  status: InterviewSessionStatus;
  invited_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  current_question_order: number;
  user: { id: number; name: string; email: string };
  proctoring_session?: InterviewProctoringSummary | null;
  /** Only ever set for a track-round session — see InterviewTrackAdvancementService. */
  composite_score_percent?: number | null;
  reviewed_at?: string | null;
  advanced?: boolean;
  /** Set once ScoreInterviewSessionJob has scored this session — distinct from reviewed_at (a human's own pass). */
  ai_scored_at?: string | null;
  /** Present only on the single-session responses() payload — the round's own qualifying_score_percent, so the UI can tell "passed" from merely "reviewed". */
  interview?: { id: number; qualifying_score_percent: number | null };
}

export const VIOLATION_TYPE_LABEL: Record<string, string> = {
  fullscreen_exit: "Exited fullscreen",
  tab_switch: "Switched tab or window",
  devtools_detected: "Developer tools opened",
  paste_attempt: "Attempted to paste",
  window_blur: "Window lost focus",
  context_menu_blocked: "Right-click blocked",
  tab_close_attempt: "Attempted to close or navigate away",
};

export interface InterviewResponseRow {
  id: number;
  interview_session_id: number;
  interview_question_id: number;
  transcript_text: string | null;
  audio_path: string | null;
  audio_duration_seconds: number | null;
  answered_at: string | null;
  interview_question: {
    id: number;
    display_order: number;
    question_bank: { id: number; question_text: string; category: QuestionCategory; difficulty: QuestionDifficulty };
  };
  /** A reviewer's (or Gemini's — see ai_scored) 0-100 score against the round's rubric, populated for every interview now, not only track rounds. */
  score?: number | null;
  review_notes?: string | null;
  scored_at?: string | null;
  /** True if `score`/`review_notes` were written by ScoreInterviewSessionJob and never since edited by a human. */
  ai_scored?: boolean;
}

export interface TakeQuestionPayload {
  interview_question_id: number;
  order: number;
  total: number;
  question_text: string;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  expected_duration_seconds: number;
  /** A question that is asked of a picture (a Rule of the Road card): the picture's address on this site. Absent or null for every other question. */
  image?: string | null;
}

/** Whether the interviewer has a real (neural) voice on the server, and the fixed lines it says besides questions — the text a candidate also reads. */
export interface InterviewSpeechInfo {
  enabled: boolean;
  lines: Record<string, string>;
}

/** How much of the model answer an answer covered: red below 30%, yellow 30-69%, green 70% and over (the server decides; see config/answer_match.php). */
export type MatchBand = "red" | "yellow" | "green";

/** One key point of the model answer: `text` is exactly as written (with its trailing space), `status` is what the answer did with it. */
export interface StudyAnswerSegment {
  text: string;
  status: "covered" | "partial" | "missed";
}

/**
 * Study mode (the Merchant Navy sets): what the student is shown after each answer, with no AI involved - their answer compared with the
 * model answer by plain text matching. See backend StudyFeedbackService / AnswerMatcher.
 */
export interface StudyFeedback {
  method: "text_match";
  match_percent: number;
  band: MatchBand;
  label: string;
  points: { covered: number; partial: number; missed: number; total: number };
  /** The model answer, whole. */
  reference_answer: string;
  /** The model answer in its key points, each marked covered / partial / missed. */
  segments: StudyAnswerSegment[];
  /** What the answer left out, most important first, for the one-line summary. */
  missed: string[];
  /** The model answer has a figure still to be checked, or was written by AptRun and not yet reviewed. */
  unverified: boolean;
}

export interface StartInterviewResponse {
  session: { id: number; status: InterviewSessionStatus; current_question_order: number };
  total_questions: number;
  answered_count: number;
  complete: boolean;
  question: TakeQuestionPayload | null;
  /** All interview questions preloaded upfront on the proctoring lobby screen for zero-lag transitions. */
  questions?: TakeQuestionPayload[];
  speech?: InterviewSpeechInfo;
  /** Whether this interview requires dual-camera (front webcam + back-side phone QR) proctoring. */
  dual_camera_required?: boolean;
  /** A study interview: not scored by AI; after each answer the model answer and the match are shown. */
  study?: boolean;
}

export interface AnswerInterviewResponse {
  complete: boolean;
  next_question?: TakeQuestionPayload;
  /** Study interviews only: the match for the answer just given. */
  feedback?: StudyFeedback;
}

export type InterviewResultStatus = "scoring" | "scored" | "needs_human_review" | "pending_review";

export interface InterviewResultQuestion {
  question_text: string;
  category: QuestionCategory;
  /** The picture the question was asked of (a Rule of the Road card), if it had one. */
  image?: string | null;
  /** The candidate's own answer, in full — what they actually said/typed. */
  transcript_text: string;
  has_audio: boolean;
  /** Needed to fetch the audio recording — GET /interviews/{slug}/responses/{response_id}/audio. */
  response_id: number;
  score: number;
  feedback: string;
  /** Study interviews only: the model answer and how this answer matched it (null for every other interview). */
  study?: StudyFeedback | null;
}

/** GET /interviews/{interview}/result — polled by the completion screen right after a candidate finishes. See ScoreInterviewSessionJob on the backend. */
export interface InterviewResult {
  /** A study set only: where this sitting stands among the student's sittings of the set, and what to download the report with. */
  attempt?: StudyAttemptStanding | null;
  status: InterviewResultStatus;
  hide_score?: boolean;
  answers_saved?: boolean;
  answers_count?: number;
  composite_score_percent: number | null;
  /** Only ever non-null for a track round — a standalone interview has no pass/fail concept. */
  passed: boolean | null;
  /** A Vault AI Interview qualification set: it counts toward the series average and is scored once. */
  is_qualification?: boolean;
  /** Whether the server will let the student sit this interview again (never for a track round or a scored qualification set). */
  reattemptable?: boolean;
  /** A study interview: its "score" is the average match with the model answers, and every question carries its model answer. */
  study?: boolean;
  responses: InterviewResultQuestion[];
}

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  technical: "Technical",
  behavioral: "Behavioral",
  hr: "HR",
  situational: "Situational",
  aptitude: "Aptitude",
};

export const CATEGORY_COLORS: Record<QuestionCategory, string> = {
  technical: "bg-accent-primary/10 text-accent-primary border-accent-primary/25",
  behavioral: "bg-emerald-500/10 text-emerald-500 border-emerald-500/25",
  hr: "bg-amber-500/10 text-amber-500 border-amber-500/25",
  situational: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  aptitude: "bg-sky-500/10 text-sky-400 border-sky-500/25",
};

export const DIFFICULTY_COLORS: Record<QuestionDifficulty, string> = {
  easy: "bg-status-success/15 text-status-success",
  medium: "bg-status-warning/15 text-status-warning",
  hard: "bg-status-danger/15 text-status-danger",
};

/** Where one finished study sitting stands among the student's sittings of the same set (the Merchant Navy score history). */
export interface StudyAttemptStanding {
  id: number;
  /** Which sitting of this set it was: 1 for the first. */
  number: number;
  attempts: number;
  previous_score: number | null;
  /** This score minus the previous one; null on a first sitting. */
  delta: number | null;
  best_score: number;
  /** Beat every earlier sitting of the set (never announced for a first sitting). */
  is_personal_best: boolean;
  history: StudyScorePoint[];
}

export interface StudyScorePoint {
  id: number;
  score: number;
  completed_at: string | null;
  /** The student left before the end: the score is the average of what they did answer. */
  partial: boolean;
  answered: number;
  total: number;
  duration_seconds: number | null;
}
