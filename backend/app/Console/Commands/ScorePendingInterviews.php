<?php

namespace App\Console\Commands;

use App\Jobs\ScoreInterviewSessionJob;
use App\Models\InterviewSession;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

/**
 * The safety net under live AI scoring. A finished interview is scored right after the request that finished it (a few seconds); this
 * command, run every minute by the scheduler, picks up the rare session that was left behind — the PHP process was restarted mid-scoring,
 * say — so a student is never stuck on "scoring..." with no score. Automatic retries are capped at 3 attempts with exponential backoff
 * (5m -> 15m -> 60m) so an upstream outage never turns into a runaway Gemini retry storm.
 */
class ScorePendingInterviews extends Command
{
    public const MAX_AUTO_ATTEMPTS = 3;

    protected $signature = 'interview:score-pending {--older-than=120 : Only sessions finished at least this many seconds ago} {--limit=20 : At most this many per run}';

    protected $description = 'Score finished AI interviews whose live scoring never completed';

    public function handle(): int
    {
        $hasAttemptsCol = Schema::hasColumn('interview_sessions', 'scoring_attempts');

        $query = InterviewSession::query()
            ->where('status', InterviewSession::STATUS_COMPLETED)
            ->whereNull('ai_scored_at')
            ->whereNull('reviewed_at')
            ->where('completed_at', '<=', now()->subSeconds((int) $this->option('older-than')))
            // Nothing older than a day: a session that old with no score is a human's call, not a retry's.
            ->where('completed_at', '>=', now()->subDay())
            ->whereHas('responses');

        if ($hasAttemptsCol) {
            $query->where('scoring_attempts', '<', self::MAX_AUTO_ATTEMPTS)
                ->where(function ($q) {
                    $q->whereNull('scoring_failed_at')
                        ->orWhere(function ($sub) {
                            $sub->where('scoring_attempts', '<=', 1)
                                ->where('scoring_failed_at', '<=', now()->subMinutes(5));
                        })
                        ->orWhere(function ($sub) {
                            $sub->where('scoring_attempts', '=', 2)
                                ->where('scoring_failed_at', '<=', now()->subMinutes(20));
                        });
                });
        } else {
            $query->where(function ($q) {
                $q->whereNull('scoring_failed_at')
                    ->orWhere('scoring_failed_at', '<=', now()->subMinutes(10));
            });
        }

        $sessions = $query
            ->orderBy('completed_at')
            ->limit((int) $this->option('limit'))
            ->pluck('id');

        foreach ($sessions as $id) {
            ScoreInterviewSessionJob::dispatchSync($id);
        }

        if ($sessions->isNotEmpty()) {
            $this->info("Re-scored {$sessions->count()} interview(s) whose scoring had not completed.");
        }

        return self::SUCCESS;
    }
}
