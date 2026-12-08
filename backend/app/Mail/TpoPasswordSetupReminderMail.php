<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Push reminder sent every 24 hours to an onboarded college TPO whose
 * `must_change_password` flag is still true (they haven't replaced their
 * temporary onboarding password yet). Stops automatically once the TPO
 * activates their account and sets a permanent password.
 */
class TpoPasswordSetupReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $tpo,
        public int $reminderNumber = 1,
    ) {
        $this->tpo->loadMissing('college');
    }

    public function build(): self
    {
        $collegeName = $this->tpo->college?->name;

        $subject = $this->reminderNumber <= 1
            ? 'Action needed: Set your password to activate your AptRun TPO portal'
            : "Reminder #{$this->reminderNumber}: Complete your AptRun TPO password setup";

        if ($collegeName) {
            $subject .= " — {$collegeName}";
        }

        return $this->subject($subject)->view('emails.tpo-password-reminder');
    }
}
