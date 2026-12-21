<?php

namespace App\Jobs;

use App\Mail\CollegeAssessmentPublishedMail;
use App\Models\CollegeAssessment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Mail;

class SendCollegeAssessmentPublishedMail implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    public function __construct(
        public int $userId,
        public int $collegeAssessmentId,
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
        $user = User::with('college:id,name,short_code')->find($this->userId);
        $assessment = CollegeAssessment::find($this->collegeAssessmentId);

        if (! $user || empty($user->email) || $user->is_blocked || ! $assessment || ! $assessment->isPublished()) {
            return;
        }

        Mail::to($user->email)->send(new CollegeAssessmentPublishedMail($user, $assessment));
    }
}
