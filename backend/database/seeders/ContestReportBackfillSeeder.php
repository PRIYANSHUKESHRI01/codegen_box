<?php

namespace Database\Seeders;

use App\Models\Contest;
use App\Models\ContestSubmission;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent backfill seeder for TPO mock contest reports on AWS/production.
 * Ensures historical zero-scored participant rows reflect points from accepted submissions.
 */
class ContestReportBackfillSeeder extends Seeder
{
    public function run(): void
    {
        if (
            ! Schema::hasTable('contests')
            || ! Schema::hasTable('contest_participants')
            || ! Schema::hasTable('contest_submissions')
            || ! Schema::hasColumn('contests', 'contest_type')
        ) {
            return;
        }

        $mockContestIds = DB::table('contests')
            ->where('contest_type', Contest::CONTEST_TYPE_TPO_MOCK)
            ->pluck('id');

        if ($mockContestIds->isEmpty()) {
            return;
        }

        // Reconcile any participant whose score is still 0 despite accepted submissions.
        $acceptedSums = DB::table('contest_submissions as cs')
            ->join('contest_problems as cp', 'cp.id', '=', 'cs.contest_problem_id')
            ->whereIn('cs.contest_id', $mockContestIds)
            ->where('cs.status', ContestSubmission::STATUS_ACCEPTED)
            ->select(
                'cs.contest_id',
                'cs.user_id',
                'cs.contest_problem_id',
                DB::raw('MAX(COALESCE(cs.points_awarded, cp.points, 0)) as best_pts')
            )
            ->groupBy('cs.contest_id', 'cs.user_id', 'cs.contest_problem_id')
            ->get();

        if ($acceptedSums->isEmpty()) {
            return;
        }

        $totalsByParticipant = [];
        foreach ($acceptedSums as $row) {
            $key = $row->contest_id.':'.$row->user_id;
            $totalsByParticipant[$key] = ($totalsByParticipant[$key] ?? 0) + (int) $row->best_pts;
        }

        DB::table('contest_participants')
            ->whereIn('contest_id', $mockContestIds)
            ->where('score', 0)
            ->select('id', 'contest_id', 'user_id')
            ->orderBy('id')
            ->chunkById(200, function ($rows) use ($totalsByParticipant): void {
                foreach ($rows as $participant) {
                    $key = $participant->contest_id.':'.$participant->user_id;
                    $computed = $totalsByParticipant[$key] ?? 0;
                    if ($computed > 0) {
                        DB::table('contest_participants')
                            ->where('id', $participant->id)
                            ->update(['score' => $computed]);
                    }
                }
            });
    }
}
