<?php

namespace App\Jobs;

use App\Mail\LaunchpadProgramPublishedMail;
use App\Models\LaunchpadProgram;
use App\Models\User;
use Illuminate\Bus\Batchable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Mail;

class SendLaunchpadPublishedMail implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    public function __construct(
        public int $userId,
        public int $launchpadProgramId,
        public ?string $pushMode = null,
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
        $program = LaunchpadProgram::find($this->launchpadProgramId);

        if (! $user || empty($user->email) || $user->is_blocked || ! $program || ! $program->isPublished()) {
            return;
        }

        Mail::to($user->email)->send(new LaunchpadProgramPublishedMail($user, $program, $this->pushMode));
    }
}
