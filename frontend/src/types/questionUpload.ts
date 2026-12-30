import type { ContestFormat } from "./liveContest";
import type { QuestionSetCategoryFilter, SoftSkillCategory, SoftSkillDifficulty } from "./softSkill";

export type ContestQuestionSource = "aptrun_bank" | "custom_upload";

export type UploadTemplateFormat = "soft_skills" | "sql";

export type UploadTemplateTrack =
  | "combined"
  | "aptitude"
  | "reasoning"
  | "english"
  | "situational"
  | "sql";

export interface QuestionUploadBatch {
  id: number;
  uuid: string;
  title: string;
  contest_format: UploadTemplateFormat;
  track: UploadTemplateTrack;
  original_filename: string;
  file_format: "xlsx" | "csv" | "txt";
  total_rows: number;
  saved_count: number;
  duplicate_count: number;
  error_count: number;
  question_ids: number[] | null;
  uploaded_by: number | null;
  college_id: number | null;
  uploader_role: string | null;
  created_at: string;
  uploader?: { id: number; name: string; role: string } | null;
  college?: { id: number; name: string; short_code: string | null } | null;
}

export interface TemplateColumnSpec {
  name: string;
  required: boolean;
  values: string;
  description: string;
}

export interface TemplateCatalogEntry {
  id: UploadTemplateFormat;
  title: string;
  contest_format: UploadTemplateFormat;
  supported_tracks: Array<{ id: UploadTemplateTrack; label: string }>;
  file_formats: string[];
  text_only_notice: string;
  columns: TemplateColumnSpec[];
  sample_row: Record<string, string>;
}

export interface TemplateCatalogResponse {
  templates: TemplateCatalogEntry[];
  coding_policy: {
    upload_supported: boolean;
    contest_format: "coding";
    message: string;
  };
}

export interface UploadPreviewRow {
  row_number: number;
  status: "valid" | "duplicate" | "error";
  error?: string;
  preview: {
    category?: SoftSkillCategory | string;
    difficulty?: SoftSkillDifficulty | string;
    question_text?: string;
    options?: string[];
    correct_index?: number | null;
    explanation?: string | null;
    title?: string;
    description?: string;
    tags?: string[];
    sample_columns?: string[];
    sample_row_count?: number;
    test_case_count?: number;
  };
}

export interface QuestionUploadPreviewResponse {
  contest_format: UploadTemplateFormat;
  track: UploadTemplateTrack;
  filename: string;
  file_format: string;
  total_rows: number;
  valid_count: number;
  duplicate_count: number;
  error_count: number;
  errors: Array<{ row: number; message: string }>;
  rows: UploadPreviewRow[];
}

export interface QuestionUploadCommitResponse {
  batch: QuestionUploadBatch;
  saved_count: number;
  duplicate_count: number;
  error_count: number;
  errors: Array<{ row: number; message: string }>;
  questions: Array<Record<string, unknown>>;
}

export function resolveUploadTemplateParams(
  contestFormat: ContestFormat,
  softSkillTrack: QuestionSetCategoryFilter
): { format: UploadTemplateFormat; track: UploadTemplateTrack } | null {
  if (contestFormat === "coding") return null;
  if (contestFormat === "sql" || contestFormat === "coding_sql") {
    return { format: "sql", track: "sql" };
  }
  const track: UploadTemplateTrack =
    softSkillTrack === "all" || softSkillTrack === "combined" ? "combined" : softSkillTrack;
  return { format: "soft_skills", track };
}
