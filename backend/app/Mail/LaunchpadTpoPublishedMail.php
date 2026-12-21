<?php

namespace App\Mail;

use App\Models\College;
use App\Models\LaunchpadProgram;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent to a college's TPO (role=admin_tpo) when SuperAdmin publishes a Launchpad 2026
 * campaign targeting their college, linking to the read-only TPO Launchpad monitor.
 */
class LaunchpadTpoPublishedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $tpoUser,
        public LaunchpadProgram $program,
        public College $college,
        public int $enrolledCount = 0,
    ) {}

    public function build(): self
    {
        $trackShort = $this->program->track === LaunchpadProgram::TRACK_NON_TECH
            ? 'Non-Tech Track (5 Days)'
            : 'Tech Track (21 Days)';

        return $this->subject("Launchpad 2026 Live for {$this->college->name}: {$trackShort}")
            ->view('emails.launchpad-tpo-published');
    }
}
