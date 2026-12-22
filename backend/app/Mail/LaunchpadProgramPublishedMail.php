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
        public ?string $pushMode = null,
    ) {}

    public function build(): self
    {
        $this->user->loadMissing('college:id,name,short_code');

        $trackShort = $this->program->track === LaunchpadProgram::TRACK_NON_TECH
            ? 'Non-Tech Track (5 Days)'
            : 'Tech Track (21 Days)';

        if ($this->pushMode !== null) {
            $endsAt = $this->program->ends_at ?? now()->addDays((int) $this->program->duration_days);
            $hoursLeft = max(1, (int) now()->diffInHours($endsAt, false));
            $daysLeft = intdiv($hoursLeft, 24);
            $remHours = $hoursLeft % 24;
            $leftPhrase = $daysLeft > 0 ? "{$daysLeft}d {$remHours}h left" : "{$hoursLeft}h left";

            $subject = $this->pushMode === 'not_attempted'
                ? "Action Required: Start {$this->program->title} ({$leftPhrase})"
                : "Reminder: Complete {$this->program->title} ({$leftPhrase})";

            return $this->subject($subject)
                ->view('emails.launchpad-program-published');
        }

        return $this->subject("Live Now: {$this->program->title} — {$trackShort}")
            ->view('emails.launchpad-program-published');
    }
}
