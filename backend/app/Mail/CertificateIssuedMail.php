<?php

namespace App\Mail;

use App\Models\Certificate;
use App\Services\CertificatePdfService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;
use Throwable;

/**
 * Sent whenever a student unlocks an automated milestone certificate or receives
 * a manually issued credential from Superadmin. Includes direct verification & PDF
 * download links as well as an attached archival A4 certificate PDF.
 */
class CertificateIssuedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Certificate $certificate,
        public string $recipientName,
    ) {}

    public function build(): self
    {
        $siteUrl = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');
        $appUrl = rtrim((string) config('app.url', $siteUrl), '/');
        $code = $this->certificate->certificate_code;

        $verifyUrl = $siteUrl.'/verify?id='.urlencode($code);
        $verifyDownloadUrl = $siteUrl.'/verify?id='.urlencode($code).'&download=1';
        $directPdfUrl = $appUrl.'/api/public/certificates/'.urlencode($code).'/download';

        $subject = "Your AptRun Certificate Is Ready — {$this->certificate->title} ({$code})";

        $mail = $this->subject($subject)
            ->view('emails.certificate-issued', [
                'certificate' => $this->certificate,
                'recipientName' => $this->recipientName,
                'verifyUrl' => $verifyUrl,
                'verifyDownloadUrl' => $verifyDownloadUrl,
                'directPdfUrl' => $directPdfUrl,
                'issuedDisplay' => ($this->certificate->issued_at ?? now())->format('d M Y'),
            ]);

        try {
            $pdfBinary = app(CertificatePdfService::class)->render($this->certificate);
            if ($pdfBinary !== '') {
                $mail->attachData($pdfBinary, $code.'.pdf', [
                    'mime' => 'application/pdf',
                ]);
            }
        } catch (Throwable $e) {
            // Attachment rendering must never block delivering the verification & download links email.
            report($e);
        }

        return $mail;
    }
}
