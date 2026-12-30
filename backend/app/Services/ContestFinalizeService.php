<?php

namespace App\Services;

use App\Jobs\SendProctoringViolationReport;
use App\Models\ActivityLog;
use App\Models\Contest;
use App\Models\ContestParticipant;
use App\Models\ContestProblem;
use App\Models\ContestSubmission;
use App\Models\ProctoringSession;
use App\Models\SoftSkillSession;
use App\Services\Vault\VaultRefreshService;
use Illuminate\Support\Facades\DB;

/**
 * Idempotent via Contest::finalized_at — safe to call twice, whether
 * triggered by the scheduled `contests:finalize` command or an admin's
 * manual override (this repo's own scheduler only fires with a real server
 * cron entry running `schedule:run`, which may not exist yet, so the manual
 * path matters for launch).
 *
 * Participants who registered but never submitted are excluded from N,
 * the average rating, and ranking entirely — a no-show is unrated for that
 * contest, not punished as if they finished last. See ContestRatingService
 * for why ties are fed a fractional mid-rank instead of the integer
 * display rank.
 */
class ContestFinalizeService
{
    public function __construct(
        private readonly ContestRatingService $ratingService,
        private readonly VaultRefreshService $vaultRefresh,
    ) {}

    public function finalize(Contest $contest): array
    {
        if ($contest->finalized_at !== null) {
            return ['already_finalized' => true];
        }

        $result = DB::transaction(function () use ($contest) {
            if ($contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null) {
                $completedSessions = SoftSkillSession::where('soft_skill_assessment_id', $contest->soft_skill_assessment_id)
                    ->where('status', SoftSkillSession::STATUS_COMPLETED)
                    ->get()
                    ->groupBy('user_id');

                $participatedIds = $completedSessions->keys()->map(fn ($id) => (int) $id)->all();

                foreach ($completedSessions as $userId => $userSessions) {
                    $best = $userSessions->sortByDesc('score_percent')->first();
                    $score = (int) round((float) ($best->score_percent ?? 0));
                    $elapsedMinutes = $contest->start_at
                        ? max(0, (int) $contest->start_at->diffInMinutes($best->completed_at ?? now(), false))
                        : 0;

                    ContestParticipant::updateOrCreate(
                        ['contest_id' => $contest->id, 'user_id' => (int) $userId],
                        [
                            'registered_at' => $best->started_at ?? now(),
                            'score' => $score,
                            'penalty_minutes' => $elapsedMinutes,
                        ]
                    );
                }
            } else {
                $participatedIds = ContestSubmission::where('contest_id', $contest->id)
                    ->distinct()
                    ->pluck('user_id')
                    ->all();
            }

            $ranked = $contest->participants()
                ->with('user')
                ->get()
                ->filter(fn (ContestParticipant $p) => in_array($p->user_id, $participatedIds, true))
                ->sortBy([
                    ['score', 'desc'],
                    ['penalty_minutes', 'asc'],
                ])
                ->values();

            $n = $ranked->count();
            [$displayRanks, $midRanks] = $this->assignRanks($ranked);

            foreach ($ranked as $p) {
                $p->update(['rank' => $displayRanks[$p->id]]);
            }

            if ($contest->is_rated && $n > 0) {
                $this->applyRatingDeltas($ranked, $midRanks);
            }

            $contest->update(['finalized_at' => now()]);

            if ($contest->createdBy !== null) {
                ActivityLog::record(
                    $contest->createdBy,
                    'Finalized a contest',
                    'Contest',
                    $contest->title,
                    ['participants_ranked' => $n, 'rated' => $contest->is_rated]
                );
            }

            return ['finalized' => true, 'participants_ranked' => $n];
        });

        // Dispatched AFTER the transaction commits, not inside it — a
        // sync-driver queue (local/tests) would otherwise run the report
        // job mid-transaction, before `finalized_at` and the flagged
        // sessions' final state are actually durable.
        $this->dispatchProctoringReports($contest);

        // Same "after commit" reasoning applies here — a contest result feeds the
        // students' readiness scores (and so the Vault), and it only counts once
        // the score and rank are durably written. Re-scoring now, rather than at
        // the next scheduled refresh, is what makes "I just finished a contest"
        // show up in the score straight away. It can never fail the finalize.
        $refreshUserIds = $contest->isSoftSkillsFormat() && $contest->soft_skill_assessment_id !== null
            ? SoftSkillSession::where('soft_skill_assessment_id', $contest->soft_skill_assessment_id)
                ->where('status', SoftSkillSession::STATUS_COMPLETED)
                ->distinct()
                ->pluck('user_id')
                ->all()
            : ContestSubmission::where('contest_id', $contest->id)->distinct()->pluck('user_id')->all();

        $this->vaultRefresh->refreshQuietly($refreshUserIds);

        return $result;
    }

    /**
     * Every flagged (violation_count > 0) session for this contest that
     * DIDN'T already get an immediate report at lock time (see
     * ProctoringService::lock()) — i.e. a student who finished with 1-2
     * violations but was never locked out. Excluding already-locked
     * sessions here is what keeps this idempotent without a separate
     * "dispatched" flag: a locked session's report was already sent the
     * moment it was locked, so `status = locked` alone is enough to skip it.
     */
    private function dispatchProctoringReports(Contest $contest): void
    {
        $sessions = ProctoringSession::whereHas('contestParticipant', fn ($q) => $q->where('contest_id', $contest->id))
            ->where('violation_count', '>', 0)
            ->where('status', '!=', ProctoringSession::STATUS_LOCKED)
            ->whereNull('reported_at')
            ->get();

        foreach ($sessions as $session) {
            $session->update(['status' => ProctoringSession::STATUS_COMPLETED, 'completed_at' => now()]);
            SendProctoringViolationReport::dispatch($session->id);
        }
    }

    /**
     * Competition ranking (1, 1, 3 for a tied top pair) for display, plus a
     * fractional mid-rank per tied block (each tied participant's average
     * ordinal position) reserved for feeding the rating formula only.
     *
     * @return array{0: array<int,int>, 1: array<int,float>} [participantId => displayRank], [participantId => midRank]
     */
    private function assignRanks($ranked): array
    {
        $displayRanks = [];
        $midRanks = [];
        $position = 1;
        $n = $ranked->count();
        $i = 0;

        while ($i < $n) {
            $tieStart = $i;
            while (
                $i + 1 < $n
                && $ranked[$i + 1]->score === $ranked[$tieStart]->score
                && $ranked[$i + 1]->penalty_minutes === $ranked[$tieStart]->penalty_minutes
            ) {
                $i++;
            }
            $tieSize = $i - $tieStart + 1;
            $midRank = $position + ($tieSize - 1) / 2;

            for ($j = $tieStart; $j <= $i; $j++) {
                $displayRanks[$ranked[$j]->id] = $position;
                $midRanks[$ranked[$j]->id] = $midRank;
            }

            $position += $tieSize;
            $i++;
        }

        return [$displayRanks, $midRanks];
    }

    private function applyRatingDeltas($ranked, array $midRanks): void
    {
        $avgRating = $ranked->avg(fn (ContestParticipant $p) => $p->user->current_rating);

        $ratingInputs = $ranked->map(fn (ContestParticipant $p) => [
            'participantId' => $p->id,
            'ratingBefore' => $p->user->current_rating,
            'ratedContestsBefore' => $p->user->rated_contests_count,
            'midRank' => $midRanks[$p->id],
        ]);

        $deltas = $this->ratingService->computeDeltas($avgRating, $ratingInputs);

        foreach ($ranked as $p) {
            $delta = $deltas[$p->id] ?? 0;
            $newRating = max(0, $p->user->current_rating + $delta);

            $p->update([
                'rating_before' => $p->user->current_rating,
                'rating_after' => $newRating,
            ]);

            $p->user->forceFill([
                'current_rating' => $newRating,
                'rated_contests_count' => $p->user->rated_contests_count + 1,
            ])->save();
        }
    }
}
