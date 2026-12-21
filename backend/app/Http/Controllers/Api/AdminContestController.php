<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\College;
use App\Models\CompanyRecommendedProblem;
use App\Models\Contest;
use App\Models\ContestProblem;
use App\Models\ContestSubmission;
use App\Models\DriveCollegeMapping;
use App\Models\PlacementDrive;
use App\Models\Problem;
use App\Models\User;
use App\Services\ContestFinalizeService;
use App\Services\ContestReportService;
use App\Support\BranchAudience;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

/**
 * Mellow-internal-staff-only (role: admin_internal, superadmin) — contests
 * are platform-run and centrally curated, mirroring how companies/drives
 * are never auto-generated in this app. A contest starts in `draft` so its
 * problem set can be assembled privately (see Contest::STATUS_*) before
 * `publish()` makes it visible to students at all.
 *
 * Only ever creates/edits `general` and `company` contests — `daily` is
 * exclusively GenerateDailyContest's domain and `tpo_mock` is exclusively
 * TpoContestController's (see guardNotTpoMock() below), even though this
 * controller's index() still lists every contest type for Mellow's own
 * platform-wide oversight.
 */
class AdminContestController extends Controller
{
    public function targetColleges()
    {
        return response()->json([
            'colleges' => College::query()
                ->orderBy('name')
                ->get(['id', 'name', 'short_code', 'city']),
        ]);
    }

    public function index()
    {
        $contests = Contest::withCount('participants')
            ->with(['company:id,name,logo', 'placementDrive:id,title', 'owningCollege:id,name,short_code', 'colleges:id,name,short_code'])
            ->latest('start_at')
            ->get();

        return response()->json([
            'contests' => $contests->map(fn (Contest $c) => [
                ...$c->toArray(),
                'visibility_summary' => $c->visibilityCollegeSummary(),
                'college_ids' => $c->isCompanyContest() || (in_array($c->contest_type, [Contest::CONTEST_TYPE_GENERAL, Contest::CONTEST_TYPE_TALENT_POOL], true) && $c->audience_scope === Contest::AUDIENCE_SCOPE_COLLEGE)
                    ? $c->colleges->pluck('id')->values()
                    : null,
            ]),
        ]);
    }

    public function store(Request $request)
    {
        $isSuperAdmin = (bool) $request->user()?->isSuperAdmin();
        $allowedTypes = $isSuperAdmin
            ? [Contest::CONTEST_TYPE_GENERAL, Contest::CONTEST_TYPE_COMPANY, Contest::CONTEST_TYPE_TPO_MOCK]
            : [Contest::CONTEST_TYPE_GENERAL, Contest::CONTEST_TYPE_COMPANY];

        $validated = $request->validate([
            ...BranchAudience::rules(),
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'is_rated' => ['boolean'],
            'contest_type' => ['sometimes', Rule::in($allowedTypes)],
            'audience_scope' => ['sometimes', Rule::in(Contest::AUDIENCE_SCOPES)],
            'placement_drive_id' => ['required_if:contest_type,company', 'integer', 'exists:placement_drives,id'],
            'owning_college_id' => ['required_if:contest_type,tpo_mock', 'nullable', 'integer', 'exists:colleges,id'],
            'college_ids' => ['required_if:audience_scope,college', 'array'],
            'college_ids.*' => ['integer'],
        ]);

        $contestType = $validated['contest_type'] ?? Contest::CONTEST_TYPE_GENERAL;
        $audienceScope = $contestType === Contest::CONTEST_TYPE_GENERAL
            ? ($validated['audience_scope'] ?? Contest::AUDIENCE_SCOPE_ALL)
            : null;
        $companyId = null;
        $placementDriveId = null;
        $owningCollegeId = null;
        $collegeIds = [];

        if ($contestType === Contest::CONTEST_TYPE_COMPANY) {
            $drive = PlacementDrive::findOrFail($validated['placement_drive_id']);
            $companyId = $drive->company_id;
            $placementDriveId = $drive->id;
            $collegeIds = $this->validatedLiveCollegeIds($placementDriveId, $validated['college_ids'] ?? []);
        } elseif ($contestType === Contest::CONTEST_TYPE_TPO_MOCK) {
            $owningCollegeId = (int) $validated['owning_college_id'];
        } elseif ($audienceScope === Contest::AUDIENCE_SCOPE_COLLEGE) {
            $collegeIds = College::whereIn('id', $validated['college_ids'] ?? [])->pluck('id')->all();
            if ($collegeIds === []) {
                return response()->json([
                    'message' => 'Select at least one college when targeting specific colleges.',
                ], 422);
            }
        }

        $contest = Contest::create([
            'title' => $validated['title'],
            'slug' => Contest::uniqueSlug($validated['title']),
            'description' => $validated['description'] ?? null,
            'start_at' => $validated['start_at'],
            'end_at' => $validated['end_at'],
            'is_rated' => $contestType === Contest::CONTEST_TYPE_TPO_MOCK ? false : ($validated['is_rated'] ?? true),
            'status' => Contest::STATUS_DRAFT,
            'contest_type' => $contestType,
            'audience_scope' => $audienceScope,
            'company_id' => $companyId,
            'placement_drive_id' => $placementDriveId,
            'owning_college_id' => $owningCollegeId,
            'created_by' => $request->user()->id,
            'branch_audience' => BranchAudience::normalize($validated['branch_audience'] ?? null),
        ]);

        if ($contestType === Contest::CONTEST_TYPE_COMPANY || $audienceScope === Contest::AUDIENCE_SCOPE_COLLEGE) {
            $contest->colleges()->sync($collegeIds);
            $contest->load(['company:id,name,logo', 'colleges:id,name,short_code']);
        } elseif ($contestType === Contest::CONTEST_TYPE_TPO_MOCK) {
            $contest->load(['owningCollege:id,name,short_code']);
        }

        return response()->json([
            'contest' => [
                ...$contest->toArray(),
                'college_ids' => $contestType === Contest::CONTEST_TYPE_COMPANY || $audienceScope === Contest::AUDIENCE_SCOPE_COLLEGE
                    ? $contest->colleges->pluck('id')->values()
                    : null,
            ],
        ], 201);
    }

    /**
     * Replace a company contest's college targeting wholesale (a full sync,
     * not an add/remove pair) — this is what lets Ops narrow "Infosys is
     * live at two colleges" down to "but this contest is only for one" from
     * the Contests screen, without touching the underlying drive mapping at
     * all. Silently drops any submitted id that isn't currently a live
     * (approved + active) mapping for this contest's drive, rather than
     * rejecting the whole request — a college that went pending/declined
     * between page-load and save shouldn't block saving the rest.
     */
    public function updateColleges(Request $request, Contest $contest)
    {
        abort_unless(
            $contest->isCompanyContest()
                || (in_array($contest->contest_type, [Contest::CONTEST_TYPE_GENERAL, Contest::CONTEST_TYPE_TALENT_POOL], true)
                    && $contest->audience_scope === Contest::AUDIENCE_SCOPE_COLLEGE),
            422,
            'Only company contests and college-targeted general contests have selectable college visibility.'
        );

        $validated = $request->validate([
            'college_ids' => ['present', 'array'],
            'college_ids.*' => ['integer'],
        ]);

        $collegeIds = $contest->isCompanyContest()
            ? $this->validatedLiveCollegeIds($contest->placement_drive_id, $validated['college_ids'])
            : College::whereIn('id', $validated['college_ids'])->pluck('id')->all();

        $contest->colleges()->sync($collegeIds);

        return response()->json(['college_ids' => $contest->colleges()->pluck('colleges.id')]);
    }

    /** Intersects a requested set of college ids with the drive's currently live (approved + active) mappings — the only colleges a company contest may ever target. */
    private function validatedLiveCollegeIds(int $placementDriveId, array $requestedCollegeIds): array
    {
        $liveCollegeIds = DriveCollegeMapping::where('placement_drive_id', $placementDriveId)
            ->where('status', DriveCollegeMapping::STATUS_APPROVED)
            ->where('is_active', true)
            ->pluck('college_id')
            ->all();

        return array_values(array_intersect($requestedCollegeIds, $liveCollegeIds));
    }

    public function update(Request $request, Contest $contest)
    {
        $this->guardNotTpoMock($request, $contest);

        $validated = $request->validate([
            ...BranchAudience::rules(),
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_at' => ['sometimes', 'date'],
            'end_at' => ['sometimes', 'date', 'after:start_at'],
            'is_rated' => ['sometimes', 'boolean'],
            'status' => ['sometimes', Rule::in(Contest::STATUSES)],
            'owning_college_id' => ['sometimes', 'nullable', 'integer', 'exists:colleges,id'],
        ]);

        if ($contest->isTpoMock()) {
            unset($validated['is_rated']);
        }

        if (array_key_exists('branch_audience', $validated)) {
            $validated['branch_audience'] = BranchAudience::normalize($validated['branch_audience']);
        }

        $contest->update($validated);

        if ($contest->isTpoMock()) {
            ActivityLog::record($request->user(), 'Updated mock contest', 'Contest', $contest->title);
        }

        return response()->json([
            'contest' => $contest->fresh(['company:id,name,logo', 'placementDrive:id,title', 'owningCollege:id,name,short_code', 'colleges:id,name,short_code']),
        ]);
    }

    public function destroy(Request $request, Contest $contest)
    {
        $this->guardNotTpoMock($request, $contest);

        $isSuperAdmin = (bool) $request->user()?->isSuperAdmin();
        if (! $isSuperAdmin && $contest->status !== Contest::STATUS_DRAFT && $contest->participants()->exists()) {
            return response()->json([
                'message' => 'Only draft contests (or contests with zero participants) can be deleted here.',
            ], 422);
        }

        $title = $contest->title;
        $type = $contest->contest_type;

        DB::transaction(function () use ($contest): void {
            $contest->contestSubmissions()->delete();
            $contest->participants()->delete();
            $contest->contestProblems()->delete();
            $contest->colleges()->detach();
            $contest->delete();
        });

        ActivityLog::record($request->user(), 'Deleted contest', 'Contest', $title, ['contest_type' => $type]);

        return response()->json(['message' => "\"{$title}\" deleted."]);
    }

    public function duplicate(Request $request, Contest $contest)
    {
        $this->guardNotTpoMock($request, $contest);

        $title = $contest->title.' (Copy)';
        $copy = Contest::create([
            'title' => $title,
            'slug' => Contest::uniqueSlug($title),
            'description' => $contest->description,
            'start_at' => now()->addDays(7)->setTime(10, 0),
            'end_at' => now()->addDays(7)->setTime(12, 0),
            'is_rated' => $contest->isTpoMock() ? false : $contest->is_rated,
            'status' => Contest::STATUS_DRAFT,
            'contest_type' => $contest->contest_type,
            'audience_scope' => $contest->audience_scope,
            'company_id' => $contest->company_id,
            'placement_drive_id' => $contest->placement_drive_id,
            'owning_college_id' => $contest->owning_college_id,
            'created_by' => $request->user()->id,
            'branch_audience' => $contest->branch_audience,
        ]);

        if ($contest->colleges()->exists()) {
            $copy->colleges()->sync($contest->colleges()->pluck('colleges.id')->all());
        }

        foreach ($contest->contestProblems()->orderBy('display_order')->get() as $cp) {
            ContestProblem::create([
                'contest_id' => $copy->id,
                'problem_id' => $cp->problem_id,
                'points' => $cp->points,
                'display_order' => $cp->display_order,
            ]);
        }

        ActivityLog::record($request->user(), 'Duplicated contest', 'Contest', $copy->title);

        return response()->json([
            'contest' => $copy->loadCount('participants')->load(['company:id,name,logo', 'placementDrive:id,title', 'owningCollege:id,name,short_code', 'colleges:id,name,short_code']),
        ], 201);
    }

    public function report(Contest $contest, ContestReportService $report)
    {
        return response()->json($report->detailedReport($contest));
    }

    public function downloadReport(Request $request, Contest $contest, ContestReportService $report)
    {
        $payload = $report->detailedReport($contest);
        if (Schema::hasColumn('contests', 'last_report_exported_at')) {
            $contest->forceFill(['last_report_exported_at' => now()])->save();
        }
        ActivityLog::record($request->user(), 'Downloaded contest report (CSV)', 'Contest', $contest->title);

        $csv = $report->formatCsv($payload);
        $safeSlug = preg_replace('/[^a-z0-9\-]+/i', '-', $contest->slug) ?: 'contest';

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"contest-report-{$safeSlug}.csv\"",
            'Cache-Control' => 'no-store, private',
        ]);
    }

    public function problems(Contest $contest)
    {
        return response()->json([
            'problems' => $contest->contestProblems()
                ->with(Problem::contestSummaryRelation())
                ->orderBy('display_order')
                ->get(),
        ]);
    }

    public function storeProblem(Request $request, Contest $contest)
    {
        $this->guardNotTpoMock($request, $contest);

        $validated = $request->validate([
            'problem_id' => ['required', 'integer', 'exists:problems,id'],
            'points' => ['required', 'integer', 'min:1'],
            'display_order' => ['nullable', 'integer', 'min:0'],
        ]);

        // A company contest's whole point is relevance — every attached
        // problem must already be tagged to that company (see
        // AdminCompanyController::storeRecommendedProblem), never picked
        // from the full 600+ bank ad hoc.
        if ($contest->isCompanyContest()) {
            $problem = Problem::findOrFail($validated['problem_id']);
            $isRecommended = CompanyRecommendedProblem::where('company_id', $contest->company_id)
                ->where('problem_slug', $problem->slug)
                ->exists();

            if (! $isRecommended) {
                return response()->json([
                    'message' => "This problem isn't tagged to {$contest->company->name}. Tag it under that company's Recommended Problems first.",
                ], 422);
            }
        }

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

    /**
     * 422 once the contest has started or any submission exists against
     * this problem — removing it after either point would silently corrupt
     * graded history for anyone who already attempted it.
     */
    public function destroyProblem(Request $request, Contest $contest, ContestProblem $contestProblem)
    {
        $this->guardNotTpoMock($request, $contest);

        abort_unless($contestProblem->contest_id === $contest->id, 404);

        $isSuperAdmin = (bool) $request->user()?->isSuperAdmin();
        if (! $isSuperAdmin && $contest->hasStarted()) {
            return response()->json(['message' => 'Cannot remove a problem after the contest has started.'], 422);
        }

        if (ContestSubmission::where('contest_problem_id', $contestProblem->id)->exists()) {
            return response()->json(['message' => 'Cannot remove a problem that already has submissions.'], 422);
        }

        $contestProblem->delete();

        return response()->json(['message' => 'Problem removed from contest.']);
    }

    /**
     * Manual trigger — calls the exact same service the scheduled
     * `contests:finalize` command calls, so there is one source of truth
     * for scoring/rating regardless of which path invoked it. Safe to hit
     * more than once (idempotent via Contest::finalized_at).
     */
    public function finalize(Request $request, Contest $contest, ContestFinalizeService $service)
    {
        $this->guardNotTpoMock($request, $contest);

        if (! $contest->hasEnded()) {
            return response()->json(['message' => 'This contest has not ended yet.'], 422);
        }

        return response()->json($service->finalize($contest));
    }

    /**
     * A tpo_mock contest belongs primarily to the owning college's TPO,
     * while SuperAdmin holds full override authority to edit, manage problems,
     * finalize, duplicate, or delete any mock or platform contest.
     */
    private function guardNotTpoMock(Request $request, Contest $contest): void
    {
        if ($contest->isTpoMock() && ! $request->user()?->isSuperAdmin()) {
            abort(403, 'This is a TPO mock contest — only its owning college TPO or a Superadmin can manage it.');
        }
    }

    /**
     * Same report TpoContestController exposes to a contest's own TPO, for
     * any contest platform-wide — including a college's tpo_mock contest,
     * deliberately NOT behind guardNotTpoMock(): that guard blocks
     * mutation of someone else's practice contest, but read-only oversight
     * of what happened in it is exactly what index() already extends to
     * every contest type.
     */
    public function participants(Contest $contest, ContestReportService $report)
    {
        return response()->json(['participants' => $report->participants($contest)]);
    }

    public function participantSubmissions(Contest $contest, User $student, ContestReportService $report)
    {
        return response()->json(['submissions' => $report->participantSubmissions($contest, $student)]);
    }
}
