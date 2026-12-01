<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;

class MarketingCampaignMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $renderedSubject,
        public string $renderedPreviewText,
        public string $renderedBodyHtml,
        public ?string $ctaLabel,
        public ?string $trackedCtaUrl,
        public ?string $openPixelUrl,
        public ?string $unsubscribeUrl,
        public ?string $fromName = null,
        public ?string $replyToAddress = null,
    ) {}

    public function envelope(): Envelope
    {
        $fromAddress = (string) config('mail.from.address', 'hello@aptrun.com');
        $resolvedFromName = $this->fromName !== null && trim($this->fromName) !== ''
            ? trim($this->fromName)
            : (string) config('brand.name', 'AptRun');

        $replyTo = [];
        if ($this->replyToAddress !== null && filter_var($this->replyToAddress, FILTER_VALIDATE_EMAIL)) {
            $replyTo[] = new Address($this->replyToAddress, $resolvedFromName);
        }

        return new Envelope(
            from: new Address($fromAddress, $resolvedFromName),
            replyTo: $replyTo,
            subject: $this->renderedSubject,
        );
    }

    public function headers(): Headers
    {
        if (empty($this->unsubscribeUrl)) {
            return new Headers();
        }

        return new Headers(text: [
            'List-Unsubscribe' => '<'.$this->unsubscribeUrl.'>',
            'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click',
        ]);
    }

    public function build(): self
    {
        return $this->view('emails.marketing-campaign');
    }
}
