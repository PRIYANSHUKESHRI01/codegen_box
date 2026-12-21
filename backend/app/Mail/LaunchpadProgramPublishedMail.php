<?php

namespace App\Mail;

use App\Models\LaunchpadProgram;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent to students when SuperAdmin publishes a Launchpad 2026 campaign
 * (Tech 21d or Non-Tech 5d) or enrolls new cohort students into an active campaign.
 */
class LaunchpadProgramPublishedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public LaunchpadProgram $program,
    ) {}

    public function build(): self
    {
        $this->user->loadMissing('college:id,name,short_code');

        $trackShort = $this->program->track === LaunchpadProgram::TRACK_NON_TECH
            ? 'Non-Tech Track (5 Days)'
            : 'Tech Track (21 Days)';

        return $this->subject("Live Now: {$this->program->title} — {$trackShort}")
            ->view('emails.launchpad-program-published');
    }
}
