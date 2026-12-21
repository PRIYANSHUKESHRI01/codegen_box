<?php

namespace App\Jobs;

use App\Mail\LaunchpadTpoPublishedMail;
use App\Models\College;
use App\Models\LaunchpadProgram;
use App\Models\LaunchpadProgramEnrollment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Mail;

class SendLaunchpadTpoPublishedMail implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    public function __construct(
        public int $tpoUserId,
        public int $launchpadProgramId,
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
        $tpo = User::with('college:id,name,short_code')->find($this->tpoUserId);
        $program = LaunchpadProgram::find($this->launchpadProgramId);

        if (! $tpo || empty($tpo->email) || $tpo->is_blocked || $tpo->role !== User::ROLE_ADMIN_TPO || ! $tpo->college_id) {
            return;
        }
        if (! $program || ! $program->isPublished()) {
            return;
        }

        $college = $tpo->college ?? College::find($tpo->college_id);
        if (! $college) {
            return;
        }

        $enrolledCount = LaunchpadProgramEnrollment::query()
            ->where('launchpad_program_id', $program->id)
            ->where('college_id', $college->id)
            ->count();

        Mail::to($tpo->email)->send(new LaunchpadTpoPublishedMail($tpo, $program, $college, $enrolledCount));
    }
}
