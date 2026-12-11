<?php

namespace App\Jobs;

use App\Mail\CampusDriveScheduledMail;
use App\Models\CampusDrive;
use App\Models\CampusDriveRound;
use App\Models\User;
use Illuminate\Bus\Batchable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Mail;

/**
 * Sends a placement drive or newly scheduled round email to one student in the matched cohort.
 * Uses the shared 'transactional-emails' rate limiter when queued in batches, and re-validates
 * drive/round publish state and user status right before sending.
 */
class SendCampusDriveMail implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, Queueable;

    public const KIND_DRIVE_SCHEDULED = 'drive_scheduled';

    public const KIND_ROUND_SCHEDULED = 'round_scheduled';

    public int $tries = 3;

    public function __construct(
        public int $userId,
        public int $driveId,
        public string $kind = self::KIND_DRIVE_SCHEDULED,
        public ?int $roundId = null,
    ) {}

    public function backoff(): array
    {
        return [10, 30, 60];
    }

    public function middleware(): array
    {
        return [new RateLimited('transactional-emails')];
    }

    public function handle(): void
    {
        if ($this->batch()?->cancelled()) {
            return;
        }

        $user = User::with('college:id,name,short_code')->find($this->userId);
        $drive = CampusDrive::with(['college:id,name,short_code', 'rounds'])->find($this->driveId);

        if (! $user || empty($user->email) || $user->is_blocked || ! $drive || $drive->status !== CampusDrive::STATUS_PUBLISHED) {
            return;
        }

        $round = null;
        if ($this->kind === self::KIND_ROUND_SCHEDULED) {
            if ($this->roundId === null) {
                return;
            }
            $round = $drive->rounds->firstWhere('id', $this->roundId);
            if (! $round || $round->status !== CampusDriveRound::STATUS_PUBLISHED) {
                return;
            }
        }

        Mail::to($user->email)->send(new CampusDriveScheduledMail($user, $drive, $this->kind, $round));
    }
}
