<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Contest;
use App\Models\ContestProblem;
use App\Models\ContestSubmission;
use App\Models\PlacementDrive;
use App\Models\Problem;
use App\Models\User;
use App\Services\ContestFinalizeService;
use App\Services\ContestReportService;
use App\Services\NotificationService;
use App\Support\BranchAudience;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

/**
 * College-TPO-only: a TPO's own private practice ("mock") contests for their
 * own students, entirely separate from Mellow's platform-run contests (see
 * AdminContestController). Every method here scopes strictly to
 * `contest_type = tpo_mock` AND `owning_college_id = $request->user()->college_id`
 * — a TPO can never see, let alone edit, another college's mock contest, nor
 * any `general`/`daily`/`company` contest Mellow owns.
 *
 * Deliberately never rated (`is_rated` is hard-coded false on create and
 * simply not accepted on update) — a TPO's own mock round must never move a
 * student's platform-wide competitive rating, only Mellow-run contests do
 * that. Problems may be picked from the entire shared bank (no company-tag
 * restriction the way AdminContestController enforces for `company`
 * contests) since a mock round is generic interview practice, not tied to
 * one employer.
 */
class TpoContestController extends Controller
{
    public function index(Request $request)
    {
        return response()->json([
            'contests' => $this->ownedContests($request)->withCount('participants')->latest('start_at')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $collegeId = $request->user()->college_id;

        if (! $collegeId) {
            return response()->json(['message' => 'Your account is not linked to a college.'], 422);
        }

        $validated = $request->validate([
            ...BranchAudience::rules(),
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'placement_drive_id' => ['nullable', 'integer', 'exists:placement_drives,id'],
        ]);

        $placementDriveId = $this->resolveAuthorizedPlacementDriveId($collegeId, $validated['placement_drive_id'] ?? null);

        $contest = Contest::create([
            'title' => $validated['title'],
            'slug' => Contest::uniqueSlug($validated['title']),
            'description' => $validated['description'] ?? null,
            'start_at' => $validated['start_at'],
            'end_at' => $validated['end_at'],
            'is_rated' => false,
            'status' => Contest::STATUS_DRAFT,
            'contest_type' => Contest::CONTEST_TYPE_TPO_MOCK,
            'owning_college_id' => $collegeId,
            'placement_drive_id' => $placementDriveId,
            'created_by' => $request->user()->id,
            'branch_audience' => BranchAudience::normalize($validated['branch_audience'] ?? null),
        ]);

        return response()->json(['contest' => $contest], 201);
    }

    public function update(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        $validated = $request->validate([
            ...BranchAudience::rules(),
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_at' => ['sometimes', 'date'],
            'end_at' => ['sometimes', 'date', 'after:start_at'],
            'status' => ['sometimes', Rule::in(Contest::STATUSES)],
            'placement_drive_id' => ['nullable', 'integer', 'exists:placement_drives,id'],
        ]);

        if (array_key_exists('placement_drive_id', $validated)) {
            $validated['placement_drive_id'] = $this->resolveAuthorizedPlacementDriveId(
                (int) $request->user()->college_id,
                $validated['placement_drive_id']
            );
        }

        if (array_key_exists('branch_audience', $validated)) {
            $validated['branch_audience'] = BranchAudience::normalize($validated['branch_audience']);
        }

        $contest->update($validated);

        return response()->json(['contest' => $contest->fresh()]);
    }

    public function problems(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        return response()->json([
            'problems' => $contest->contestProblems()
                ->with(Problem::contestSummaryRelation())
                ->orderBy('display_order')
                ->get(),
        ]);
    }

    public function storeProblem(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        $validated = $request->validate([
            'problem_id' => ['required', 'integer', 'exists:problems,id'],
            'points' => ['required', 'integer', 'min:1'],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $problem = Problem::findOrFail($validated['problem_id']);
        $collegeId = (int) $request->user()->college_id;
        abort_unless(
            $problem->isPublicPractice() || (int) $problem->created_by_college_id === $collegeId,
            404
        );

        $contestProblem = ContestProblem::create([
            'contest_id' => $contest->id,
            'problem_id' => $validated['problem_id'],
            'points' => $validated['points'],
            'display_order' => $validated['display_order'] ?? $contest->contestProblems()->count(),
        ]);

        return response()->json([
            'contest_problem' => $contestProblem->load(Problem::contestSummaryRelation()),
        ], 201);
    }

    public function destroyProblem(Request $request, Contest $contest, ContestProblem $contestProblem)
    {
        $this->authorizeOwnership($request, $contest);

        abort_unless($contestProblem->contest_id === $contest->id, 404);

        if ($contest->hasStarted()) {
            return response()->json(['message' => 'Cannot remove a problem after the contest has started.'], 422);
        }

        if (ContestSubmission::where('contest_problem_id', $contestProblem->id)->exists()) {
            return response()->json(['message' => 'Cannot remove a problem that already has submissions.'], 422);
        }

        $contestProblem->delete();

        return response()->json(['message' => 'Problem removed from contest.']);
    }

    /** Same idempotent finalize path AdminContestController uses — is_rated is always false here, so this only ever computes ranks, never rating deltas. */
    public function finalize(Request $request, Contest $contest, ContestFinalizeService $service)
    {
        $this->authorizeOwnership($request, $contest);

        if (! $contest->hasEnded()) {
            return response()->json(['message' => 'This contest has not ended yet.'], 422);
        }

        return response()->json($service->finalize($contest));
    }

    /**
     * The report a TPO opens to see how their own mock contest actually
     * went — every registrant, ranked, with score and penalty. Previously
     * nonexistent: the mock-contests list only ever showed a bare
     * `participants_count`.
     */
    /**
     * College-wide overview of all mock contests owned by this TPO's college
     * with participation, avg score, highest score, and proctoring health.
     */
    public function reportsOverview(Request $request, ContestReportService $report)
    {
        $collegeId = (int) $request->user()->college_id;
        if (! $collegeId) {
            return response()->json(['message' => 'Your account is not linked to a college.'], 422);
        }

        return response()->json($report->collegeContestsOverview($collegeId));
    }

    /**
     * Full contest-wise report for one mock contest (strictly college-scoped):
     * KPIs, per-problem solve rates, branch/section breakdowns, proctoring risk,
     * per-student Q1..Qn results, and absent college students.
     */
    public function report(Request $request, Contest $contest, ContestReportService $report)
    {
        $this->authorizeOwnership($request, $contest);

        $branch = $request->query('branch');
        $section = $request->query('section');
        $studyYear = $request->query('study_year');

        return response()->json($report->detailedReport($contest, [
            'branch' => is_string($branch) && $branch !== '' ? $branch : null,
            'section' => is_string($section) && $section !== '' ? $section : null,
            'study_year' => is_numeric($studyYear) ? (int) $studyYear : null,
        ]));
    }

    /**
     * Stream a UTF-8 BOM CSV spreadsheet of one mock contest's complete result.
     */
    public function downloadReport(Request $request, Contest $contest, ContestReportService $report)
    {
        $this->authorizeOwnership($request, $contest);

        $branch = $request->query('branch');
        $section = $request->query('section');
        $studyYear = $request->query('study_year');

        $payload = $report->detailedReport($contest, [
            'branch' => is_string($branch) && $branch !== '' ? $branch : null,
            'section' => is_string($section) && $section !== '' ? $section : null,
            'study_year' => is_numeric($studyYear) ? (int) $studyYear : null,
        ]);

        if (Schema::hasColumn('contests', 'last_report_exported_at')) {
            $contest->forceFill(['last_report_exported_at' => now()])->save();
        }

        ActivityLog::record($request->user(), 'Downloaded mock contest report (CSV)', 'Contest', $contest->title);

        $csv = $report->formatCsv($payload);
        $safeSlug = preg_replace('/[^a-z0-9\-]+/i', '-', $contest->slug) ?: 'mock-contest';
        $filename = "mock-contest-report-{$safeSlug}.csv";

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-store, private',
        ]);
    }

    /**
     * Record last export timestamp when TPO exports client-side Excel/PDF.
     */
    public function markReportExported(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        if (Schema::hasColumn('contests', 'last_report_exported_at')) {
            $contest->forceFill(['last_report_exported_at' => now()])->save();
        }

        return response()->json([
            'last_report_exported_at' => $contest->last_report_exported_at?->toIso8601String(),
        ]);
    }

    public function participants(Request $request, Contest $contest, ContestReportService $report)
    {
        $this->authorizeOwnership($request, $contest);

        return response()->json(['participants' => $report->participants($contest)]);
    }

    /**
     * One participant's full per-problem submission trail for this contest,
     * including the actual code they submitted (see
     * ContestReportService::participantSubmissions()'s docblock for why
     * that's safe to include inline here but not in a multi-row listing).
     * `$student` scoped to the SAME college as the contest — a TPO viewing
     * a participant id that belongs to a different college's student (which
     * shouldn't be possible via this UI, but ids are still guessable)
     * quietly 404s rather than leaking that account exists.
     */
    public function participantSubmissions(Request $request, Contest $contest, User $student, ContestReportService $report)
    {
        $this->authorizeOwnership($request, $contest);

        abort_unless($student->college_id === $contest->owning_college_id, 404);

        return response()->json(['submissions' => $report->participantSubmissions($contest, $student)]);
    }

    public function destroy(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        if ($contest->status !== Contest::STATUS_DRAFT && $contest->participants()->exists()) {
            return response()->json([
                'message' => 'Only draft contests (or contests with zero participants) can be deleted. Cancel active contests instead.',
            ], 422);
        }

        $title = $contest->title;
        $contest->delete();

        ActivityLog::record($request->user(), 'Deleted mock contest', 'Contest', $title);

        return response()->json(['message' => "{$title} deleted."]);
    }

    public function duplicate(Request $request, Contest $contest)
    {
        $this->authorizeOwnership($request, $contest);

        $title = $contest->title.' (Copy)';
        $copy = Contest::create([
            'title' => $title,
            'slug' => Contest::uniqueSlug($title),
            'description' => $contest->description,
            'start_at' => now()->addDays(7)->setTime(10, 0),
            'end_at' => now()->addDays(7)->setTime(12, 0),
            'is_rated' => false,
            'status' => Contest::STATUS_DRAFT,
            'contest_type' => Contest::CONTEST_TYPE_TPO_MOCK,
            'owning_college_id' => $contest->owning_college_id,
            'created_by' => $request->user()->id,
            'branch_audience' => $contest->branch_audience,
        ]);

        foreach ($contest->contestProblems()->orderBy('display_order')->get() as $cp) {
            ContestProblem::create([
                'contest_id' => $copy->id,
                'problem_id' => $cp->problem_id,
                'points' => $cp->points,
                'display_order' => $cp->display_order,
            ]);
        }

        ActivityLog::record($request->user(), 'Duplicated mock contest', 'Contest', $copy->title);

        return response()->json(['contest' => $copy->loadCount('participants')], 201);
    }

    public function announce(Request $request, Contest $contest, NotificationService $notifications)
    {
        $this->authorizeOwnership($request, $contest);

        abort_unless($contest->status === Contest::STATUS_PUBLISHED, 422, 'Publish the contest before sending student announcements.');

        $studentsQuery = User::where('college_id', $contest->owning_college_id)
            ->where('role', User::ROLE_USER)
            ->where('is_blocked', false);

        if (! empty($contest->branch_audience)) {
            $studentsQuery->forBranchAudience($contest->branch_audience);
        }

        $startLabel = $contest->start_at?->timezone(config('app.timezone', 'Asia/Kolkata'))->format('d M Y, h:i A');
        $body = $startLabel
            ? "Starts {$startLabel}. Check your Contests tab to register and practice."
            : 'Open now on your Contests tab.';

        $sent = $notifications->notifyMany(
            $studentsQuery,
            NotificationType::AssessmentScheduled,
            "Mock Contest: {$contest->title}",
            $body,
            [
                'url' => '/dashboard/contests',
                'actor' => $request->user(),
            ]
        );

        ActivityLog::record($request->user(), 'Announced mock contest to students', 'Contest', $contest->title, ['notified' => $sent]);

        return response()->json([
            'notified' => $sent,
            'message' => "In-app notification sent to {$sent} eligible student(s).",
        ]);
    }

    private function ownedContests(Request $request)
    {
        return Contest::where('contest_type', Contest::CONTEST_TYPE_TPO_MOCK)
            ->where('owning_college_id', $request->user()->college_id);
    }

    private function resolveAuthorizedPlacementDriveId(int $collegeId, mixed $driveId): ?int
    {
        if ($driveId === null || $driveId === '') {
            return null;
        }

        $drive = PlacementDrive::findOrFail((int) $driveId);
        abort_unless($drive->isAccessibleToCollege($collegeId), 403, 'You can only link placement drives accessible to your college.');

        return $drive->id;
    }

    private function authorizeOwnership(Request $request, Contest $contest): void
    {
        abort_unless(
            $contest->isTpoMock() && $contest->owning_college_id === $request->user()->college_id,
            404
        );
    }
}
