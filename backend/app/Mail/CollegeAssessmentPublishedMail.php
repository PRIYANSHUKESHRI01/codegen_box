<?php

namespace App\Mail;

use App\Models\CollegeAssessment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent to cohort students when a standalone multi-pillar College Assessment is published.
 */
class CollegeAssessmentPublishedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public CollegeAssessment $assessment,
    ) {}

    public function build(): self
    {
        $this->user->loadMissing('college:id,name,short_code');

        return $this->subject("Assessment Live: {$this->assessment->title}")
            ->view('emails.college-assessment-published');
    }
}
