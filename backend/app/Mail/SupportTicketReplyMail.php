<?php

namespace App\Mail;

use App\Models\SupportTicket;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class SupportTicketReplyMail extends Mailable
{
    use Queueable, SerializesModels;

    public const SUPPORT_FROM_EMAIL = 'support@aptrun.com';

    public const SUPPORT_FROM_NAME = 'AptRun Support';

    public function __construct(
        public SupportTicket $ticket,
        public string $replyMessage,
        public ?string $responderName = null,
        public ?string $customSubject = null,
    ) {}

    public function build(): self
    {
        $supportAddress = self::SUPPORT_FROM_EMAIL;
        $supportName = self::SUPPORT_FROM_NAME;
        $subject = trim((string) ($this->customSubject ?? ''));
        if ($subject === '') {
            $subject = "Re: [AptBot Support #{$this->ticket->ticket_number}] {$this->ticket->subject}";
        }

        return $this->subject($subject)
            ->from($supportAddress, $supportName)
            ->replyTo($supportAddress, $supportName)
            ->view('emails.support-ticket-reply');
    }
}
