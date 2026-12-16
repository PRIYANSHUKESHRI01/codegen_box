<?php

namespace App\Services;

use App\Models\Certificate;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Generates a single-page archival A4 Landscape PDF for any active AptRun Certificate using Dompdf.
 * IMPORTANT: Dompdf's SVG parser does not render SVG `url(#gradient)` fills reliably (falls back
 * to black), so every vector graphic uses explicit solid hex colors matching AptRun's palette
 * (#0B1D3A Oxford Navy, #C89B3C Warm Gold, #0284C7/#38BDF8 Sky Blue, #F59E0B Amber, #059669 Emerald).
 */
class CertificatePdfService
{
    public function render(Certificate $certificate): string
    {
        $siteHost = preg_replace('#^https?://#', '', rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/'));
        $verifyDisplayUrl = $siteHost.'/verify?id='.$certificate->certificate_code;
        $issuedDisplay = ($certificate->issued_at ?? now())->format('d M Y');
        $issuedYear = ($certificate->issued_at ?? now())->format('Y');

        $html = view('certificates.certificate-pdf', [
            'certificate' => $certificate,
            'logo' => $this->logoDataUri(),
            'verifyDisplayUrl' => $verifyDisplayUrl,
            'issuedDisplay' => $issuedDisplay,
            'watermarkUri' => $this->watermarkDataUri(),
            'sealUri' => $this->officialSealDataUri($issuedDisplay, $issuedYear),
            'verifiedBadgeUri' => $this->verifiedBadgeDataUri(),
            'signatureUri' => $this->signatureDataUri(),
        ])->render();

        $options = new Options;
        $options->set('isRemoteEnabled', false);
        $options->set('isPhpEnabled', false);
        $options->set('isHtml5ParserEnabled', true);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('dpi', 96);
        $options->set('tempDir', $this->workDirectory());
        $options->set('chroot', [base_path('resources'), public_path()]);

        $dompdf = new Dompdf($options);
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->loadHtml($html);
        $dompdf->render();

        return (string) $dompdf->output();
    }

    private function logoDataUri(): string
    {
        static $cached = null;

        if ($cached === null) {
            $path = resource_path('brand/aptrun-logo.png');
            $cached = is_file($path)
                ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($path))
                : '';
        }

        return $cached;
    }

    /** Subtle background APTRUN security watermark & central faint crest (clipped cleanly inside inner frame). */
    private function watermarkDataUri(): string
    {
        static $cached = null;

        if ($cached === null) {
            $svg = <<<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="796" height="550" viewBox="0 0 796 550">
  <defs>
    <clipPath id="innerClip">
      <rect x="14" y="14" width="768" height="522"/>
    </clipPath>
  </defs>
  <!-- Crisp archival navy & gold corner L-flourishes -->
  <g fill="none" stroke="#0B1D3A" stroke-width="2" opacity="0.65">
    <path d="M18 38 V18 H38"/>
    <path d="M778 38 V18 H758"/>
    <path d="M18 512 V532 H38"/>
    <path d="M778 512 V532 H758"/>
  </g>
  <g fill="none" stroke="#C89B3C" stroke-width="1.2" opacity="0.8">
    <path d="M23 35 V23 H35"/>
    <path d="M773 35 V23 H761"/>
    <path d="M23 515 V527 H35"/>
    <path d="M773 515 V527 H761"/>
  </g>
  <g clip-path="url(#innerClip)" opacity="0.04" fill="#0B1D3A" font-family="DejaVu Sans, sans-serif" font-weight="bold">
    <g transform="rotate(-24 398 275)">
      <text x="20" y="95" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="360" y="95" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="-70" y="215" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="270" y="215" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="590" y="215" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="30" y="340" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="370" y="340" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="-50" y="465" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="290" y="465" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
      <text x="610" y="465" font-size="22" letter-spacing="5">APTRUN · VERIFIED</text>
    </g>
    <g transform="translate(398 275)">
      <circle cx="0" cy="0" r="136" fill="none" stroke="#0B1D3A" stroke-width="5"/>
      <circle cx="0" cy="0" r="120" fill="none" stroke="#C89B3C" stroke-width="2.5" stroke-dasharray="6 6"/>
      <text x="0" y="-6" text-anchor="middle" font-size="34" letter-spacing="7">APTRUN</text>
      <text x="0" y="23" text-anchor="middle" font-size="11.5" letter-spacing="4.5">MELLOW VAULT REGISTRY</text>
    </g>
  </g>
</svg>
SVG;
            $cached = 'data:image/svg+xml;base64,'.base64_encode($svg);
        }

        return $cached;
    }

    /** Paper-native Verified Credential emblem (transparent background so it blends seamlessly onto the certificate parchment). */
    private function verifiedBadgeDataUri(): string
    {
        static $cached = null;

        if ($cached === null) {
            $svg = <<<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="214" height="42" viewBox="0 0 214 42">
  <!-- Delicate gold hairline border with transparent background matching certificate parchment -->
  <rect x="1" y="1" width="212" height="40" rx="20" ry="20" fill="none" stroke="#C89B3C" stroke-width="1.2"/>
  <circle cx="22" cy="21" r="12" fill="none" stroke="#059669" stroke-width="1.5"/>
  <path d="M16.8 21.2 L20.2 24.6 L27.4 17.4" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="42" y="18.5" fill="#0B1D3A" font-family="DejaVu Sans, sans-serif" font-size="9.5" font-weight="bold" letter-spacing="1.1">VERIFIED &amp; AUTHENTIC</text>
  <text x="42" y="30" fill="#9A7222" font-family="DejaVu Sans, sans-serif" font-size="7.2" font-weight="bold" letter-spacing="0.8">APTRUN OFFICIAL REGISTRY</text>
</svg>
SVG;
            $cached = 'data:image/svg+xml;base64,'.base64_encode($svg);
        }

        return $cached;
    }

    /**
     * 10/10 Metallic Gold & Oxford Navy Official Seal Stamp featuring the AptRun '#' monogram mark.
     * Uses explicit layered solid colors so Dompdf renders vivid metallic gold, navy, sky-blue, and emerald.
     */
    private function officialSealDataUri(string $issuedDisplay, string $issuedYear): string
    {
        $points = [];
        $teeth = 30;
        $cx = 84;
        $cy = 84;
        for ($i = 0; $i < $teeth * 2; $i++) {
            $r = ($i % 2 === 0) ? 78 : 71;
            $angle = ($i * M_PI) / $teeth;
            $points[] = round($cx + $r * cos($angle), 2).','.round($cy + $r * sin($angle), 2);
        }
        $poly = implode(' ', $points);
        $safeDate = htmlspecialchars($issuedDisplay, ENT_QUOTES, 'UTF-8');

        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="168" height="168" viewBox="0 0 168 168">
  <!-- Metallic Gold Scalloped Rosette (solid layered gold for crisp Dompdf rendering) -->
  <polygon points="{$poly}" fill="#D4AF37" stroke="#9A7222" stroke-width="1.3"/>
  <!-- Bright Gold Bevel Rim -->
  <circle cx="84" cy="84" r="66" fill="#F3D37A" stroke="#9A7222" stroke-width="1"/>
  <!-- Oxford Navy Core Disc -->
  <circle cx="84" cy="84" r="61" fill="#0B1D3A" stroke="#FFFFFF" stroke-width="1.2"/>
  <!-- Concentric Inner Gold Dashed Ring -->
  <circle cx="84" cy="84" r="54.5" fill="none" stroke="#D4AF37" stroke-width="1.1" stroke-dasharray="3 2.5"/>
  <!-- Inner Navy Medallion Ring -->
  <circle cx="84" cy="84" r="39" fill="#10294E" stroke="#F3D37A" stroke-width="1.3"/>

  <!-- Top Banner Dots & Text -->
  <circle cx="42" cy="40" r="2.1" fill="#F3D37A"/>
  <circle cx="126" cy="40" r="2.1" fill="#F3D37A"/>
  <text x="84" y="40" text-anchor="middle" fill="#F6DC8C" font-family="DejaVu Sans, sans-serif" font-size="7.5" font-weight="bold" letter-spacing="1.8">OFFICIAL SEAL</text>

  <!-- AptRun Signature '#' Monogram Mark (Sky Blue + Amber Gold matching brand crest) -->
  <g transform="translate(69, 53)">
    <line x1="9" y1="2" x2="5" y2="26" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="21" y1="2" x2="17" y2="26" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="1" y1="10" x2="27" y2="10" stroke="#F59E0B" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="0" y1="18" x2="26" y2="18" stroke="#F59E0B" stroke-width="2.8" stroke-linecap="round"/>
  </g>

  <!-- Crisp Medallion Lockup -->
  <text x="84" y="95.5" text-anchor="middle" fill="#FFFFFF" font-family="DejaVu Sans, sans-serif" font-size="11.5" font-weight="bold" letter-spacing="2">APTRUN</text>
  <text x="84" y="107.5" text-anchor="middle" fill="#34D399" font-family="DejaVu Sans, sans-serif" font-size="7.4" font-weight="bold" letter-spacing="1.7">VERIFIED</text>

  <!-- Issue Date Footer Arc -->
  <text x="84" y="131.5" text-anchor="middle" fill="#F6DC8C" font-family="DejaVu Sans, sans-serif" font-size="7.4" font-weight="bold" letter-spacing="0.9">{$safeDate}</text>
</svg>
SVG;

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    /** Official AptRun Credential Authority signature (high-res transparent PNG, with SVG fallback). */
    private function signatureDataUri(): string
    {
        static $cached = null;

        if ($cached === null) {
            $path = resource_path('brand/aptrun-signature.png');
            if (is_file($path)) {
                $cached = 'data:image/png;base64,'.base64_encode((string) file_get_contents($path));
            } else {
                $svg = <<<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="44" viewBox="0 0 180 44">
  <path d="M12 31 C20 11, 28 8, 28 29 C28 19, 36 16, 40 28 C44 19, 52 17, 56 27 C62 10, 68 8, 68 29 C72 22, 82 20, 88 26 C95 16, 108 14, 114 25 C124 21, 146 21, 168 20" fill="none" stroke="#0B1D3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 36 C56 32, 112 31, 164 33" fill="none" stroke="#C89B3C" stroke-width="1.2" stroke-linecap="round"/>
</svg>
SVG;
                $cached = 'data:image/svg+xml;base64,'.base64_encode($svg);
            }
        }

        return $cached;
    }

    private function workDirectory(): string
    {
        $dir = storage_path('app/private/dompdf');

        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        return $dir;
    }
}
