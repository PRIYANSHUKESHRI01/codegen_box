<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\CompanyPrepPracticeAttempt;
use App\Models\CompanyPrepQuestion;
use App\Models\DriveCollegeMapping;
use App\Models\PlacementDrive;
use App\Models\Problem;
use App\Models\ProblemTestCase;
use App\Models\SoftSkillAssessment;
use App\Models\SoftSkillSession;
use App\Models\SpeakingAttempt;
use App\Models\SpeakingPrompt;
use App\Models\StudySitting;
use App\Models\Submission;
use App\Services\StudySittingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CompanyPrepController extends Controller
{
    /**
     * List all companies that have previous year questions and prep material.
     * Accessible to all authenticated students and staff.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $collegeId = $user?->college_id;

        $companies = Company::where('is_active', true)
            ->withCount(['prepQuestions', 'recommendedProblems'])
            ->get()
            ->filter(fn (Company $c) => $c->prep_questions_count > 0 || $c->recommended_problems_count > 0)
            ->values();

        // One grouped query for the whole catalogue (years / rounds / categories used to be three queries per
        // company). It is also what the hub's filters run on: a company's rounds, years and categories are not
        // independent, so "Technical Interview" + "2024" can only be answered from the combinations themselves.
        $groups = CompanyPrepQuestion::query()
            ->whereIn('company_id', $companies->pluck('id'))
            ->selectRaw('company_id, round_name, category, asked_year, COUNT(*) as total, MIN(display_order) as first_order')
            ->groupBy('company_id', 'round_name', 'category', 'asked_year')
            ->get()
            ->groupBy('company_id');

        $companies = $companies
            ->map(function (Company $company) use ($collegeId, $groups) {
                $rows = $groups->get($company->id, collect());

                $years = $rows->pluck('asked_year')->map(fn ($y) => (int) $y)->unique()->sortDesc()->values()->all();

                // Rounds in the order the questions were authored (which is the order of the drive), not alphabetically.
                $rounds = $rows
                    ->filter(fn ($r) => trim((string) $r->round_name) !== '')
                    ->sortBy([['first_order', 'asc'], ['round_name', 'asc']])
                    ->pluck('round_name')
                    ->unique()
                    ->values()
                    ->all();

                $categories = $rows->pluck('category')->unique()->values()->all();

                $breakdown = $rows
                    ->map(fn ($r) => [
                        'round' => trim((string) $r->round_name) !== '' ? $r->round_name : null,
                        'category' => $r->category,
                        'year' => (int) $r->asked_year,
                        'count' => (int) $r->total,
                    ])
                    ->values()
                    ->all();

                $hasLiveDrive = false;
                $liveDriveId = null;

                if ($collegeId) {
                    $mapping = DriveCollegeMapping::where('college_id', $collegeId)
                        ->where('is_active', true)
                        ->whereHas('placementDrive', function ($q) use ($company) {
                            $q->where('company_id', $company->id)
                                ->where('status', PlacementDrive::STATUS_PUBLISHED);
                        })
                        ->first();

                    if ($mapping) {
                        $hasLiveDrive = true;
                        $liveDriveId = $mapping->placement_drive_id;
                    }
                }

                return [
                    'id' => $company->id,
                    'name' => $company->name,
                    'slug' => $company->slug,
                    'logo' => $company->logo,
                    'industry' => $company->industry,
                    'overview' => $company->overview,
                    'hiring_process' => $company->hiring_process ?? [],
                    'prep_questions_count' => $company->prep_questions_count,
                    'recommended_problems_count' => $company->recommended_problems_count,
                    'years' => $years,
                    'rounds' => $rounds,
                    'categories' => $categories,
                    'breakdown' => $breakdown,
                    'has_live_drive' => $hasLiveDrive,
                    'live_drive_id' => $liveDriveId,
                ];
            })
            ->sortByDesc('prep_questions_count')
            ->values();

        return response()->json(['companies' => $companies]);
    }

    /**
     * Show full PYQ question bank and practice pack for a specific company by slug.
     */
    public function show(Request $request, Company $company)
    {
        $user = $request->user();
        $collegeId = $user?->college_id;

        $rawPrepQuestions = $company->prepQuestions()
            ->orderByDesc('asked_year')
            ->orderBy('set_number')
            ->orderBy('display_order')
            ->get(['id', 'asked_year', 'set_number', 'set_label', 'category', 'round_name', 'problem_slug', 'question', 'answer_notes']);

        $recommended = $company->recommendedProblems()
            ->orderBy('priority')
            ->get(['problem_slug', 'topic_tag', 'priority']);

        $allProblemSlugs = $recommended->pluck('problem_slug')
            ->merge($rawPrepQuestions->pluck('problem_slug'))
            ->filter()
            ->unique()
            ->values();

        $realProblems = $allProblemSlugs->isNotEmpty()
            ? Problem::whereIn('slug', $allProblemSlugs)
                ->get(['id', 'slug', 'title', 'difficulty'])
                ->keyBy('slug')
            : collect();

        $problemIds = $realProblems->pluck('id');

        // Same meaning as ProblemController: an accepted submission, any day. One query for the whole pack.
        $solvedIds = ($user && $problemIds->isNotEmpty())
            ? Submission::where('user_id', $user->id)
                ->where('status', Submission::STATUS_ACCEPTED)
                ->whereIn('problem_id', $problemIds)
                ->pluck('problem_id')
            : collect();

        $caseCountsByProblem = $problemIds->isNotEmpty()
            ? ProblemTestCase::whereIn('problem_id', $problemIds)
                ->selectRaw('problem_id, SUM(CASE WHEN is_sample = 1 THEN 1 ELSE 0 END) as sample_count, COUNT(*) as total_count')
                ->groupBy('problem_id')
                ->get()
                ->keyBy('problem_id')
            : collect();

        $attemptsByQuestion = ($user && $rawPrepQuestions->isNotEmpty())
            ? CompanyPrepPracticeAttempt::where('user_id', $user->id)
                ->whereIn('company_prep_question_id', $rawPrepQuestions->pluck('id'))
                ->get()
                ->keyBy('company_prep_question_id')
            : collect();

        $prepQuestions = $rawPrepQuestions->map(function (CompanyPrepQuestion $q) use ($realProblems, $solvedIds, $caseCountsByProblem, $attemptsByQuestion) {
            $problem = $q->problem_slug ? $realProblems->get($q->problem_slug) : null;
            $counts = $problem ? $caseCountsByProblem->get($problem->id) : null;
            $attempt = $attemptsByQuestion->get($q->id);

            return [
                'id' => $q->id,
                'asked_year' => $q->asked_year,
                'set_number' => (int) ($q->set_number ?: 1),
                'set_label' => $q->set_label,
                'category' => $q->category,
                'round_name' => $q->round_name,
                'problem_slug' => $q->problem_slug,
                'question' => $q->question,
                'answer_notes' => $q->answer_notes,
                'problem' => $problem ? [
                    'slug' => $problem->slug,
                    'title' => $problem->title,
                    'difficulty' => $problem->difficulty,
                    'available' => true,
                    'solved' => $solvedIds->contains($problem->id),
                    'sample_count' => (int) ($counts?->sample_count ?? 0),
                    'total_cases' => (int) ($counts?->total_count ?? 0),
                ] : null,
                'user_attempt' => $attempt ? [
                    'mode' => $attempt->mode,
                    'selected_option' => $attempt->selected_option,
                    'response_text' => $attempt->response_text,
                    'is_correct' => $attempt->is_correct,
                    'practiced_at' => $attempt->practiced_at?->toIso8601String(),
                ] : null,
            ];
        })->values()->all();

        $recommendedProblems = $recommended->map(function ($rec) use ($realProblems, $solvedIds) {
            $problem = $realProblems->get($rec->problem_slug);

            return [
                'problem_slug' => $rec->problem_slug,
                'topic_tag' => $rec->topic_tag,
                'priority' => $rec->priority,
                'title' => $problem?->title,
                'difficulty' => $problem?->difficulty,
                'available' => $problem !== null,
                'solved' => $problem !== null && $solvedIds->contains($problem->id),
            ];
        })->all();

        $liveDrive = null;
        if ($collegeId) {
            $mapping = DriveCollegeMapping::with('placementDrive')
                ->where('college_id', $collegeId)
                ->where('is_active', true)
                ->whereHas('placementDrive', fn ($q) => $q->where('company_id', $company->id)->where('status', PlacementDrive::STATUS_PUBLISHED))
                ->first();

            if ($mapping) {
                $liveDrive = [
                    'id' => $mapping->placementDrive->id,
                    'title' => $mapping->placementDrive->title,
                    'role_title' => $mapping->placementDrive->role_title,
                    'ctc_range' => $mapping->placementDrive->ctc_range,
                    'drive_date' => $mapping->placementDrive->drive_date,
                ];
            }
        }

        return response()->json([
            'company' => [
                'id' => $company->id,
                'name' => $company->name,
                'slug' => $company->slug,
                'logo' => $company->logo,
                'website_url' => $company->website_url,
                'industry' => $company->industry,
                'overview' => $company->overview,
                'hiring_process' => $company->hiring_process ?? [],
            ],
            'prep_questions' => $prepQuestions,
            'recommended_problems' => $recommendedProblems,
            'live_drive' => $liveDrive,
            'practice_suite' => $this->buildPracticeSuite($company, $user),
        ]);
    }

    /**
     * Save a student's interactive practice attempt on a single PYQ (inline or inside a proctored sitting).
     */
    public function recordAttempt(
        Request $request,
        Company $company,
        CompanyPrepQuestion $companyPrepQuestion,
        StudySittingService $sittings,
    ) {
        abort_unless((int) $companyPrepQuestion->company_id === (int) $company->id, 404);

        $validated = $request->validate([
            'mode' => ['required', Rule::in([CompanyPrepPracticeAttempt::MODE_INLINE, CompanyPrepPracticeAttempt::MODE_PROCTORED])],
            'sitting_id' => ['nullable', 'integer'],
            'selected_option' => ['nullable', 'string', 'max:8'],
            'response_text' => ['nullable', 'string', 'max:5000'],
            'is_correct' => ['nullable', 'boolean'],
            'meta' => ['nullable', 'array'],
        ]);

        $sitting = null;
        if ($validated['mode'] === CompanyPrepPracticeAttempt::MODE_PROCTORED) {
            $sitting = $sittings->requireUsable($request->user(), $validated['sitting_id'] ?? null, StudySitting::KIND_COMPANY_PYQ);
        }

        $attempt = CompanyPrepPracticeAttempt::updateOrCreate(
            [
                'user_id' => $request->user()->id,
                'company_prep_question_id' => $companyPrepQuestion->id,
            ],
            [
                'study_sitting_id' => $sitting?->id,
                'mode' => $validated['mode'],
                'selected_option' => $validated['selected_option'] ?? null,
                'response_text' => $validated['response_text'] ?? null,
                'is_correct' => $validated['is_correct'] ?? null,
                'meta' => $validated['meta'] ?? null,
                'practiced_at' => now(),
            ]
        );

        return response()->json([
            'attempt' => [
                'question_id' => $companyPrepQuestion->id,
                'mode' => $attempt->mode,
                'selected_option' => $attempt->selected_option,
                'response_text' => $attempt->response_text,
                'is_correct' => $attempt->is_correct,
                'practiced_at' => $attempt->practiced_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Submit and persist a batch of PYQ practice responses from a round session (optionally closing the sitting).
     */
    public function submitPracticeSession(
        Request $request,
        Company $company,
        StudySittingService $sittings,
    ) {
        $validated = $request->validate([
            'mode' => ['required', Rule::in([CompanyPrepPracticeAttempt::MODE_INLINE, CompanyPrepPracticeAttempt::MODE_PROCTORED])],
            'sitting_id' => ['nullable', 'integer'],
            'complete_sitting' => ['nullable', 'boolean'],
            'attempts' => ['required', 'array', 'min:1', 'max:100'],
            'attempts.*.question_id' => ['required', 'integer'],
            'attempts.*.selected_option' => ['nullable', 'string', 'max:8'],
            'attempts.*.response_text' => ['nullable', 'string', 'max:5000'],
            'attempts.*.is_correct' => ['nullable', 'boolean'],
        ]);

        $sitting = null;
        if ($validated['mode'] === CompanyPrepPracticeAttempt::MODE_PROCTORED) {
            $sitting = $sittings->requireUsable($request->user(), $validated['sitting_id'] ?? null, StudySitting::KIND_COMPANY_PYQ);
        }

        $questionIds = collect($validated['attempts'])->pluck('question_id')->unique()->values();
        $validIds = $company->prepQuestions()->whereIn('id', $questionIds)->pluck('id')->flip();

        abort_if($validIds->count() !== $questionIds->count(), 422, 'One or more questions do not belong to this company.');

        $saved = DB::transaction(function () use ($validated, $request, $sitting) {
            $now = now();
            $out = [];
            foreach ($validated['attempts'] as $row) {
                $attempt = CompanyPrepPracticeAttempt::updateOrCreate(
                    [
                        'user_id' => $request->user()->id,
                        'company_prep_question_id' => (int) $row['question_id'],
                    ],
                    [
                        'study_sitting_id' => $sitting?->id,
                        'mode' => $validated['mode'],
                        'selected_option' => $row['selected_option'] ?? null,
                        'response_text' => $row['response_text'] ?? null,
                        'is_correct' => $row['is_correct'] ?? null,
                        'practiced_at' => $now,
                    ]
                );

                $out[] = [
                    'question_id' => (int) $row['question_id'],
                    'mode' => $attempt->mode,
                    'selected_option' => $attempt->selected_option,
                    'response_text' => $attempt->response_text,
                    'is_correct' => $attempt->is_correct,
                    'practiced_at' => $attempt->practiced_at?->toIso8601String(),
                ];
            }

            if (! empty($validated['complete_sitting']) && $sitting !== null) {
                app(StudySittingService::class)->complete($sitting);
            }

            return $out;
        });

        return response()->json(['attempts' => $saved]);
    }

    /**
     * Curated practice tests & AI-scored speaking prompts linked to this company's PYQ hub.
     * Enabled across all companies that have seeded PYQs, with single-camera proctoring.
     *
     * @return array<string, mixed>
     */
    private function buildPracticeSuite(Company $company, $user): array
    {
        if (! $company->prepQuestions()->exists()) {
            return [
                'interactive_enabled' => false,
                'dual_camera_required' => false,
                'soft_skill_set' => null,
                'speaking_prompts' => [],
            ];
        }

        $softSkill = SoftSkillAssessment::where('slug', 'like', $company->slug . '-%')
            ->where('status', SoftSkillAssessment::STATUS_PUBLISHED)
            ->withCount('assessmentQuestions')
            ->orderBy('id')
            ->first();

        $softSkillPayload = null;
        if ($softSkill) {
            $completed = $user
                ? SoftSkillSession::where('soft_skill_assessment_id', $softSkill->id)
                    ->where('user_id', $user->id)
                    ->where('status', SoftSkillSession::STATUS_COMPLETED)
                    ->get(['score_percent'])
                : collect();

            $softSkillPayload = [
                'slug' => $softSkill->slug,
                'title' => $softSkill->title,
                'duration_minutes' => (int) $softSkill->duration_minutes,
                'pass_percentage' => (int) $softSkill->pass_percentage,
                'question_count' => (int) $softSkill->assessment_questions_count,
                'completed_count' => $completed->count(),
                'best_score' => $completed->isNotEmpty() ? (float) $completed->max('score_percent') : null,
                'dual_camera_required' => $softSkill->requiresDualCameraProctoring($user),
            ];
        }

        $shortName = trim(explode('(', (string) $company->name)[0]);
        $prompts = SpeakingPrompt::whereNull('user_id')
            ->where('is_active', true)
            ->where('title', 'like', $shortName . '%')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        $promptStats = ($user && $prompts->isNotEmpty())
            ? SpeakingAttempt::where('user_id', $user->id)
                ->whereIn('speaking_prompt_id', $prompts->pluck('id'))
                ->selectRaw('speaking_prompt_id, COUNT(*) as attempt_count, MAX(CASE WHEN scored_at IS NOT NULL THEN overall_score END) as best_score')
                ->groupBy('speaking_prompt_id')
                ->get()
                ->keyBy('speaking_prompt_id')
            : collect();

        $speakingPayload = $prompts->map(fn (SpeakingPrompt $p) => [
            'id' => $p->id,
            'title' => $p->title,
            'category' => $p->category,
            'difficulty' => $p->difficulty,
            'word_count' => $p->wordCount(),
            'best_score' => ($best = $promptStats->get($p->id)?->best_score) !== null ? (int) $best : null,
            'attempt_count' => (int) ($promptStats->get($p->id)?->attempt_count ?? 0),
        ])->values()->all();

        return [
            'interactive_enabled' => true,
            'dual_camera_required' => false,
            'soft_skill_set' => $softSkillPayload,
            'speaking_prompts' => $speakingPayload,
        ];
    }
}
