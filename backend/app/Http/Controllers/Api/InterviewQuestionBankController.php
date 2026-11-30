<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InterviewQuestionBank;
use App\Models\InterviewResponse;
use App\Support\InterviewDiscipline;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Read-only browse of the active question bank, shared by every authoring
 * role (Ops/TPO/Company) to pick questions to attach to their own
 * interview — mirrors ProblemController::index()'s "hand-pick public
 * fields" posture: `notes_for_reviewer` is internal review guidance and
 * never returned here.
 */
class InterviewQuestionBankController extends Controller
{
    public function index(Request $request)
    {
        $query = InterviewQuestionBank::where('is_active', true);

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        // Picking questions for a core-branch interview: that branch's own questions, plus the common non-technical ones
        // (behavioural, HR, situational…). A software technical question has no place in an ECE interview, and is left out.
        if ($discipline = $request->query('discipline')) {
            abort_unless(in_array($discipline, InterviewDiscipline::families(), true), 422, 'Unknown branch family.');
            $query->where(fn ($q) => $q->where('discipline', $discipline)->orWhere(fn ($common) => $common->whereNull('discipline')->where('category', '!=', InterviewQuestionBank::CATEGORY_TECHNICAL)));
        }

        return response()->json([
            'questions' => $query->orderBy('category')->orderBy('id')
                ->get(['id', 'question_text', 'category', 'difficulty', 'expected_duration_seconds', 'tags', 'discipline']),
        ]);
    }

    /**
     * Allows the question's author (TPO/Company/Ops) to polish a newly AI-generated question's
     * wording, difficulty, answer budget, or rubric before candidates answer it.
     */
    public function update(Request $request, InterviewQuestionBank $interviewQuestionBank)
    {
        $user = $request->user();
        $isOwner = (int) $interviewQuestionBank->created_by === (int) $user->id;
        abort_unless($isOwner || $user->isMellowStaff() || $user->isSuperAdmin(), 403, 'You can only edit questions you authored.');

        $hasResponses = InterviewResponse::whereHas('interviewQuestion', fn ($q) => $q->where('interview_question_bank_id', $interviewQuestionBank->id))->exists();
        if ($hasResponses) {
            return response()->json(['message' => 'This question already has candidate answers and cannot be edited.'], 422);
        }

        $validated = $request->validate([
            'question_text' => ['sometimes', 'string', 'min:5', 'max:1000'],
            'difficulty' => ['sometimes', Rule::in(InterviewQuestionBank::DIFFICULTIES)],
            'expected_duration_seconds' => ['sometimes', 'integer', 'min:60', 'max:300'],
            'notes_for_reviewer' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        $interviewQuestionBank->update($validated);

        return response()->json(['question' => $interviewQuestionBank->fresh()]);
    }
}
