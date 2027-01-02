<?php

namespace App\Services\QuestionUpload;

use App\Models\ActivityLog;
use App\Models\College;
use App\Models\Problem;
use App\Models\QuestionUploadBatch;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillQuestion;
use App\Models\Submission;
use App\Models\User;
use App\Services\JudgeService;
use App\Services\ProblemAuthoringService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Plain-text template generation, dry-run validation, and permanent DB storage
 * for Contest & Mock Contest question uploads (Soft Skills / Aptitude /
 * Reasoning / English / Situational MCQs and SQL problems).
 *
 * Coding (DSA) questions are intentionally excluded — they require function-
 * signature harnesses and multi-language judge test suites from the AptRun Bank.
 */
class ContestQuestionTemplateService
{
    public const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

    public const MAX_MCQ_ROWS = 1000;

    public const MAX_SQL_ROWS = 100;

    public function __construct(
        private readonly ProblemAuthoringService $problemAuthoring,
        private readonly JudgeService $judge,
    ) {}

    /**
     * Structured guide explaining which template corresponds to which contest
     * format / track. Returned to both TPO and SuperAdmin UIs.
     *
     * @return array<string, mixed>
     */
    public function templateCatalog(): array
    {
        return [
            'templates' => [
                [
                    'id' => 'soft_skills',
                    'title' => 'MCQ Template (Soft Skills, Aptitude, Reasoning, Verbal & Situational)',
                    'contest_format' => QuestionUploadBatch::FORMAT_SOFT_SKILLS,
                    'supported_tracks' => [
                        ['id' => 'combined', 'label' => 'Combined Paper (All Categories)'],
                        ['id' => 'aptitude', 'label' => 'Quantitative Aptitude Only'],
                        ['id' => 'reasoning', 'label' => 'Logical Reasoning Only'],
                        ['id' => 'english', 'label' => 'Verbal / English Only'],
                        ['id' => 'situational', 'label' => 'Situational Judgment Only'],
                    ],
                    'file_formats' => ['xlsx', 'csv', 'txt'],
                    'text_only_notice' => 'All questions, options, and explanations must be UTF-8 plain text (no images, HTML tags, or embedded scripts).',
                    'columns' => [
                        ['name' => 'category', 'required' => true, 'values' => 'aptitude | reasoning | english | situational', 'description' => 'Question topic category'],
                        ['name' => 'difficulty', 'required' => true, 'values' => 'easy | medium | hard', 'description' => 'Difficulty level'],
                        ['name' => 'question_text', 'required' => true, 'values' => 'Plain text (8–4000 chars)', 'description' => 'Question stem shown on student exam screen'],
                        ['name' => 'option_a', 'required' => true, 'values' => 'Plain text', 'description' => 'Choice A'],
                        ['name' => 'option_b', 'required' => true, 'values' => 'Plain text', 'description' => 'Choice B'],
                        ['name' => 'option_c', 'required' => true, 'values' => 'Plain text', 'description' => 'Choice C'],
                        ['name' => 'option_d', 'required' => true, 'values' => 'Plain text', 'description' => 'Choice D'],
                        ['name' => 'correct_option', 'required' => true, 'values' => 'A | B | C | D', 'description' => 'Correct option letter (or 1–4)'],
                        ['name' => 'explanation', 'required' => false, 'values' => 'Plain text', 'description' => 'Solution note shown after test submission'],
                    ],
                    'sample_row' => $this->sampleMcqRow(QuestionUploadBatch::TRACK_APTITUDE),
                ],
                [
                    'id' => 'sql',
                    'title' => 'SQL Query Problem Template',
                    'contest_format' => QuestionUploadBatch::FORMAT_SQL,
                    'supported_tracks' => [
                        ['id' => 'sql', 'label' => 'SQL Queries (Standalone or SQL part of Coding + SQL)'],
                    ],
                    'file_formats' => ['xlsx', 'csv', 'txt'],
                    'text_only_notice' => 'Provide plain-text SQL schema, seed datasets, and reference SELECT query. Every row is verified in the AptRun SQL sandbox before saving.',
                    'columns' => [
                        ['name' => 'title', 'required' => true, 'values' => 'Plain text (3–255 chars)', 'description' => 'Problem title shown to students'],
                        ['name' => 'difficulty', 'required' => true, 'values' => 'easy | medium | hard', 'description' => 'Difficulty level'],
                        ['name' => 'description', 'required' => true, 'values' => 'Plain text', 'description' => 'Problem prompt & output requirements'],
                        ['name' => 'sql_schema', 'required' => true, 'values' => 'CREATE TABLE ...;', 'description' => 'DDL statements for the tables'],
                        ['name' => 'seed_sql_1', 'required' => true, 'values' => 'INSERT INTO ...;', 'description' => 'Sample visible test dataset'],
                        ['name' => 'seed_sql_2', 'required' => true, 'values' => 'INSERT INTO ...;', 'description' => 'Hidden evaluation dataset'],
                        ['name' => 'reference_sql', 'required' => true, 'values' => 'SELECT ...;', 'description' => 'Ground-truth query used to verify & grade'],
                        ['name' => 'starter_query', 'required' => false, 'values' => 'SQL comment/SELECT', 'description' => 'Initial code shown in student editor'],
                        ['name' => 'order_sensitive', 'required' => false, 'values' => 'no | yes', 'description' => 'Whether row order matters when grading'],
                        ['name' => 'tags', 'required' => false, 'values' => 'SQL, Joins, GROUP BY', 'description' => 'Comma-separated topic tags'],
                        ['name' => 'hints', 'required' => false, 'values' => 'Hint 1 | Hint 2', 'description' => 'Pipe-separated hints'],
                    ],
                    'sample_row' => $this->sampleSqlRow(),
                ],
            ],
            'coding_policy' => [
                'upload_supported' => false,
                'contest_format' => 'coding',
                'message' => 'Coding (DSA) questions require multi-language function signatures and 10-case judge harnesses, so template upload is disabled for Coding. Please select Coding questions from the AptRun Question Bank.',
            ],
        ];
    }

    /**
     * Generates a ready-to-edit .xlsx or .csv template for the requested format & track.
     *
     * @return array{content: string, content_type: string, filename: string}
     */
    public function generateTemplate(string $format, string $track, string $fileType = 'xlsx'): array
    {
        $format = $format === QuestionUploadBatch::FORMAT_SQL ? QuestionUploadBatch::FORMAT_SQL : QuestionUploadBatch::FORMAT_SOFT_SKILLS;
        $track = in_array($track, QuestionUploadBatch::TRACKS, true) ? $track : ($format === QuestionUploadBatch::FORMAT_SQL ? QuestionUploadBatch::TRACK_SQL : QuestionUploadBatch::TRACK_COMBINED);
        $fileType = strtolower($fileType) === 'csv' ? 'csv' : 'xlsx';

        $safeTrack = preg_replace('/[^a-z0-9_-]/', '-', $track) ?: $format;
        $filename = "aptrun-{$format}-{$safeTrack}-template.{$fileType}";

        if ($format === QuestionUploadBatch::FORMAT_SQL) {
            $headers = [
                'title',
                'difficulty',
                'description',
                'sql_schema',
                'seed_sql_1',
                'seed_sql_2',
                'reference_sql',
                'starter_query',
                'order_sensitive',
                'tags',
                'hints',
            ];
            $sample = array_values($this->sampleSqlRow());
        } else {
            $headers = [
                'category',
                'difficulty',
                'question_text',
                'option_a',
                'option_b',
                'option_c',
                'option_d',
                'correct_option',
                'explanation',
            ];
            $sampleCategory = $track === QuestionUploadBatch::TRACK_COMBINED ? QuestionUploadBatch::TRACK_APTITUDE : $track;
            $sample = array_values($this->sampleMcqRow($sampleCategory));
        }

        if ($fileType === 'csv') {
            $out = fopen('php://temp', 'r+');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers);
            fputcsv($out, $sample);
            rewind($out);
            $csv = (string) stream_get_contents($out);
            fclose($out);

            return [
                'content' => $csv,
                'content_type' => 'text/csv; charset=UTF-8',
                'filename' => $filename,
            ];
        }

        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Questions');
        $sheet->fromArray($headers, null, 'A1');
        $sheet->fromArray($sample, null, 'A2');

        $lastCol = $format === QuestionUploadBatch::FORMAT_SQL ? 'K' : 'I';
        $sheet->getStyle("A1:{$lastCol}1")->getFont()->setBold(true);
        $sheet->freezePane('A2');

        if ($format === QuestionUploadBatch::FORMAT_SQL) {
            foreach (['A' => 28, 'B' => 12, 'C' => 45, 'D' => 45, 'E' => 45, 'F' => 45, 'G' => 45, 'H' => 30, 'I' => 16, 'J' => 24, 'K' => 30] as $col => $w) {
                $sheet->getColumnDimension($col)->setWidth($w);
            }
            $sheet->getStyle('C2:K200')->getAlignment()->setWrapText(true);
            $this->dropdown($sheet, 'B2:B200', '"easy,medium,hard"');
            $this->dropdown($sheet, 'I2:I200', '"no,yes"');
        } else {
            foreach (['A' => 15, 'B' => 12, 'C' => 56, 'D' => 24, 'E' => 24, 'F' => 24, 'G' => 24, 'H' => 15, 'I' => 40] as $col => $w) {
                $sheet->getColumnDimension($col)->setWidth($w);
            }
            $sheet->getStyle('C2:I1001')->getAlignment()->setWrapText(true);
            $this->dropdown($sheet, 'A2:A1001', '"aptitude,reasoning,english,situational"');
            $this->dropdown($sheet, 'B2:B1001', '"easy,medium,hard"');
            $this->dropdown($sheet, 'H2:H1001', '"A,B,C,D"');
        }

        $guide = new Worksheet($book, 'Guide');
        $book->addSheet($guide);
        $guide->fromArray(['Column', 'Required', 'Allowed Values & Plain-Text Rules'], null, 'A1');
        $guide->getStyle('A1:C1')->getFont()->setBold(true);
        $guide->getColumnDimension('A')->setWidth(20);
        $guide->getColumnDimension('B')->setWidth(12);
        $guide->getColumnDimension('C')->setWidth(80);

        $tplSpec = collect($this->templateCatalog()['templates'])->firstWhere('id', $format);
        $rowIdx = 2;
        foreach ($tplSpec['columns'] ?? [] as $colSpec) {
            $guide->fromArray([
                $colSpec['name'],
                $colSpec['required'] ? 'YES' : 'Optional',
                "{$colSpec['values']} — {$colSpec['description']}",
            ], null, "A{$rowIdx}");
            $rowIdx++;
        }
        $guide->fromArray(['TEXT ONLY RULE', 'IMPORTANT', $tplSpec['text_only_notice'] ?? 'Plain text only.'], null, "A{$rowIdx}");
        $guide->getStyle("A2:C{$rowIdx}")->getAlignment()->setWrapText(true);

        $writer = new Xlsx($book);
        ob_start();
        $writer->save('php://output');
        $binary = (string) ob_get_clean();

        return [
            'content' => $binary,
            'content_type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'filename' => $filename,
        ];
    }

    /**
     * Parses and validates an uploaded file without writing anything to the DB.
     *
     * @return array<string, mixed>
     */
    public function preview(UploadedFile $file, string $format, string $track): array
    {
        $parsed = $this->parseAndValidate($file, $format, $track);

        return [
            'contest_format' => $parsed['contest_format'],
            'track' => $parsed['track'],
            'filename' => $file->getClientOriginalName(),
            'file_format' => $parsed['file_format'],
            'total_rows' => $parsed['total_rows'],
            'valid_count' => count($parsed['valid_rows']),
            'duplicate_count' => $parsed['duplicate_count'],
            'error_count' => count($parsed['errors']),
            'errors' => $parsed['errors'],
            'rows' => $parsed['preview_rows'],
        ];
    }

    /**
     * Parses, validates, and permanently persists valid questions into the AptRun
     * database (`soft_skill_questions` or `problems` + `problem_test_cases`) plus
     * creates a `QuestionUploadBatch` audit record.
     *
     * @return array<string, mixed>
     */
    public function commit(User $actor, UploadedFile $file, string $format, string $track, ?string $batchTitle = null): array
    {
        $parsed = $this->parseAndValidate($file, $format, $track);
        $validRows = $parsed['valid_rows'];

        if ($validRows === []) {
            throw ValidationException::withMessages([
                'file' => ['No new valid questions found to save. Check the row errors or duplicates below.'],
            ]);
        }

        $cleanTitle = $this->cleanPlainText(
            $batchTitle ?: pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
            allowNewlines: false
        );
        if ($cleanTitle === '') {
            $cleanTitle = strtoupper($parsed['track']).' Upload '.now()->format('d M Y H:i');
        }
        $cleanTitle = mb_substr($cleanTitle, 0, 200);

        $collegeId = $actor->isCollegeTpo() ? $actor->college_id : null;

        if ($parsed['contest_format'] === QuestionUploadBatch::FORMAT_SQL) {
            return $this->commitSqlRows($actor, $collegeId, $file, $parsed, $cleanTitle);
        }

        return $this->commitMcqRows($actor, $collegeId, $file, $parsed, $cleanTitle);
    }

    /**
     * @return array<string, mixed>
     */
    private function commitMcqRows(User $actor, ?int $collegeId, UploadedFile $file, array $parsed, string $cleanTitle): array
    {
        $hasProvenance = Schema::hasColumn('soft_skill_questions', 'source_origin')
            && Schema::hasColumn('soft_skill_questions', 'upload_batch_id');
        $hasCollegeCol = Schema::hasColumn('soft_skill_questions', 'created_by_college_id');
        $hasSetBatchCol = Schema::hasColumn('soft_skill_assessments', 'upload_batch_id');
        $college = $collegeId ? College::find($collegeId) : null;
        $attribution = QuestionUploadBatch::formatAttribution($college, $actor, $actor->role);

        [$batch, $savedQuestions, $questionSet] = DB::transaction(function () use ($actor, $collegeId, $file, $parsed, $cleanTitle, $hasProvenance, $hasCollegeCol, $hasSetBatchCol, $attribution) {
            $batch = QuestionUploadBatch::create([
                'title' => $cleanTitle,
                'contest_format' => QuestionUploadBatch::FORMAT_SOFT_SKILLS,
                'track' => $parsed['track'],
                'original_filename' => $file->getClientOriginalName(),
                'file_format' => $parsed['file_format'],
                'total_rows' => $parsed['total_rows'],
                'saved_count' => 0,
                'duplicate_count' => $parsed['duplicate_count'],
                'error_count' => count($parsed['errors']),
                'question_ids' => [],
                'uploaded_by' => $actor->id,
                'college_id' => $collegeId,
                'uploader_role' => $actor->role,
            ]);

            $saved = [];
            $savedIds = [];

            foreach ($parsed['valid_rows'] as $row) {
                $attrs = [
                    'category' => $row['category'],
                    'difficulty' => $row['difficulty'],
                    'question_text' => $row['question_text'],
                    'options' => $row['options'],
                    'correct_index' => $row['correct_index'],
                    'explanation' => $row['explanation'],
                    'is_active' => true,
                    'created_by' => $actor->id,
                ];

                if ($hasProvenance) {
                    $attrs['source_origin'] = SoftSkillQuestion::SOURCE_TEMPLATE_UPLOAD;
                    $attrs['upload_batch_id'] = $batch->id;
                }
                if ($hasCollegeCol) {
                    $attrs['created_by_college_id'] = $collegeId;
                }

                $q = SoftSkillQuestion::create($attrs);
                $saved[] = $q;
                $savedIds[] = $q->id;
            }

            $batch->update([
                'saved_count' => count($savedIds),
                'question_ids' => $savedIds,
            ]);

            // Auto-publish a reusable Question Set in the shared AptRun library so
            // TPO/staff uploads immediately grow the Question Sets catalog with
            // clear "Uploaded by <College> · TPO: <Name>" attribution.
            $setCategory = in_array($parsed['track'], SoftSkillAssessment::SET_CATEGORIES, true)
                ? $parsed['track']
                : SoftSkillAssessment::SET_CATEGORY_COMBINED;

            $setAttrs = [
                'title' => $cleanTitle,
                'slug' => SoftSkillAssessment::uniqueSlug($cleanTitle),
                'description' => $attribution['label'] ?? 'Uploaded via Question Upload Studio',
                'status' => SoftSkillAssessment::STATUS_PUBLISHED,
                'assessment_type' => SoftSkillAssessment::TYPE_GENERAL,
                'is_question_set' => true,
                'question_set_number' => null,
                'set_category' => $setCategory,
                'owning_college_id' => null,
                'owning_company_id' => null,
                'duration_minutes' => max(10, min(180, count($savedIds) * 2)),
                'pass_percentage' => 60,
                'max_attempts' => null,
                'created_by' => $actor->id,
            ];
            if ($hasSetBatchCol) {
                $setAttrs['upload_batch_id'] = $batch->id;
            }

            $questionSet = SoftSkillAssessment::create($setAttrs);
            foreach ($savedIds as $idx => $qid) {
                SoftSkillAssessmentQuestion::create([
                    'soft_skill_assessment_id' => $questionSet->id,
                    'soft_skill_question_id' => $qid,
                    'display_order' => $idx,
                ]);
            }

            if ($setCategory === SoftSkillAssessment::SET_CATEGORY_COMBINED) {
                $resolvedCategory = $questionSet->resolveSetCategoryFromQuestions();
                if ($resolvedCategory !== $setCategory) {
                    $questionSet->update(['set_category' => $resolvedCategory]);
                }
            }

            return [$batch->fresh(['college:id,name,short_code', 'uploader:id,name,role']), $saved, $questionSet->fresh()];
        });

        ActivityLog::record($actor, 'Uploaded Soft Skills questions via template', 'QuestionUploadBatch', $batch->title, [
            'batch_id' => $batch->id,
            'question_set_id' => $questionSet->id,
            'track' => $batch->track,
            'saved_count' => $batch->saved_count,
            'duplicate_count' => $batch->duplicate_count,
            'error_count' => $batch->error_count,
        ]);

        return [
            'batch' => $batch,
            'question_set' => [
                'id' => $questionSet->id,
                'slug' => $questionSet->slug,
                'title' => $questionSet->title,
                'set_category' => $questionSet->set_category,
                'uploaded_by' => $attribution,
            ],
            'saved_count' => $batch->saved_count,
            'duplicate_count' => $batch->duplicate_count,
            'error_count' => $batch->error_count,
            'errors' => $parsed['errors'],
            'questions' => collect($savedQuestions)->map(fn (SoftSkillQuestion $q) => [
                'id' => $q->id,
                'category' => $q->category,
                'difficulty' => $q->difficulty,
                'question_text' => $q->question_text,
                'options' => $q->options,
                'correct_index' => $q->correct_index,
                'uploaded_by' => $attribution,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function commitSqlRows(User $actor, ?int $collegeId, UploadedFile $file, array $parsed, string $cleanTitle): array
    {
        $hasProvenance = Schema::hasColumn('problems', 'source_origin')
            && Schema::hasColumn('problems', 'upload_batch_id');
        $hasOwnership = Problem::hasOwnershipColumns();

        [$batch, $savedProblems] = DB::transaction(function () use ($actor, $collegeId, $file, $parsed, $cleanTitle, $hasProvenance, $hasOwnership) {
            $batch = QuestionUploadBatch::create([
                'title' => $cleanTitle,
                'contest_format' => QuestionUploadBatch::FORMAT_SQL,
                'track' => QuestionUploadBatch::TRACK_SQL,
                'original_filename' => $file->getClientOriginalName(),
                'file_format' => $parsed['file_format'],
                'total_rows' => $parsed['total_rows'],
                'saved_count' => 0,
                'duplicate_count' => $parsed['duplicate_count'],
                'error_count' => count($parsed['errors']),
                'question_ids' => [],
                'uploaded_by' => $actor->id,
                'college_id' => $collegeId,
                'uploader_role' => $actor->role,
            ]);

            $nextOrder = (int) (Problem::max('display_order') ?? 0) + 1;
            $saved = [];
            $savedIds = [];

            foreach ($parsed['valid_rows'] as $row) {
                $attrs = [
                    'slug' => $this->problemAuthoring->uniqueSlug($row['title']),
                    'title' => $row['title'],
                    'difficulty' => $row['difficulty'],
                    'problem_type' => Problem::TYPE_SQL,
                    'tags' => $row['tags'],
                    'description' => $row['description'],
                    'sql_schema' => $row['sql_schema'],
                    'sql_dialect' => 'sqlite',
                    'sql_starter_query' => $row['starter_query'],
                    'sql_order_sensitive' => $row['order_sensitive'],
                    'comparison_mode' => Problem::COMPARISON_EXACT,
                    'constraints' => [],
                    'hints' => $row['hints'],
                    'display_order' => $nextOrder++,
                ];

                if ($hasOwnership) {
                    // Saved permanently into the global AptRun SQL bank so the bank grows across the platform.
                    $attrs['is_public'] = true;
                    $attrs['created_by_user_id'] = $actor->id;
                    $attrs['created_by_college_id'] = null;
                }
                if ($hasProvenance) {
                    $attrs['source_origin'] = Problem::SOURCE_TEMPLATE_UPLOAD;
                    $attrs['upload_batch_id'] = $batch->id;
                }

                $problem = Problem::create($attrs);

                foreach ($row['hydrated_cases'] as $caseRow) {
                    $problem->testCases()->create($caseRow);
                }

                $saved[] = $problem;
                $savedIds[] = $problem->id;
            }

            $batch->update([
                'saved_count' => count($savedIds),
                'question_ids' => $savedIds,
            ]);

            return [$batch->fresh(), $saved];
        });

        Problem::flushCatalogCache();

        ActivityLog::record($actor, 'Uploaded SQL problems via template', 'QuestionUploadBatch', $batch->title, [
            'batch_id' => $batch->id,
            'saved_count' => $batch->saved_count,
            'duplicate_count' => $batch->duplicate_count,
            'error_count' => $batch->error_count,
        ]);

        return [
            'batch' => $batch,
            'saved_count' => $batch->saved_count,
            'duplicate_count' => $batch->duplicate_count,
            'error_count' => $batch->error_count,
            'errors' => $parsed['errors'],
            'questions' => collect($savedProblems)->map(fn (Problem $p) => [
                'id' => $p->id,
                'slug' => $p->slug,
                'title' => $p->title,
                'difficulty' => $p->difficulty,
                'problem_type' => $p->problem_type,
            ])->values()->all(),
        ];
    }

    /**
     * @return array{
     *   contest_format: string,
     *   track: string,
     *   file_format: string,
     *   total_rows: int,
     *   valid_rows: list<array<string, mixed>>,
     *   duplicate_count: int,
     *   errors: list<array{row: int, message: string}>,
     *   preview_rows: list<array<string, mixed>>
     * }
     */
    private function parseAndValidate(UploadedFile $file, string $format, string $track): array
    {
        if (! in_array($format, QuestionUploadBatch::FORMATS, true)) {
            throw ValidationException::withMessages([
                'contest_format' => ['Template upload is supported only for Soft Skills / Aptitude MCQs and SQL problems. Coding contests must use the AptRun Question Bank.'],
            ]);
        }

        if ($file->getSize() > self::MAX_FILE_BYTES) {
            throw ValidationException::withMessages(['file' => ['File exceeds the 5 MB limit. Split it into smaller batches.']]);
        }

        $extension = strtolower($file->getClientOriginalExtension());
        if (! in_array($extension, ['xlsx', 'csv', 'txt'], true)) {
            throw ValidationException::withMessages(['file' => ['Upload a .xlsx, .csv, or plain-text delimited .txt template file.']]);
        }

        $rows = $this->readRows($file, $extension, $format);
        if ($rows === []) {
            throw ValidationException::withMessages(['file' => ['No question rows were found below the header row.']]);
        }

        $maxRows = $format === QuestionUploadBatch::FORMAT_SQL ? self::MAX_SQL_ROWS : self::MAX_MCQ_ROWS;
        if (count($rows) > $maxRows) {
            throw ValidationException::withMessages(['file' => ["Too many rows in one upload (max {$maxRows} for this format)."]]);
        }

        if ($format === QuestionUploadBatch::FORMAT_SQL) {
            return $this->validateSqlRows($rows, $extension);
        }

        $resolvedTrack = in_array($track, [
            QuestionUploadBatch::TRACK_COMBINED,
            QuestionUploadBatch::TRACK_APTITUDE,
            QuestionUploadBatch::TRACK_REASONING,
            QuestionUploadBatch::TRACK_ENGLISH,
            QuestionUploadBatch::TRACK_SITUATIONAL,
        ], true) ? $track : QuestionUploadBatch::TRACK_COMBINED;

        return $this->validateMcqRows($rows, $extension, $resolvedTrack);
    }

    private function validateMcqRows(array $rows, string $fileFormat, string $track): array
    {
        $existingNormalized = SoftSkillQuestion::query()
            ->pluck('question_text')
            ->map(fn (string $text) => $this->dedupeKey($text))
            ->flip()
            ->all();

        $seenInFile = [];
        $validRows = [];
        $errors = [];
        $previewRows = [];
        $duplicateCount = 0;

        foreach ($rows as $lineNum => $raw) {
            $categoryRaw = $this->cleanPlainText((string) ($raw['category'] ?? ''), allowNewlines: false);
            $category = $categoryRaw !== '' ? strtolower($categoryRaw) : ($track === QuestionUploadBatch::TRACK_COMBINED ? '' : $track);

            $difficultyRaw = strtolower($this->cleanPlainText((string) ($raw['difficulty'] ?? ''), allowNewlines: false));
            $difficulty = $difficultyRaw !== '' ? $difficultyRaw : SoftSkillQuestion::DIFFICULTY_MEDIUM;

            $questionRaw = (string) ($raw['question_text'] ?? '');
            $optARaw = (string) ($raw['option_a'] ?? '');
            $optBRaw = (string) ($raw['option_b'] ?? '');
            $optCRaw = (string) ($raw['option_c'] ?? '');
            $optDRaw = (string) ($raw['option_d'] ?? '');
            $correctRaw = strtoupper($this->cleanPlainText((string) ($raw['correct_option'] ?? ''), allowNewlines: false));
            $explanationRaw = (string) ($raw['explanation'] ?? '');

            $rowError = $this->validatePlainTextFields([
                'question_text' => $questionRaw,
                'option_a' => $optARaw,
                'option_b' => $optBRaw,
                'option_c' => $optCRaw,
                'option_d' => $optDRaw,
                'explanation' => $explanationRaw,
            ]);

            $questionText = $this->cleanPlainText($questionRaw, allowNewlines: true);
            $options = [
                $this->cleanPlainText($optARaw, allowNewlines: false),
                $this->cleanPlainText($optBRaw, allowNewlines: false),
                $this->cleanPlainText($optCRaw, allowNewlines: false),
                $this->cleanPlainText($optDRaw, allowNewlines: false),
            ];
            $explanation = $this->cleanPlainText($explanationRaw, allowNewlines: true);

            if ($rowError === null && ! in_array($category, SoftSkillQuestion::CATEGORIES, true)) {
                $rowError = 'category must be one of: aptitude, reasoning, english, situational.';
            }
            if ($rowError === null && ! in_array($difficulty, SoftSkillQuestion::DIFFICULTIES, true)) {
                $rowError = 'difficulty must be easy, medium, or hard.';
            }
            if ($rowError === null && (mb_strlen($questionText) < 8 || mb_strlen($questionText) > 4000)) {
                $rowError = 'question_text must be plain text between 8 and 4000 characters.';
            }
            if ($rowError === null && collect($options)->contains(fn (string $o) => $o === '')) {
                $rowError = 'All 4 options (option_a, option_b, option_c, option_d) are required.';
            }
            if ($rowError === null && count(array_unique(array_map('mb_strtolower', $options))) < 4) {
                $rowError = 'All 4 options must be distinct.';
            }

            $correctIndex = match ($correctRaw) {
                'A', '1', 'OPTION_A', 'OPTION A' => 0,
                'B', '2', 'OPTION_B', 'OPTION B' => 1,
                'C', '3', 'OPTION_C', 'OPTION C' => 2,
                'D', '4', 'OPTION_D', 'OPTION D' => 3,
                default => null,
            };

            if ($rowError === null && $correctIndex === null) {
                $rowError = 'correct_option must be A, B, C, or D (or 1–4).';
            }

            if ($rowError !== null) {
                $errors[] = ['row' => $lineNum, 'message' => $rowError];
                $previewRows[] = [
                    'row_number' => $lineNum,
                    'status' => 'error',
                    'error' => $rowError,
                    'preview' => [
                        'category' => $category ?: $track,
                        'difficulty' => $difficulty ?: 'medium',
                        'question_text' => mb_substr($questionText, 0, 240),
                        'options' => $options,
                        'correct_index' => $correctIndex,
                    ],
                ];

                continue;
            }

            $key = $this->dedupeKey($questionText);
            if (isset($seenInFile[$key]) || isset($existingNormalized[$key])) {
                $duplicateCount++;
                $previewRows[] = [
                    'row_number' => $lineNum,
                    'status' => 'duplicate',
                    'error' => 'Already exists in the question bank (skipped).',
                    'preview' => [
                        'category' => $category,
                        'difficulty' => $difficulty,
                        'question_text' => $questionText,
                        'options' => $options,
                        'correct_index' => $correctIndex,
                    ],
                ];

                continue;
            }

            $seenInFile[$key] = true;
            $item = [
                'category' => $category,
                'difficulty' => $difficulty,
                'question_text' => $questionText,
                'options' => $options,
                'correct_index' => $correctIndex,
                'explanation' => $explanation !== '' ? $explanation : null,
            ];
            $validRows[] = $item;
            $previewRows[] = [
                'row_number' => $lineNum,
                'status' => 'valid',
                'preview' => $item,
            ];
        }

        return [
            'contest_format' => QuestionUploadBatch::FORMAT_SOFT_SKILLS,
            'track' => $track,
            'file_format' => $fileFormat,
            'total_rows' => count($rows),
            'valid_rows' => $validRows,
            'duplicate_count' => $duplicateCount,
            'errors' => $errors,
            'preview_rows' => $previewRows,
        ];
    }

    private function validateSqlRows(array $rows, string $fileFormat): array
    {
        $existingTitles = Problem::query()
            ->pluck('title')
            ->map(fn (string $t) => $this->dedupeKey($t))
            ->flip()
            ->all();

        $seenInFile = [];
        $validRows = [];
        $errors = [];
        $previewRows = [];
        $duplicateCount = 0;

        foreach ($rows as $lineNum => $raw) {
            $titleRaw = (string) ($raw['title'] ?? '');
            $difficulty = strtolower($this->cleanPlainText((string) ($raw['difficulty'] ?? ''), allowNewlines: false)) ?: Problem::DIFFICULTY_MEDIUM;
            $descriptionRaw = (string) ($raw['description'] ?? '');
            $schemaRaw = (string) ($raw['sql_schema'] ?? '');
            $seed1Raw = (string) ($raw['seed_sql_1'] ?? '');
            $seed2Raw = (string) ($raw['seed_sql_2'] ?? '');
            $refRaw = (string) ($raw['reference_sql'] ?? '');
            $starterRaw = (string) ($raw['starter_query'] ?? '');
            $orderSensitiveRaw = strtolower($this->cleanPlainText((string) ($raw['order_sensitive'] ?? ''), allowNewlines: false));
            $tagsRaw = (string) ($raw['tags'] ?? '');
            $hintsRaw = (string) ($raw['hints'] ?? '');

            $rowError = $this->validatePlainTextFields([
                'title' => $titleRaw,
                'description' => $descriptionRaw,
                'sql_schema' => $schemaRaw,
                'seed_sql_1' => $seed1Raw,
                'seed_sql_2' => $seed2Raw,
                'reference_sql' => $refRaw,
                'starter_query' => $starterRaw,
                'tags' => $tagsRaw,
                'hints' => $hintsRaw,
            ]);

            $title = $this->cleanPlainText($titleRaw, allowNewlines: false);
            $description = $this->cleanPlainText($descriptionRaw, allowNewlines: true);
            $schemaSql = $this->cleanPlainText($schemaRaw, allowNewlines: true);
            $seed1 = $this->cleanPlainText($seed1Raw, allowNewlines: true);
            $seed2 = $this->cleanPlainText($seed2Raw, allowNewlines: true);
            $refSql = $this->cleanPlainText($refRaw, allowNewlines: true);
            $starterSql = $this->cleanPlainText($starterRaw, allowNewlines: true);
            if ($starterSql === '') {
                $starterSql = "-- Write your SQL query below\nSELECT\n";
            }
            $orderSensitive = in_array($orderSensitiveRaw, ['1', 'true', 'yes', 'y'], true);

            $tags = array_values(array_filter(array_map(
                fn (string $t) => $this->cleanPlainText($t, allowNewlines: false),
                explode(',', $tagsRaw)
            )));
            if ($tags === []) {
                $tags = ['SQL'];
            }

            $hints = array_values(array_filter(array_map(
                fn (string $h) => $this->cleanPlainText($h, allowNewlines: false),
                preg_split('/\s*\|\s*|\r?\n/', $hintsRaw) ?: []
            )));

            if ($rowError === null && (mb_strlen($title) < 3 || mb_strlen($title) > 255)) {
                $rowError = 'title must be plain text between 3 and 255 characters.';
            }
            if ($rowError === null && ! in_array($difficulty, Problem::DIFFICULTIES, true)) {
                $rowError = 'difficulty must be easy, medium, or hard.';
            }
            if ($rowError === null && mb_strlen($description) < 10) {
                $rowError = 'description must be at least 10 characters.';
            }
            if ($rowError === null && ($schemaSql === '' || $seed1 === '' || $seed2 === '' || $refSql === '')) {
                $rowError = 'sql_schema, seed_sql_1, seed_sql_2, and reference_sql are all required.';
            }

            if ($rowError === null) {
                $key = $this->dedupeKey($title);
                if (isset($seenInFile[$key]) || isset($existingTitles[$key])) {
                    $duplicateCount++;
                    $previewRows[] = [
                        'row_number' => $lineNum,
                        'status' => 'duplicate',
                        'error' => 'A problem with this title already exists in the question bank (skipped).',
                        'preview' => ['title' => $title, 'difficulty' => $difficulty, 'description' => $description],
                    ];

                    continue;
                }
            }

            $hydratedCases = [];
            if ($rowError === null) {
                foreach ([['seed' => $seed1, 'sample' => true], ['seed' => $seed2, 'sample' => false]] as $idx => $spec) {
                    $sim = $this->problemAuthoring->previewSql($schemaSql, $spec['seed'], $refSql);
                    if (! ($sim['ok'] ?? false)) {
                        $rowError = 'Case #'.($idx + 1).' SQL error: '.($sim['error'] ?? 'Invalid SQL.');
                        break;
                    }
                    $expectedCols = $sim['expected_output']['columns'] ?? [];
                    if ($expectedCols === []) {
                        $rowError = 'Case #'.($idx + 1).' reference_sql returned no columns.';
                        break;
                    }
                    $hydratedCases[] = [
                        'inputs' => [
                            'seed_sql' => $spec['seed'],
                            'tables' => $sim['tables'] ?? [],
                        ],
                        'expected_output' => [
                            'columns' => $expectedCols,
                            'rows' => $sim['expected_output']['rows'] ?? [],
                        ],
                        'explanation' => $spec['sample'] ? 'Sample test dataset' : null,
                        'is_sample' => $spec['sample'],
                        'display_order' => $idx,
                    ];
                }
            }

            if ($rowError === null) {
                // Verify through the real SQL JudgeService with an unsaved in-memory Problem model.
                $tempProblem = new Problem([
                    'problem_type' => Problem::TYPE_SQL,
                    'sql_schema' => $schemaSql,
                    'sql_dialect' => 'sqlite',
                    'sql_starter_query' => $starterSql,
                    'sql_order_sensitive' => $orderSensitive,
                    'comparison_mode' => Problem::COMPARISON_EXACT,
                ]);
                $tempCases = collect($hydratedCases)->map(fn (array $c) => new \App\Models\ProblemTestCase($c));
                $outcome = $this->judge->judge($tempProblem, JudgeService::SQL_LANGUAGE, $refSql, $tempCases);
                if (($outcome['submissionStatus'] ?? null) !== Submission::STATUS_ACCEPTED) {
                    $rowError = 'reference_sql failed sandbox judge verification against the generated test cases.';
                }
            }

            if ($rowError !== null) {
                $errors[] = ['row' => $lineNum, 'message' => $rowError];
                $previewRows[] = [
                    'row_number' => $lineNum,
                    'status' => 'error',
                    'error' => $rowError,
                    'preview' => [
                        'title' => $title,
                        'difficulty' => $difficulty,
                        'description' => mb_substr($description, 0, 200),
                    ],
                ];

                continue;
            }

            $seenInFile[$this->dedupeKey($title)] = true;
            $validRows[] = [
                'title' => $title,
                'difficulty' => $difficulty,
                'description' => $description,
                'sql_schema' => $schemaSql,
                'starter_query' => $starterSql,
                'order_sensitive' => $orderSensitive,
                'tags' => $tags,
                'hints' => $hints,
                'hydrated_cases' => $hydratedCases,
            ];

            $sampleExpected = $hydratedCases[0]['expected_output'] ?? ['columns' => [], 'rows' => []];
            $previewRows[] = [
                'row_number' => $lineNum,
                'status' => 'valid',
                'preview' => [
                    'title' => $title,
                    'difficulty' => $difficulty,
                    'description' => $description,
                    'tags' => $tags,
                    'sample_columns' => $sampleExpected['columns'] ?? [],
                    'sample_row_count' => count($sampleExpected['rows'] ?? []),
                    'test_case_count' => count($hydratedCases),
                ],
            ];
        }

        return [
            'contest_format' => QuestionUploadBatch::FORMAT_SQL,
            'track' => QuestionUploadBatch::TRACK_SQL,
            'file_format' => $fileFormat,
            'total_rows' => count($rows),
            'valid_rows' => $validRows,
            'duplicate_count' => $duplicateCount,
            'errors' => $errors,
            'preview_rows' => $previewRows,
        ];
    }

    /**
     * Reads .xlsx, .csv, or .txt into canonical header-keyed rows keyed by 1-indexed file row number.
     *
     * @return array<int, array<string, mixed>>
     */
    private function readRows(UploadedFile $file, string $extension, string $format): array
    {
        $path = $file->getRealPath();
        if ($extension === 'xlsx') {
            $reader = IOFactory::createReader('Xlsx');
            if (! $reader->canRead($path)) {
                throw ValidationException::withMessages(['file' => ['Could not read the Excel (.xlsx) workbook. Download the template and try again.']]);
            }
            $reader->setReadDataOnly(true);
            $book = $reader->load($path);
            $sheet = $book->getSheetByName('Questions') ?? $book->getSheet(0);
            $cells = $sheet->toArray(null, true, true, false);
        } else {
            $cells = $this->readDelimitedTextCells($path);
        }

        $header = null;
        $rows = [];

        foreach ($cells as $index => $line) {
            $lineNumber = $index + 1;

            if ($header === null) {
                $header = array_map(fn ($h) => $this->canonicalHeader((string) $h), $line);
                $this->assertTemplateHeaders($header, $format);

                continue;
            }

            if (count(array_filter($line, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }

            $padded = array_pad(array_slice($line, 0, count($header)), count($header), null);
            $rows[$lineNumber] = array_combine($header, $padded) ?: [];
        }

        return $rows;
    }

    /** @return list<list<mixed>> */
    private function readDelimitedTextCells(string $path): array
    {
        $raw = (string) file_get_contents($path);
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw) ?? $raw;
        $firstLine = strtok($raw, "\r\n") ?: '';
        $delimiter = substr_count($firstLine, "\t") > substr_count($firstLine, ',') ? "\t" : ',';

        $handle = fopen('php://temp', 'r+');
        fwrite($handle, $raw);
        rewind($handle);

        $lines = [];
        while (($cells = fgetcsv($handle, 0, $delimiter)) !== false) {
            $lines[] = $cells;
        }
        fclose($handle);

        return $lines;
    }

    private function canonicalHeader(string $raw): string
    {
        $norm = strtolower(trim(preg_replace('/\s+/', '_', $raw) ?? $raw));

        return match ($norm) {
            'question', 'questiontext', 'stem' => 'question_text',
            'optiona', 'a' => 'option_a',
            'optionb', 'b' => 'option_b',
            'optionc', 'c' => 'option_c',
            'optiond', 'd' => 'option_d',
            'correct', 'correct_answer', 'answer', 'correctoption' => 'correct_option',
            'schema', 'schema_sql' => 'sql_schema',
            'seed_1', 'sample_seed_sql' => 'seed_sql_1',
            'seed_2', 'hidden_seed_sql' => 'seed_sql_2',
            'reference', 'solution_sql' => 'reference_sql',
            'starter', 'sql_starter_query' => 'starter_query',
            'sql_order_sensitive' => 'order_sensitive',
            default => $norm,
        };
    }

    /** @param list<string> $header */
    private function assertTemplateHeaders(array $header, string $format): void
    {
        $required = $format === QuestionUploadBatch::FORMAT_SQL
            ? ['title', 'description', 'sql_schema', 'seed_sql_1', 'seed_sql_2', 'reference_sql']
            : ['question_text', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_option'];

        $missing = array_values(array_diff($required, $header));
        if ($missing !== []) {
            throw ValidationException::withMessages([
                'file' => ['Invalid template columns — missing: '.implode(', ', $missing).'. Please download the official template for this contest format.'],
            ]);
        }
    }

    /** @param array<string, string> $fields */
    private function validatePlainTextFields(array $fields): ?string
    {
        foreach ($fields as $field => $val) {
            if ($val === '') {
                continue;
            }
            if (
                preg_match('/data:(?:image|text\/html|application)\//i', $val) === 1
                || preg_match('/<\s*(?:img|svg|script|iframe|object|embed|style|link|meta)\b/i', $val) === 1
            ) {
                return "{$field}: Only plain text is allowed (images, HTML tags, and embedded scripts are not permitted).";
            }
        }

        return null;
    }

    private function cleanPlainText(string $value, bool $allowNewlines): string
    {
        $text = str_replace(["\0", "\r\n", "\r"], ['', "\n", "\n"], $value);
        if (! mb_check_encoding($text, 'UTF-8')) {
            $text = mb_convert_encoding($text, 'UTF-8', 'UTF-8');
        }
        if ($allowNewlines) {
            $lines = array_map(static fn (string $line) => rtrim($line), explode("\n", $text));

            return trim(implode("\n", $lines));
        }

        return trim(preg_replace('/\s+/', ' ', $text) ?? $text);
    }

    private function dedupeKey(string $value): string
    {
        return mb_strtolower(trim(preg_replace('/\s+/', ' ', $value) ?? $value));
    }

    private function dropdown(Worksheet $sheet, string $range, string $formula): void
    {
        $validation = $sheet->getCell(explode(':', $range)[0])->getDataValidation();
        $validation->setType(DataValidation::TYPE_LIST);
        $validation->setErrorStyle(DataValidation::STYLE_INFORMATION);
        $validation->setAllowBlank(true);
        $validation->setShowDropDown(true);
        $validation->setFormula1($formula);
        $sheet->setDataValidation($range, $validation);
    }

    /** @return array<string, string> */
    private function sampleMcqRow(string $category): array
    {
        return match ($category) {
            QuestionUploadBatch::TRACK_REASONING => [
                'category' => 'reasoning',
                'difficulty' => 'medium',
                'question_text' => 'If all Engineers are Analysts and some Analysts are Designers, which conclusion definitely follows?',
                'option_a' => 'All Designers are Engineers',
                'option_b' => 'Some Analysts are Engineers',
                'option_c' => 'No Engineer is a Designer',
                'option_d' => 'All Analysts are Engineers',
                'correct_option' => 'B',
                'explanation' => 'Since all Engineers are Analysts (assuming non-empty set), some Analysts are definitely Engineers.',
            ],
            QuestionUploadBatch::TRACK_ENGLISH => [
                'category' => 'english',
                'difficulty' => 'medium',
                'question_text' => 'Choose the option that best replaces the underlined phrase: "Neither the manager nor the developers was aware of the deadline change."',
                'option_a' => 'was aware of',
                'option_b' => 'were aware of',
                'option_c' => 'is aware of',
                'option_d' => 'has been aware of',
                'correct_option' => 'B',
                'explanation' => 'With neither...nor, the verb agrees with the nearer plural subject "developers".',
            ],
            QuestionUploadBatch::TRACK_SITUATIONAL => [
                'category' => 'situational',
                'difficulty' => 'medium',
                'question_text' => 'A critical bug is discovered two hours before a scheduled client release. Your teammate suggests hiding it until next sprint. What is the most professional response?',
                'option_a' => 'Agree silently so the release stays on schedule',
                'option_b' => 'Document the impact clearly, inform the tech lead immediately, and propose a mitigation plan',
                'option_c' => 'Delete the failing test case so CI passes',
                'option_d' => 'Wait until the client reports the bug after launch',
                'correct_option' => 'B',
                'explanation' => 'Transparent escalation with an impact assessment protects release quality and stakeholder trust.',
            ],
            default => [
                'category' => 'aptitude',
                'difficulty' => 'medium',
                'question_text' => 'A train running at 72 km/hr crosses a 220 m platform in 26 seconds. What is the length of the train?',
                'option_a' => '280 m',
                'option_b' => '300 m',
                'option_c' => '320 m',
                'option_d' => '340 m',
                'correct_option' => 'B',
                'explanation' => '72 km/hr = 20 m/s. Total distance in 26 s = 520 m, so train length = 520 - 220 = 300 m.',
            ],
        };
    }

    /** @return array<string, string> */
    private function sampleSqlRow(): array
    {
        return [
            'title' => 'Top Performing Students Per Branch',
            'difficulty' => 'medium',
            'description' => 'Write a SQL query to return each branch and the highest CGPA in that branch, ordered by branch ascending.',
            'sql_schema' => "CREATE TABLE Students (\n  id INT PRIMARY KEY,\n  name TEXT NOT NULL,\n  branch TEXT NOT NULL,\n  cgpa REAL NOT NULL\n);",
            'seed_sql_1' => "INSERT INTO Students VALUES (1, 'Aarav', 'CSE', 9.2), (2, 'Diya', 'CSE', 8.7), (3, 'Kabir', 'ECE', 8.9);",
            'seed_sql_2' => "INSERT INTO Students VALUES (1, 'Neha', 'IT', 9.5), (2, 'Rohan', 'IT', 9.5), (3, 'Zoya', 'ME', 8.4);",
            'reference_sql' => "SELECT branch, MAX(cgpa) AS top_cgpa FROM Students GROUP BY branch ORDER BY branch ASC;",
            'starter_query' => "-- Return branch, top_cgpa\nSELECT\n",
            'order_sensitive' => 'yes',
            'tags' => 'SQL, Aggregation, GROUP BY',
            'hints' => 'Use GROUP BY branch | Use MAX(cgpa) and ORDER BY branch ASC',
        ];
    }
}
