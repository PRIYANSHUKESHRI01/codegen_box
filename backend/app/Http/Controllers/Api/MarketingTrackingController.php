<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\MarketingCampaignService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Unauthenticated telemetry endpoints for campaign emails:
 * - GET  /t/m/o/{token}              -> 1x1 transparent GIF open beacon
 * - GET  /t/m/c/{linkToken}/{token}  -> safe validated click redirect
 * - GET|POST /t/m/u/{token}          -> confirmation page / RFC 8058 one-click unsubscribe
 */
class MarketingTrackingController extends Controller
{
    /** 43-byte transparent 1x1 GIF binary. */
    private const TRANSPARENT_GIF_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    public function open(Request $request, string $token, MarketingCampaignService $service)
    {
        $service->recordOpen($token, $request->ip(), $request->userAgent());

        return response(base64_decode(self::TRANSPARENT_GIF_BASE64), 200, [
            'Content-Type' => 'image/gif',
            'Content-Length' => '43',
            'Cache-Control' => 'no-store, no-cache, must-revalidate, max-age=0',
            'Pragma' => 'no-cache',
            'Expires' => 'Sat, 01 Jan 2000 00:00:00 GMT',
        ]);
    }

    public function click(Request $request, string $linkToken, string $token, MarketingCampaignService $service)
    {
        $destination = $service->recordClick($linkToken, $token, $request->ip(), $request->userAgent());
        $fallback = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');

        return redirect()->away($destination ?: $fallback, 302);
    }

    public function unsubscribeShow(Request $request, string $token, MarketingCampaignService $service)
    {
        $recipient = \App\Models\MarketingCampaignRecipient::where('tracking_token', $token)->first();
        if (! $recipient) {
            return response()->view('marketing-unsubscribe', [
                'unsubscribed' => true,
                'maskedEmail' => 'your address',
                'action' => $request->fullUrl(),
                'appUrl' => rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/'),
            ]);
        }

        // Security note: GET only displays confirmation button so automated mail-scanner pre-fetches don't unsubscribe users accidentally.
        return response()->view('marketing-unsubscribe', [
            'unsubscribed' => $recipient->unsubscribed_at !== null,
            'maskedEmail' => $this->maskEmail($recipient->email),
            'action' => $request->fullUrl(),
            'appUrl' => rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/'),
        ]);
    }

    public function unsubscribePost(Request $request, string $token, MarketingCampaignService $service)
    {
        $recipient = $service->recordUnsubscribe($token, $request->ip(), $request->userAgent());

        return response()->view('marketing-unsubscribe', [
            'unsubscribed' => true,
            'maskedEmail' => $recipient ? $this->maskEmail($recipient->email) : 'your address',
            'action' => $request->fullUrl(),
            'appUrl' => rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/'),
        ]);
    }

    private function maskEmail(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');

        return Str::substr($local, 0, 1).'***@'.$domain;
    }
}
