<?php

namespace App\Services;

use App\Models\College;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\ContestSubmission;
use App\Models\IntegritySession;
use App\Models\ProctoringSession;
use App\Models\SoftSkillAssessmentQuestion;
use App\Models\SoftSkillProctoringSession;
use App\Models\SoftSkillSession;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The report a contest's creator opens to see how it actually went —
 * covers both lightweight participant drill-downs and full contest-wise
 * analytics + downloadable reports scoped to the college's own students.
 */
class ContestReportService
{
    /**
     * One row per registrant, ranked field intact (null for anyone in an
     * un-finalized contest — see ContestFinalizeService) plus enough of
     * their own identity for a report table (name, roll number, section) so
     * a TPO doesn't need a second lookup per row.
     */
    public function participants(Contest $contest): Collection
    {
        $softSkillSessionsByUser = collect();
        if ($contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null) {
            $softSkillSessionsByUser = SoftSkillSession::where('soft_skill_assessment_id', $contest->soft_skill_assessment_id)
                ->orderByDesc('score_percent')
                ->get()
                ->groupBy('user_id');
        }

        return ContestParticipant::where('contest_id', $contest->id)
            ->with('user:id,name,email,roll_number,branch,section')
            ->orderByRaw('rank IS NULL, rank ASC')
            ->get()
            ->map(function (ContestParticipant $p) use ($contest, $softSkillSessionsByUser) {
                $userSessions = $softSkillSessionsByUser->get($p->user_id, collect());
                $completed = $userSessions->where('status', SoftSkillSession::STATUS_COMPLETED);
                $bestSession = $completed->sortByDesc('score_percent')->first();

                return [
                    'participant_id' => $p->id,
                    'user_id' => $p->user->id,
                    'name' => $p->user->name,
                    'email' => $p->user->email,
                    'roll_number' => $p->user->roll_number,
                    'branch' => $p->user->branch,
                    'section' => $p->user->section,
                    'registered_at' => $p->registered_at,
                    'score' => $contest->isSoftSkillsFormat() && $bestSession
                        ? (int) round((float) $bestSession->score_percent)
                        : $p->score,
                    'penalty_minutes' => $p->penalty_minutes,
                    'rank' => $p->rank,
                    'rating_before' => $p->rating_before,
                    'rating_after' => $p->rating_after,
                    ...($contest->isSoftSkillsFormat() ? [
                        'soft_skill_score_percent' => $bestSession ? (float) $bestSession->score_percent : null,
                        'soft_skill_passed' => $bestSession ? (bool) $bestSession->passed : null,
                        'soft_skill_attempts' => $completed->count(),
                        'soft_skill_category_breakdown' => $bestSession?->category_breakdown,
                    ] : []),
                ];
            })
            ->values();
    }

    /**
     * One participant's full per-problem submission trail for this contest
     * — every attempt, not just the accepted one, since a wrong attempt is
     * exactly what a penalty-minute review needs to see.
     */
    public function participantSubmissions(Contest $contest, User $student): Collection
    {
        if ($contest->isSoftSkillsFormat()) {
            return collect();
        }

        return $contest->contestSubmissions()
            ->where('user_id', $student->id)
            ->with('contestProblem.problem:id,slug,title')
            ->orderBy('submitted_at')
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'problem_title' => $s->contestProblem->problem->title,
                'problem_slug' => $s->contestProblem->problem->slug,
                'language' => $s->language,
                'status' => $s->status,
                'points_awarded' => $s->points_awarded,
                'submitted_at' => $s->submitted_at,
            ])
            ->values();
    }

    /**
     * College-wide overview across every mock contest created by this college's TPO.
     *
     * @return array<string, mixed>
     */
    public function collegeContestsOverview(int $collegeId): array
    {
        $college = College::select('id', 'name', 'city', 'state')->find($collegeId);
        $hasExportCol = Schema::hasColumn('contests', 'last_report_exported_at');

        $contests = Contest::where('contest_type', Contest::CONTEST_TYPE_TPO_MOCK)
            ->where('owning_college_id', $collegeId)
            ->orderByDesc('start_at')
            ->get();

        if ($contests->isEmpty()) {
            return [
                'college' => $college ? $college->only(['id', 'name', 'city', 'state']) : null,
                'overall' => [
                    'total_contests' => 0,
                    'live_contests' => 0,
                    'completed_contests' => 0,
                    'total_registrations' => 0,
                    'total_appeared' => 0,
                    'total_submissions' => 0,
                    'overall_avg_score_pct' => 0.0,
                    'flagged_sessions' => 0,
                ],
                'contests' => [],
            ];
        }

        $contestIds = $contests->pluck('id')->all();
        $softSkillIds = $contests->pluck('soft_skill_assessment_id')->filter()->unique()->values()->all();

        $softSkillQuestionAggs = $softSkillIds !== []
            ? SoftSkillAssessmentQuestion::whereIn('soft_skill_assessment_id', $softSkillIds)
                ->select('soft_skill_assessment_id', DB::raw('COUNT(*) as question_count'))
                ->groupBy('soft_skill_assessment_id')
                ->get()
                ->keyBy('soft_skill_assessment_id')
            : collect();

        $softSkillSessionAggs = $softSkillIds !== []
            ? DB::table('soft_skill_sessions as ss')
                ->join('users as u', 'u.id', '=', 'ss.user_id')
                ->whereIn('ss.soft_skill_assessment_id', $softSkillIds)
                ->where('u.college_id', $collegeId)
                ->select(
                    'ss.soft_skill_assessment_id',
                    DB::raw('COUNT(DISTINCT ss.user_id) as appeared_users'),
                    DB::raw('COUNT(*) as total_attempts'),
                    DB::raw("SUM(CASE WHEN ss.status = 'completed' THEN 1 ELSE 0 END) as completed_attempts"),
                    DB::raw("COALESCE(AVG(CASE WHEN ss.status = 'completed' THEN ss.score_percent END), 0) as avg_score"),
                    DB::raw("COALESCE(MAX(CASE WHEN ss.status = 'completed' THEN ss.score_percent END), 0) as highest_score"),
                    DB::raw("SUM(CASE WHEN ss.status = 'completed' AND ss.passed = 1 THEN 1 ELSE 0 END) as passed_attempts")
                )
                ->groupBy('ss.soft_skill_assessment_id')
                ->get()
                ->keyBy('soft_skill_assessment_id')
            : collect();

        $problemAggs = ContestProblem::whereIn('contest_id', $contestIds)
            ->select('contest_id', DB::raw('COUNT(*) as problem_count'), DB::raw('COALESCE(SUM(points), 0) as total_points'))
            ->groupBy('contest_id')
            ->get()
            ->keyBy('contest_id');

        $participantAggs = DB::table('contest_participants as cp')
            ->join('users as u', 'u.id', '=', 'cp.user_id')
            ->whereIn('cp.contest_id', $contestIds)
            ->where('u.college_id', $collegeId)
            ->select(
                'cp.contest_id',
                DB::raw('COUNT(*) as registered_count'),
                DB::raw('COALESCE(AVG(cp.score), 0) as avg_score'),
                DB::raw('COALESCE(MAX(cp.score), 0) as highest_score'),
                DB::raw('SUM(CASE WHEN cp.score > 0 THEN 1 ELSE 0 END) as solved_any_count')
            )
            ->groupBy('cp.contest_id')
            ->get()
            ->keyBy('contest_id');

        $submissionAggs = DB::table('contest_submissions as cs')
            ->join('users as u', 'u.id', '=', 'cs.user_id')
            ->whereIn('cs.contest_id', $contestIds)
            ->where('u.college_id', $collegeId)
            ->select(
                'cs.contest_id',
                DB::raw('COUNT(*) as total_submissions'),
                DB::raw('COUNT(DISTINCT cs.user_id) as submitted_users'),
                DB::raw("SUM(CASE WHEN cs.status = 'accepted' THEN 1 ELSE 0 END) as accepted_submissions")
            )
            ->groupBy('cs.contest_id')
            ->get()
            ->keyBy('contest_id');

        $proctoringAggs = DB::table('proctoring_sessions as ps')
            ->join('contest_participants as cp', 'cp.id', '=', 'ps.contest_participant_id')
            ->join('users as u', 'u.id', '=', 'cp.user_id')
            ->whereIn('cp.contest_id', $contestIds)
            ->where('u.college_id', $collegeId)
            ->select(
                'cp.contest_id',
                DB::raw('COUNT(*) as started_count'),
                DB::raw("SUM(CASE WHEN ps.violation_count > 0 OR ps.status = 'locked' THEN 1 ELSE 0 END) as flagged_count"),
                DB::raw("SUM(CASE WHEN ps.status = 'locked' THEN 1 ELSE 0 END) as locked_count")
            )
            ->groupBy('cp.contest_id')
            ->get()
            ->keyBy('contest_id');

        $totalRegistrations = 0;
        $totalAppeared = 0;
        $totalSubmissions = 0;
        $flaggedSessions = 0;
        $pctValues = [];
        $liveCount = 0;
        $completedCount = 0;

        $rows = $contests->map(function (Contest $c) use (
            $problemAggs,
            $participantAggs,
            $submissionAggs,
            $proctoringAggs,
            $softSkillQuestionAggs,
            $softSkillSessionAggs,
            $hasExportCol,
            &$totalRegistrations,
            &$totalAppeared,
            &$totalSubmissions,
            &$flaggedSessions,
            &$pctValues,
            &$liveCount,
            &$completedCount
        ) {
            $pAgg = $problemAggs->get($c->id);
            $partAgg = $participantAggs->get($c->id);
            $subAgg = $submissionAggs->get($c->id);
            $procAgg = $proctoringAggs->get($c->id);
            $isSoftSkills = $c->isSoftSkillsFormat() && $c->soft_skill_assessment_id !== null;
            $ssQ = $isSoftSkills ? $softSkillQuestionAggs->get($c->soft_skill_assessment_id) : null;
            $ssS = $isSoftSkills ? $softSkillSessionAggs->get($c->soft_skill_assessment_id) : null;

            $problemCount = $isSoftSkills ? (int) ($ssQ->question_count ?? 0) : (int) ($pAgg->problem_count ?? 0);
            $maxPoints = $isSoftSkills ? 100 : (int) ($pAgg->total_points ?? 0);
            $registered = max((int) ($partAgg->registered_count ?? 0), $isSoftSkills ? (int) ($ssS->appeared_users ?? 0) : 0);
            $appeared = $isSoftSkills
                ? (int) ($ssS->appeared_users ?? 0)
                : max((int) ($procAgg->started_count ?? 0), (int) ($subAgg->submitted_users ?? 0));
            $avgScore = $isSoftSkills ? round((float) ($ssS->avg_score ?? 0), 1) : round((float) ($partAgg->avg_score ?? 0), 1);
            $highestScore = $isSoftSkills ? (int) round((float) ($ssS->highest_score ?? 0)) : (int) ($partAgg->highest_score ?? 0);
            $avgPct = $maxPoints > 0 && $registered > 0 ? round(($avgScore / $maxPoints) * 100, 1) : 0.0;
            $subCount = $isSoftSkills ? (int) ($ssS->total_attempts ?? 0) : (int) ($subAgg->total_submissions ?? 0);
            $flagged = (int) ($procAgg->flagged_count ?? 0);
            $locked = (int) ($procAgg->locked_count ?? 0);
            $phase = $this->contestPhase($c);

            if ($phase === 'live') {
                $liveCount++;
            } elseif (in_array($phase, ['ended', 'finalized'], true)) {
                $completedCount++;
            }

            $totalRegistrations += $registered;
            $totalAppeared += $appeared;
            $totalSubmissions += $subCount;
            $flaggedSessions += $flagged;
            if ($registered > 0 && $maxPoints > 0) {
                $pctValues[] = $avgPct;
            }

            return [
                'id' => $c->id,
                'title' => $c->title,
                'slug' => $c->slug,
                'description' => $c->description,
                'contest_format' => $c->contest_format ?? Contest::FORMAT_CODING,
                'start_at' => $c->start_at?->toIso8601String(),
                'end_at' => $c->end_at?->toIso8601String(),
                'status' => $c->status,
                'phase' => $phase,
                'finalized_at' => $c->finalized_at?->toIso8601String(),
                'last_report_exported_at' => $hasExportCol ? $c->last_report_exported_at?->toIso8601String() : null,
                'branch_audience' => $c->branch_audience,
                'problem_count' => $problemCount,
                'total_points' => $maxPoints,
                'registered_count' => $registered,
                'appeared_count' => $appeared,
                'solved_any_count' => $isSoftSkills ? (int) ($ssS->passed_attempts ?? 0) : (int) ($partAgg->solved_any_count ?? 0),
                'avg_score' => $avgScore,
                'avg_score_pct' => $avgPct,
                'highest_score' => $highestScore,
                'total_submissions' => $subCount,
                'accepted_submissions' => $isSoftSkills ? (int) ($ssS->completed_attempts ?? 0) : (int) ($subAgg->accepted_submissions ?? 0),
                'flagged_count' => $flagged,
                'locked_count' => $locked,
            ];
        })->values()->all();

        $overallAvgPct = count($pctValues) > 0 ? round(array_sum($pctValues) / count($pctValues), 1) : 0.0;

        return [
            'college' => $college ? $college->only(['id', 'name', 'city', 'state']) : null,
            'overall' => [
                'total_contests' => count($rows),
                'live_contests' => $liveCount,
                'completed_contests' => $completedCount,
                'total_registrations' => $totalRegistrations,
                'total_appeared' => $totalAppeared,
                'total_submissions' => $totalSubmissions,
                'overall_avg_score_pct' => $overallAvgPct,
                'flagged_sessions' => $flaggedSessions,
            ],
            'contests' => $rows,
        ];
    }

    /**
     * Full contest-wise report for one TPO mock contest (college-scoped).
     *
     * @param  array{branch?: ?string, section?: ?string, study_year?: ?int}  $filters
     * @return array<string, mixed>
     */
    public function detailedReport(Contest $contest, array $filters = []): array
    {
        if ($contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null) {
            return $this->detailedSoftSkillsReport($contest, $filters);
        }

        $collegeId = (int) ($contest->owning_college_id ?? 0);
        $college = $collegeId > 0 ? College::select('id', 'name', 'city', 'state')->find($collegeId) : null;
        $hasExportCol = Schema::hasColumn('contests', 'last_report_exported_at');

        $contestProblems = $contest->contestProblems()
            ->with('problem:id,slug,title,difficulty,problem_type')
            ->orderBy('display_order')
            ->get();

        $totalPoints = (int) $contestProblems->sum('points');
        $problemCount = $contestProblems->count();

        $participantsQuery = ContestParticipant::where('contest_id', $contest->id)
            ->whereHas('user', function ($q) use ($collegeId, $filters) {
                if ($collegeId > 0) {
                    $q->where('college_id', $collegeId);
                }
                if (! empty($filters['branch'])) {
                    $b = $filters['branch'];
                    $q->where(fn ($sub) => $sub->where('branch_code', $b)->orWhere('branch', $b));
                }
                if (! empty($filters['section'])) {
                    $q->where('section', $filters['section']);
                }
                if (! empty($filters['study_year'])) {
                    $q->where('study_year', (int) $filters['study_year']);
                }
            })
            ->with([
                'user:id,name,email,roll_number,branch,branch_code,department,section,study_year,cgpa',
                'proctoringSession:id,contest_participant_id,status,consented_at,violation_count,locked_at,completed_at',
            ]);

        $participants = $participantsQuery->get();
        $participantUserIds = $participants->pluck('user_id')->all();
        $proctoringIds = $participants->map(fn (ContestParticipant $p) => $p->proctoringSession?->id)->filter()->values()->all();

        $integrityBySession = $proctoringIds !== []
            ? IntegritySession::where('surface', 'contest')
                ->whereIn('surface_id', $proctoringIds)
                ->select('id', 'surface_id', 'risk_score', 'risk_level', 'assurance', 'flags')
                ->get()
                ->keyBy('surface_id')
            : collect();

        $submissions = $participantUserIds !== []
            ? ContestSubmission::where('contest_id', $contest->id)
                ->whereIn('user_id', $participantUserIds)
                ->select('id', 'contest_problem_id', 'user_id', 'language', 'status', 'submitted_at', 'points_awarded')
                ->orderBy('submitted_at')
                ->get()
            : collect();

        $subsByUserProblem = [];
        $subsByProblem = [];
        $subsCountByUser = [];
        foreach ($submissions as $sub) {
            $subsByUserProblem[$sub->user_id][$sub->contest_problem_id][] = $sub;
            $subsByProblem[$sub->contest_problem_id][] = $sub;
            $subsCountByUser[$sub->user_id] = ($subsCountByUser[$sub->user_id] ?? 0) + 1;
        }

        // Build problem-wise analytics
        $problemsPayload = [];
        foreach ($contestProblems as $idx => $cp) {
            $cpSubs = $subsByProblem[$cp->id] ?? [];
            $attemptedUsers = [];
            $solvedUsers = [];
            $acceptedCount = 0;

            foreach ($cpSubs as $s) {
                $attemptedUsers[$s->user_id] = true;
                if ($s->status === ContestSubmission::STATUS_ACCEPTED) {
                    $solvedUsers[$s->user_id] = true;
                    $acceptedCount++;
                }
            }

            $totalSubsForProblem = count($cpSubs);
            $attemptedCnt = count($attemptedUsers);
            $solvedCnt = count($solvedUsers);
            $participantCnt = $participants->count();

            $problemsPayload[] = [
                'contest_problem_id' => $cp->id,
                'problem_id' => $cp->problem_id,
                'label' => 'Q'.($idx + 1),
                'title' => $cp->problem?->title ?? 'Untitled Problem',
                'slug' => $cp->problem?->slug ?? '',
                'difficulty' => $cp->problem?->difficulty ?? 'medium',
                'problem_type' => $cp->problem?->problem_type ?? 'coding',
                'points' => (int) $cp->points,
                'attempted_users' => $attemptedCnt,
                'solved_users' => $solvedCnt,
                'total_submissions' => $totalSubsForProblem,
                'accepted_submissions' => $acceptedCount,
                'solve_rate_pct' => $participantCnt > 0 ? round(($solvedCnt / $participantCnt) * 100, 1) : 0.0,
                'acceptance_rate_pct' => $totalSubsForProblem > 0 ? round(($acceptedCount / $totalSubsForProblem) * 100, 1) : 0.0,
            ];
        }

        // Build enriched participant rows first before assigning deterministic live/finalized rank
        $enriched = $participants->map(function (ContestParticipant $p) use (
            $contestProblems,
            $subsByUserProblem,
            $subsCountByUser,
            $integrityBySession,
            $totalPoints
        ) {
            $u = $p->user;
            $ps = $p->proctoringSession;
            $integrity = $ps ? $integrityBySession->get($ps->id) : null;

            $solvedCount = 0;
            $attemptedProblems = 0;
            $problemResults = [];

            foreach ($contestProblems as $idx => $cp) {
                $userProblemSubs = $subsByUserProblem[$p->user_id][$cp->id] ?? [];
                $attempts = count($userProblemSubs);
                $bestPts = 0;
                $solvedAt = null;
                $lastSubAt = null;
                $lastLang = null;
                $isSolved = false;

                foreach ($userProblemSubs as $sub) {
                    $lastSubAt = $sub->submitted_at?->toIso8601String();
                    $lastLang = $sub->language;
                    if ($sub->status === ContestSubmission::STATUS_ACCEPTED) {
                        $isSolved = true;
                        $solvedAt ??= $sub->submitted_at?->toIso8601String();
                        $pts = (int) ($sub->points_awarded ?? $cp->points);
                        if ($pts > $bestPts) {
                            $bestPts = $pts;
                        }
                    }
                }

                if ($attempts > 0) {
                    $attemptedProblems++;
                }
                if ($isSolved) {
                    $solvedCount++;
                }

                $problemResults[] = [
                    'contest_problem_id' => $cp->id,
                    'label' => 'Q'.($idx + 1),
                    'status' => $isSolved ? 'solved' : ($attempts > 0 ? 'attempted' : 'not_attempted'),
                    'points_awarded' => $bestPts,
                    'max_points' => (int) $cp->points,
                    'attempts' => $attempts,
                    'language' => $lastLang,
                    'solved_at' => $solvedAt,
                    'last_submitted_at' => $lastSubAt,
                ];
            }

            $totalUserSubs = (int) ($subsCountByUser[$p->user_id] ?? 0);
            $attendanceStatus = $totalUserSubs > 0
                ? 'submitted'
                : ($ps ? 'in_progress' : 'not_started');

            $proctoringStatus = $ps
                ? ($ps->status === ProctoringSession::STATUS_LOCKED
                    ? 'locked'
                    : ($ps->violation_count > 0 ? 'flagged' : ($ps->status === ProctoringSession::STATUS_COMPLETED ? 'completed' : 'clean')))
                : 'not_started';

            $score = (int) ($p->score ?? 0);
            $pct = $totalPoints > 0 ? round(($score / $totalPoints) * 100, 1) : 0.0;

            return [
                'participant_id' => $p->id,
                'user_id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roll_number' => $u->roll_number,
                'branch' => $u->branch,
                'branch_code' => $u->branch_code ?: $u->branch,
                'department' => $u->department,
                'section' => $u->section,
                'study_year' => $u->study_year,
                'cgpa' => $u->cgpa !== null ? (string) $u->cgpa : null,
                'registered_at' => $p->registered_at?->toIso8601String(),
                'score' => $score,
                'total_points' => $totalPoints,
                'score_pct' => $pct,
                'penalty_minutes' => (int) ($p->penalty_minutes ?? 0),
                'persisted_rank' => $p->rank,
                'solved_count' => $solvedCount,
                'attempted_count' => $attemptedProblems,
                'total_submissions' => $totalUserSubs,
                'attendance_status' => $attendanceStatus,
                'proctoring' => [
                    'session_id' => $ps?->id,
                    'status' => $proctoringStatus,
                    'raw_status' => $ps?->status,
                    'violation_count' => (int) ($ps?->violation_count ?? 0),
                    'consented_at' => $ps?->consented_at?->toIso8601String(),
                    'locked_at' => $ps?->locked_at?->toIso8601String(),
                    'risk_level' => $integrity?->risk_level,
                    'risk_score' => $integrity?->risk_score !== null ? (int) $integrity->risk_score : null,
                ],
                'problem_results' => $problemResults,
            ];
        })->values();

        // Sort deterministically by finalized rank if present, otherwise by live score DESC / penalty ASC / solved DESC
        $isFinalized = $contest->finalized_at !== null;
        $sorted = $enriched->sort(function (array $a, array $b) use ($isFinalized): int {
            if ($isFinalized && $a['persisted_rank'] !== null && $b['persisted_rank'] !== null) {
                return $a['persisted_rank'] <=> $b['persisted_rank'];
            }
            if ($a['score'] !== $b['score']) {
                return $b['score'] <=> $a['score'];
            }
            if ($a['penalty_minutes'] !== $b['penalty_minutes']) {
                return $a['penalty_minutes'] <=> $b['penalty_minutes'];
            }
            if ($a['solved_count'] !== $b['solved_count']) {
                return $b['solved_count'] <=> $a['solved_count'];
            }

            return strcmp((string) $a['name'], (string) $b['name']);
        })->values();

        $rankedParticipants = $sorted->map(function (array $row, int $idx) use ($isFinalized): array {
            $hasFinalRank = $isFinalized && $row['persisted_rank'] !== null;
            $row['rank'] = $hasFinalRank ? (int) $row['persisted_rank'] : ($idx + 1);
            $row['is_provisional_rank'] = ! $hasFinalRank;
            unset($row['persisted_rank']);

            return $row;
        })->all();

        // Summary KPIs
        $registeredCount = count($rankedParticipants);
        $appearedCount = 0;
        $solvedAnyCount = 0;
        $fullScoreCount = 0;
        $proctoringClean = 0;
        $proctoringFlagged = 0;
        $proctoringLocked = 0;
        $scores = [];

        foreach ($rankedParticipants as $row) {
            if ($row['attendance_status'] !== 'not_started') {
                $appearedCount++;
            }
            if ($row['solved_count'] > 0) {
                $solvedAnyCount++;
            }
            if ($problemCount > 0 && $row['solved_count'] >= $problemCount) {
                $fullScoreCount++;
            }
            if ($row['proctoring']['status'] === 'locked') {
                $proctoringLocked++;
            } elseif ($row['proctoring']['status'] === 'flagged') {
                $proctoringFlagged++;
            } elseif ($row['proctoring']['status'] !== 'not_started') {
                $proctoringClean++;
            }
            $scores[] = $row['score'];
        }

        sort($scores);
        $avgScore = $registeredCount > 0 ? round(array_sum($scores) / $registeredCount, 1) : 0.0;
        $highestScore = $registeredCount > 0 ? (int) max($scores) : 0;
        $medianScore = 0.0;
        if ($registeredCount > 0) {
            $mid = intdiv($registeredCount, 2);
            $medianScore = $registeredCount % 2 === 1
                ? (float) $scores[$mid]
                : round(($scores[$mid - 1] + $scores[$mid]) / 2, 1);
        }

        // Branch & section breakdowns
        $branchGroups = [];
        $sectionGroups = [];
        foreach ($rankedParticipants as $row) {
            $branchKey = $row['branch_code'] ?: 'Unspecified';
            $sectionKey = $row['section'] ?: 'Unassigned';

            foreach ([['arr' => &$branchGroups, 'key' => $branchKey], ['arr' => &$sectionGroups, 'key' => $sectionKey]] as &$target) {
                $k = $target['key'];
                if (! isset($target['arr'][$k])) {
                    $target['arr'][$k] = [
                        'label' => $k,
                        'participants_count' => 0,
                        'appeared_count' => 0,
                        'solved_any_count' => 0,
                        'locked_count' => 0,
                        'score_sum' => 0,
                        'highest_score' => 0,
                    ];
                }
                $target['arr'][$k]['participants_count']++;
                if ($row['attendance_status'] !== 'not_started') {
                    $target['arr'][$k]['appeared_count']++;
                }
                if ($row['solved_count'] > 0) {
                    $target['arr'][$k]['solved_any_count']++;
                }
                if ($row['proctoring']['status'] === 'locked') {
                    $target['arr'][$k]['locked_count']++;
                }
                $target['arr'][$k]['score_sum'] += $row['score'];
                if ($row['score'] > $target['arr'][$k]['highest_score']) {
                    $target['arr'][$k]['highest_score'] = $row['score'];
                }
            }
            unset($target);
        }

        $finalizeGroups = static function (array $groups) use ($totalPoints): array {
            $list = [];
            foreach ($groups as $g) {
                $cnt = max(1, $g['participants_count']);
                $avg = round($g['score_sum'] / $cnt, 1);
                $list[] = [
                    'label' => $g['label'],
                    'participants_count' => $g['participants_count'],
                    'appeared_count' => $g['appeared_count'],
                    'solved_any_count' => $g['solved_any_count'],
                    'locked_count' => $g['locked_count'],
                    'avg_score' => $avg,
                    'avg_score_pct' => $totalPoints > 0 ? round(($avg / $totalPoints) * 100, 1) : 0.0,
                    'highest_score' => $g['highest_score'],
                ];
            }
            usort($list, static fn (array $a, array $b) => $b['avg_score'] <=> $a['avg_score']);

            return $list;
        };

        // Eligible college students who have not registered/participated yet (only for college-owned contests)
        $eligibleTotalCount = $registeredCount;
        $absentCount = 0;
        $absentStudents = [];

        if ($collegeId > 0) {
            $eligibleQuery = User::where('college_id', $collegeId)
                ->where('role', User::ROLE_USER)
                ->where('is_blocked', false);

            if (! empty($contest->branch_audience)) {
                $eligibleQuery->forBranchAudience($contest->branch_audience);
            }
            if (! empty($filters['branch'])) {
                $b = $filters['branch'];
                $eligibleQuery->where(fn ($sub) => $sub->where('branch_code', $b)->orWhere('branch', $b));
            }
            if (! empty($filters['section'])) {
                $eligibleQuery->where('section', $filters['section']);
            }
            if (! empty($filters['study_year'])) {
                $eligibleQuery->where('study_year', (int) $filters['study_year']);
            }

            $eligibleTotalCount = (clone $eligibleQuery)->count();
            $absentStudentsQuery = (clone $eligibleQuery)
                ->when($participantUserIds !== [], fn ($q) => $q->whereNotIn('id', $participantUserIds))
                ->select('id', 'name', 'email', 'roll_number', 'branch', 'branch_code', 'section', 'study_year')
                ->orderBy('name');

            $absentCount = (clone $absentStudentsQuery)->count();
            $absentStudents = $absentStudentsQuery->limit(500)->get()->map(fn (User $u) => [
                'user_id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roll_number' => $u->roll_number,
                'branch' => $u->branch_code ?: $u->branch,
                'section' => $u->section,
                'study_year' => $u->study_year,
                'status' => 'not_registered',
            ])->values()->all();
        }

        return [
            'college' => $college ? $college->only(['id', 'name', 'city', 'state']) : null,
            'contest' => [
                'id' => $contest->id,
                'title' => $contest->title,
                'slug' => $contest->slug,
                'description' => $contest->description,
                'contest_format' => $contest->contest_format ?? Contest::FORMAT_CODING,
                'start_at' => $contest->start_at?->toIso8601String(),
                'end_at' => $contest->end_at?->toIso8601String(),
                'status' => $contest->status,
                'phase' => $this->contestPhase($contest),
                'finalized_at' => $contest->finalized_at?->toIso8601String(),
                'is_finalized' => $isFinalized,
                'last_report_exported_at' => $hasExportCol ? $contest->last_report_exported_at?->toIso8601String() : null,
                'branch_audience' => $contest->branch_audience,
                'problem_count' => $problemCount,
                'total_points' => $totalPoints,
            ],
            'summary' => [
                'eligible_students_count' => $eligibleTotalCount,
                'registered_count' => $registeredCount,
                'appeared_count' => $appearedCount,
                'not_started_count' => max(0, $registeredCount - $appearedCount),
                'not_registered_count' => $absentCount,
                'turnout_pct' => $eligibleTotalCount > 0 ? round(($appearedCount / $eligibleTotalCount) * 100, 1) : 0.0,
                'solved_any_count' => $solvedAnyCount,
                'full_score_count' => $fullScoreCount,
                'avg_score' => $avgScore,
                'avg_score_pct' => $totalPoints > 0 ? round(($avgScore / $totalPoints) * 100, 1) : 0.0,
                'median_score' => $medianScore,
                'highest_score' => $highestScore,
                'total_submissions' => $submissions->count(),
                'accepted_submissions' => $submissions->where('status', ContestSubmission::STATUS_ACCEPTED)->count(),
                'proctoring_clean_count' => $proctoringClean,
                'proctoring_flagged_count' => $proctoringFlagged,
                'proctoring_locked_count' => $proctoringLocked,
            ],
            'problems' => $problemsPayload,
            'branch_breakdown' => $finalizeGroups($branchGroups),
            'section_breakdown' => $finalizeGroups($sectionGroups),
            'participants' => $rankedParticipants,
            'absent_students' => $absentStudents,
        ];
    }

    /**
     * Format one contest report payload as an RFC 4180 UTF-8 BOM CSV spreadsheet.
     *
     * @param  array<string, mixed>  $report
     */
    public function formatCsv(array $report): string
    {
        $fh = fopen('php://temp', 'r+');
        // UTF-8 BOM so Microsoft Excel opens student names/headings cleanly without mojibake.
        fwrite($fh, "\xEF\xBB\xBF");

        $contest = $report['contest'];
        $summary = $report['summary'];
        $problems = $report['problems'];

        fputcsv($fh, ['AptRun TPO Mock Contest Report', $contest['title']]);
        fputcsv($fh, ['College', $report['college']['name'] ?? 'College']);
        fputcsv($fh, ['Contest Slug', $contest['slug'], 'Phase', strtoupper((string) $contest['phase']), 'Finalized', $contest['is_finalized'] ? 'Yes' : 'No (Live Provisional Rank)']);
        fputcsv($fh, ['Registered', $summary['registered_count'], 'Appeared', $summary['appeared_count'], 'Average Score', "{$summary['avg_score']} / {$contest['total_points']}", 'Highest Score', $summary['highest_score']]);
        fputcsv($fh, []);

        $headers = [
            'Rank',
            'Rank Mode',
            'Roll Number',
            'Student Name',
            'Email',
            'Branch',
            'Section',
            'Year',
            'CGPA',
            'Attendance',
            'Score',
            'Max Points',
            'Score %',
            'Penalty (min)',
            'Solved',
            'Total Attempts',
            'Proctoring Status',
            'Violations',
            'Integrity Risk',
        ];
        foreach ($problems as $prob) {
            $headers[] = "{$prob['label']}: {$prob['title']} ({$prob['points']} pts)";
        }
        fputcsv($fh, $headers);

        foreach ($report['participants'] as $row) {
            $line = [
                $row['rank'],
                $row['is_provisional_rank'] ? 'Provisional' : 'Final',
                $row['roll_number'] ?? '',
                $row['name'],
                $row['email'],
                $row['branch_code'] ?? '',
                $row['section'] ?? '',
                $row['study_year'] ?? '',
                $row['cgpa'] ?? '',
                strtoupper((string) $row['attendance_status']),
                $row['score'],
                $row['total_points'],
                $row['score_pct'].'%',
                $row['penalty_minutes'],
                "{$row['solved_count']}/".count($problems),
                $row['total_submissions'],
                strtoupper((string) $row['proctoring']['status']),
                $row['proctoring']['violation_count'],
                $row['proctoring']['risk_level'] ?? 'none',
            ];
            foreach ($row['problem_results'] as $pr) {
                $statusLabel = match ($pr['status']) {
                    'solved' => "Solved ({$pr['points_awarded']}/{$pr['max_points']}, {$pr['attempts']} att)",
                    'attempted' => "Attempted (0/{$pr['max_points']}, {$pr['attempts']} att)",
                    default => 'Not Attempted',
                };
                $line[] = $statusLabel;
            }
            fputcsv($fh, $line);
        }

        if (! empty($report['absent_students'])) {
            fputcsv($fh, []);
            fputcsv($fh, ['Not Participated / Not Registered Eligible Students']);
            fputcsv($fh, ['Roll Number', 'Name', 'Email', 'Branch', 'Section', 'Year', 'Status']);
            foreach ($report['absent_students'] as $abs) {
                fputcsv($fh, [
                    $abs['roll_number'] ?? '',
                    $abs['name'],
                    $abs['email'],
                    $abs['branch'] ?? '',
                    $abs['section'] ?? '',
                    $abs['study_year'] ?? '',
                    'Not Registered',
                ]);
            }
        }

        rewind($fh);
        $csv = (string) stream_get_contents($fh);
        fclose($fh);

        return $csv;
    }

    /**
     * Detailed report payload for a Soft Skills contest (`contest_format = soft_skills`),
     * matching the exact contract consumed by the mock contest report center and exports.
     *
     * @param  array{branch?: ?string, section?: ?string, study_year?: ?int}  $filters
     * @return array<string, mixed>
     */
    private function detailedSoftSkillsReport(Contest $contest, array $filters = []): array
    {
        $collegeId = (int) ($contest->owning_college_id ?? 0);
        $college = $collegeId > 0 ? College::select('id', 'name', 'city', 'state')->find($collegeId) : null;
        $hasExportCol = Schema::hasColumn('contests', 'last_report_exported_at');
        $assessment = $contest->softSkillAssessment()->first();

        $totalPoints = 100;
        $questionCount = $assessment ? (int) $assessment->assessmentQuestions()->count() : 0;

        $participantsQuery = ContestParticipant::where('contest_id', $contest->id)
            ->whereHas('user', function ($q) use ($collegeId, $filters) {
                if ($collegeId > 0) {
                    $q->where('college_id', $collegeId);
                }
                if (! empty($filters['branch'])) {
                    $b = $filters['branch'];
                    $q->where(fn ($sub) => $sub->where('branch_code', $b)->orWhere('branch', $b));
                }
                if (! empty($filters['section'])) {
                    $q->where('section', $filters['section']);
                }
                if (! empty($filters['study_year'])) {
                    $q->where('study_year', (int) $filters['study_year']);
                }
            })
            ->with('user:id,name,email,roll_number,branch,branch_code,department,section,study_year,cgpa');

        $participants = $participantsQuery->get()->keyBy('user_id');

        $sessions = $assessment
            ? SoftSkillSession::where('soft_skill_assessment_id', $assessment->id)
                ->whereHas('user', function ($q) use ($collegeId, $filters) {
                    if ($collegeId > 0) {
                        $q->where('college_id', $collegeId);
                    }
                    if (! empty($filters['branch'])) {
                        $b = $filters['branch'];
                        $q->where(fn ($sub) => $sub->where('branch_code', $b)->orWhere('branch', $b));
                    }
                    if (! empty($filters['section'])) {
                        $q->where('section', $filters['section']);
                    }
                    if (! empty($filters['study_year'])) {
                        $q->where('study_year', (int) $filters['study_year']);
                    }
                })
                ->with([
                    'user:id,name,email,roll_number,branch,branch_code,department,section,study_year,cgpa',
                    'proctoringSession',
                ])
                ->orderByDesc('score_percent')
                ->get()
            : collect();

        $sessionsByUser = $sessions->groupBy('user_id');
        $allUserIds = $participants->keys()->merge($sessionsByUser->keys())->unique()->values()->all();

        $totalSessions = $sessions->count();
        $completedSessionsCount = $sessions->where('status', SoftSkillSession::STATUS_COMPLETED)->count();

        // Build per-category breakdown rows in `problems` slot so charts & tables render cleanly.
        $categories = ['aptitude', 'reasoning', 'english', 'situational'];
        $categoryLabels = [
            'aptitude' => 'Quantitative Aptitude',
            'reasoning' => 'Logical Reasoning',
            'english' => 'Verbal / English',
            'situational' => 'Situational Judgment',
        ];

        $questionCountsByCat = $assessment
            ? DB::table('soft_skill_assessment_questions as aq')
                ->join('soft_skill_questions as q', 'q.id', '=', 'aq.soft_skill_question_id')
                ->where('aq.soft_skill_assessment_id', $assessment->id)
                ->groupBy('q.category')
                ->selectRaw('q.category, COUNT(*) as cnt')
                ->pluck('cnt', 'category')
                ->all()
            : [];

        $activeCats = array_values(array_filter($categories, fn (string $cat) => ($questionCountsByCat[$cat] ?? 0) > 0));
        $problemsPayload = [];
        foreach ($activeCats as $idx => $cat) {
            $catQCount = (int) ($questionCountsByCat[$cat] ?? 0);
            $catAttempted = 0;
            $catPassed = 0;
            foreach ($allUserIds as $uid) {
                $best = $sessionsByUser->get($uid, collect())->where('status', SoftSkillSession::STATUS_COMPLETED)->sortByDesc('score_percent')->first();
                if ($best && isset($best->category_breakdown[$cat])) {
                    $catAttempted++;
                    $bd = $best->category_breakdown[$cat];
                    $t = max(1, (int) ($bd['total'] ?? 0));
                    $c = (int) ($bd['correct'] ?? 0);
                    if (($c / $t) * 100 >= ($assessment?->pass_percentage ?? 60)) {
                        $catPassed++;
                    }
                }
            }
            $cntUsers = max(1, count($allUserIds));
            $problemsPayload[] = [
                'contest_problem_id' => $idx + 1,
                'problem_id' => $idx + 1,
                'label' => strtoupper(substr($cat, 0, 3)),
                'title' => $categoryLabels[$cat],
                'slug' => $cat,
                'difficulty' => 'medium',
                'problem_type' => 'soft_skills',
                'points' => $catQCount,
                'attempted_users' => $catAttempted,
                'solved_users' => $catPassed,
                'total_submissions' => $catAttempted,
                'accepted_submissions' => $catPassed,
                'solve_rate_pct' => count($allUserIds) > 0 ? round(($catPassed / $cntUsers) * 100, 1) : 0.0,
                'acceptance_rate_pct' => $catAttempted > 0 ? round(($catPassed / $catAttempted) * 100, 1) : 0.0,
            ];
        }

        $enriched = collect($allUserIds)->map(function (int $uid) use (
            $participants,
            $sessionsByUser,
            $contest,
            $assessment,
            $activeCats,
            $questionCountsByCat,
            $totalPoints
        ) {
            $cp = $participants->get($uid);
            $userSessions = $sessionsByUser->get($uid, collect());
            $u = $cp?->user ?? $userSessions->first()?->user;
            $completed = $userSessions->where('status', SoftSkillSession::STATUS_COMPLETED)->sortByDesc('score_percent');
            $best = $completed->first();
            $inProgress = $userSessions->firstWhere('status', SoftSkillSession::STATUS_IN_PROGRESS);
            $latestSession = $best ?? $inProgress;
            $ps = $latestSession?->proctoringSession;

            $scorePct = $best ? round((float) $best->score_percent, 1) : 0.0;
            $score = (int) round($scorePct);
            $penalty = $best && $contest->start_at
                ? max(0, (int) $contest->start_at->diffInMinutes($best->completed_at ?? now(), false))
                : (int) ($cp?->penalty_minutes ?? 0);

            $correctTotal = 0;
            $problemResults = [];
            foreach ($activeCats as $idx => $cat) {
                $catMax = (int) ($questionCountsByCat[$cat] ?? 0);
                $bd = $best?->category_breakdown[$cat] ?? null;
                $catCorrect = (int) ($bd['correct'] ?? 0);
                $correctTotal += $catCorrect;
                $problemResults[] = [
                    'contest_problem_id' => $idx + 1,
                    'label' => strtoupper(substr($cat, 0, 3)),
                    'status' => $best ? ($catCorrect > 0 ? 'solved' : 'attempted') : 'not_attempted',
                    'points_awarded' => $catCorrect,
                    'max_points' => $catMax,
                    'attempts' => $completed->count(),
                    'language' => 'mcq',
                    'solved_at' => $best?->completed_at?->toIso8601String(),
                    'last_submitted_at' => $best?->completed_at?->toIso8601String(),
                ];
            }

            $attendanceStatus = $best ? 'submitted' : ($inProgress ? 'in_progress' : 'not_started');
            $proctoringStatus = $ps
                ? ($ps->status === SoftSkillProctoringSession::STATUS_LOCKED
                    ? 'locked'
                    : ($ps->violation_count > 0 ? 'flagged' : ($ps->status === SoftSkillProctoringSession::STATUS_COMPLETED ? 'completed' : 'clean')))
                : 'not_started';

            return [
                'participant_id' => $cp?->id ?? ($latestSession?->id ?? $uid),
                'user_id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roll_number' => $u->roll_number,
                'branch' => $u->branch,
                'branch_code' => $u->branch_code ?: $u->branch,
                'department' => $u->department,
                'section' => $u->section,
                'study_year' => $u->study_year,
                'cgpa' => $u->cgpa !== null ? (string) $u->cgpa : null,
                'registered_at' => ($cp?->registered_at ?? $latestSession?->started_at)?->toIso8601String(),
                'score' => $score,
                'total_points' => $totalPoints,
                'score_pct' => $scorePct,
                'penalty_minutes' => $penalty,
                'persisted_rank' => $cp?->rank,
                'solved_count' => $best && $best->passed ? max(1, count($activeCats)) : $correctTotal,
                'attempted_count' => $best ? count($activeCats) : 0,
                'total_submissions' => $userSessions->count(),
                'attendance_status' => $attendanceStatus,
                'proctoring' => [
                    'session_id' => $ps?->id,
                    'status' => $proctoringStatus,
                    'raw_status' => $ps?->status,
                    'violation_count' => (int) ($ps?->violation_count ?? 0),
                    'consented_at' => $ps?->consented_at?->toIso8601String(),
                    'locked_at' => $ps?->locked_at?->toIso8601String(),
                    'risk_level' => null,
                    'risk_score' => null,
                ],
                'problem_results' => $problemResults,
            ];
        })->values();

        $isFinalized = $contest->finalized_at !== null;
        $sorted = $enriched->sort(function (array $a, array $b) use ($isFinalized): int {
            if ($isFinalized && $a['persisted_rank'] !== null && $b['persisted_rank'] !== null) {
                return $a['persisted_rank'] <=> $b['persisted_rank'];
            }
            if ($a['score'] !== $b['score']) {
                return $b['score'] <=> $a['score'];
            }
            if ($a['penalty_minutes'] !== $b['penalty_minutes']) {
                return $a['penalty_minutes'] <=> $b['penalty_minutes'];
            }

            return strcmp((string) $a['name'], (string) $b['name']);
        })->values();

        $rankedParticipants = $sorted->map(function (array $row, int $idx) use ($isFinalized): array {
            $hasFinalRank = $isFinalized && $row['persisted_rank'] !== null;
            $row['rank'] = $hasFinalRank ? (int) $row['persisted_rank'] : ($idx + 1);
            $row['is_provisional_rank'] = ! $hasFinalRank;
            unset($row['persisted_rank']);

            return $row;
        })->all();

        $registeredCount = count($rankedParticipants);
        $appearedCount = 0;
        $solvedAnyCount = 0;
        $fullScoreCount = 0;
        $proctoringClean = 0;
        $proctoringFlagged = 0;
        $proctoringLocked = 0;
        $scores = [];
        $passPct = (int) ($assessment?->pass_percentage ?? 60);

        foreach ($rankedParticipants as $row) {
            if ($row['attendance_status'] !== 'not_started') {
                $appearedCount++;
            }
            if ($row['score_pct'] >= $passPct) {
                $solvedAnyCount++;
            }
            if ($row['score_pct'] >= 99.9) {
                $fullScoreCount++;
            }
            if ($row['proctoring']['status'] === 'locked') {
                $proctoringLocked++;
            } elseif ($row['proctoring']['status'] === 'flagged') {
                $proctoringFlagged++;
            } elseif ($row['proctoring']['status'] !== 'not_started') {
                $proctoringClean++;
            }
            $scores[] = $row['score'];
        }

        sort($scores);
        $avgScore = $registeredCount > 0 ? round(array_sum($scores) / $registeredCount, 1) : 0.0;
        $highestScore = $registeredCount > 0 ? (int) max($scores) : 0;
        $medianScore = 0.0;
        if ($registeredCount > 0) {
            $mid = intdiv($registeredCount, 2);
            $medianScore = $registeredCount % 2 === 1
                ? (float) $scores[$mid]
                : round(($scores[$mid - 1] + $scores[$mid]) / 2, 1);
        }

        $branchGroups = [];
        $sectionGroups = [];
        foreach ($rankedParticipants as $row) {
            $branchKey = $row['branch_code'] ?: 'Unspecified';
            $sectionKey = $row['section'] ?: 'Unassigned';
            foreach ([['arr' => &$branchGroups, 'key' => $branchKey], ['arr' => &$sectionGroups, 'key' => $sectionKey]] as &$target) {
                $k = $target['key'];
                if (! isset($target['arr'][$k])) {
                    $target['arr'][$k] = [
                        'label' => $k,
                        'participants_count' => 0,
                        'appeared_count' => 0,
                        'solved_any_count' => 0,
                        'locked_count' => 0,
                        'score_sum' => 0,
                        'highest_score' => 0,
                    ];
                }
                $target['arr'][$k]['participants_count']++;
                if ($row['attendance_status'] !== 'not_started') {
                    $target['arr'][$k]['appeared_count']++;
                }
                if ($row['score_pct'] >= $passPct) {
                    $target['arr'][$k]['solved_any_count']++;
                }
                if ($row['proctoring']['status'] === 'locked') {
                    $target['arr'][$k]['locked_count']++;
                }
                $target['arr'][$k]['score_sum'] += $row['score'];
                if ($row['score'] > $target['arr'][$k]['highest_score']) {
                    $target['arr'][$k]['highest_score'] = $row['score'];
                }
            }
            unset($target);
        }

        $finalizeGroups = static function (array $groups) use ($totalPoints): array {
            $list = [];
            foreach ($groups as $g) {
                $cnt = max(1, $g['participants_count']);
                $avg = round($g['score_sum'] / $cnt, 1);
                $list[] = [
                    'label' => $g['label'],
                    'participants_count' => $g['participants_count'],
                    'appeared_count' => $g['appeared_count'],
                    'solved_any_count' => $g['solved_any_count'],
                    'locked_count' => $g['locked_count'],
                    'avg_score' => $avg,
                    'avg_score_pct' => $totalPoints > 0 ? round(($avg / $totalPoints) * 100, 1) : 0.0,
                    'highest_score' => $g['highest_score'],
                ];
            }
            usort($list, static fn (array $a, array $b) => $b['avg_score'] <=> $a['avg_score']);

            return $list;
        };

        $eligibleTotalCount = $registeredCount;
        $absentCount = 0;
        $absentStudents = [];

        if ($collegeId > 0) {
            $eligibleQuery = User::where('college_id', $collegeId)
                ->where('role', User::ROLE_USER)
                ->where('is_blocked', false);

            if (! empty($contest->branch_audience)) {
                $eligibleQuery->forBranchAudience($contest->branch_audience);
            }
            if (! empty($filters['branch'])) {
                $b = $filters['branch'];
                $eligibleQuery->where(fn ($sub) => $sub->where('branch_code', $b)->orWhere('branch', $b));
            }
            if (! empty($filters['section'])) {
                $eligibleQuery->where('section', $filters['section']);
            }
            if (! empty($filters['study_year'])) {
                $eligibleQuery->where('study_year', (int) $filters['study_year']);
            }

            $eligibleTotalCount = (clone $eligibleQuery)->count();
            $absentStudentsQuery = (clone $eligibleQuery)
                ->when($allUserIds !== [], fn ($q) => $q->whereNotIn('id', $allUserIds))
                ->select('id', 'name', 'email', 'roll_number', 'branch', 'branch_code', 'section', 'study_year')
                ->orderBy('name');

            $absentCount = (clone $absentStudentsQuery)->count();
            $absentStudents = $absentStudentsQuery->limit(500)->get()->map(fn (User $u) => [
                'user_id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roll_number' => $u->roll_number,
                'branch' => $u->branch_code ?: $u->branch,
                'section' => $u->section,
                'study_year' => $u->study_year,
                'status' => 'not_registered',
            ])->values()->all();
        }

        return [
            'college' => $college ? $college->only(['id', 'name', 'city', 'state']) : null,
            'contest' => [
                'id' => $contest->id,
                'title' => $contest->title,
                'slug' => $contest->slug,
                'description' => $contest->description,
                'contest_format' => Contest::FORMAT_SOFT_SKILLS,
                'start_at' => $contest->start_at?->toIso8601String(),
                'end_at' => $contest->end_at?->toIso8601String(),
                'status' => $contest->status,
                'phase' => $this->contestPhase($contest),
                'finalized_at' => $contest->finalized_at?->toIso8601String(),
                'is_finalized' => $isFinalized,
                'last_report_exported_at' => $hasExportCol ? $contest->last_report_exported_at?->toIso8601String() : null,
                'branch_audience' => $contest->branch_audience,
                'problem_count' => $questionCount,
                'total_points' => $totalPoints,
            ],
            'summary' => [
                'eligible_students_count' => $eligibleTotalCount,
                'registered_count' => $registeredCount,
                'appeared_count' => $appearedCount,
                'not_started_count' => max(0, $registeredCount - $appearedCount),
                'not_registered_count' => $absentCount,
                'turnout_pct' => $eligibleTotalCount > 0 ? round(($appearedCount / $eligibleTotalCount) * 100, 1) : 0.0,
                'solved_any_count' => $solvedAnyCount,
                'full_score_count' => $fullScoreCount,
                'avg_score' => $avgScore,
                'avg_score_pct' => $avgScore,
                'median_score' => $medianScore,
                'highest_score' => $highestScore,
                'total_submissions' => $totalSessions,
                'accepted_submissions' => $completedSessionsCount,
                'proctoring_clean_count' => $proctoringClean,
                'proctoring_flagged_count' => $proctoringFlagged,
                'proctoring_locked_count' => $proctoringLocked,
            ],
            'problems' => $problemsPayload,
            'branch_breakdown' => $finalizeGroups($branchGroups),
            'section_breakdown' => $finalizeGroups($sectionGroups),
            'participants' => $rankedParticipants,
            'absent_students' => $absentStudents,
        ];
    }

    private function contestPhase(Contest $contest): string
    {
        if ($contest->status === Contest::STATUS_DRAFT) {
            return 'draft';
        }
        if ($contest->status === Contest::STATUS_CANCELLED) {
            return 'cancelled';
        }
        if ($contest->finalized_at !== null) {
            return 'finalized';
        }
        if ($contest->start_at && $contest->start_at->isFuture()) {
            return 'scheduled';
        }
        if ($contest->end_at && $contest->end_at->isPast()) {
            return 'ended';
        }

        return 'live';
    }
}
