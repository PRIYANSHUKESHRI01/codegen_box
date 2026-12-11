<?php

namespace App\Mail;

use App\Jobs\SendCampusDriveMail;
use App\Models\CampusDrive;
use App\Models\CampusDriveRound;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Sent to cohort students when a Campus Placement Drive is scheduled/published
 * or when a new follow-up round is scheduled on a published drive.
 * Never exposes passing marks or cutoffs.
 */
class CampusDriveScheduledMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public CampusDrive $drive,
        public string $kind = SendCampusDriveMail::KIND_DRIVE_SCHEDULED,
        public ?CampusDriveRound $round = null,
    ) {}

    public function build(): self
    {
        $this->drive->loadMissing(['college:id,name,short_code', 'rounds']);

        if ($this->kind === SendCampusDriveMail::KIND_ROUND_SCHEDULED && $this->round !== null) {
            $subject = "Round {$this->round->round_number} Scheduled: {$this->round->title} — {$this->drive->title}";
        } else {
            $prefix = $this->drive->company_name ? "{$this->drive->company_name} · " : '';
            $subject = "{$prefix}Placement Drive Scheduled: {$this->drive->title}";
        }

        return $this->subject($subject)->view('emails.campus-drive-scheduled');
    }
}
