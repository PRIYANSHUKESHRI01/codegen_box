<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Preferences — AptRun</title>
</head>
<body style="margin:0; padding:32px 16px; background:#F8FAFC; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#0F172A;">
    <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:32px; box-shadow:0 8px 24px -12px rgba(15,23,42,0.12);">
        <div style="font-size:18px; font-weight:800; color:#4F46E5; margin-bottom:12px;">AptRun</div>
        @if ($unsubscribed)
            <h1 style="font-size:20px; font-weight:800; margin:0 0 8px 0;">You have been unsubscribed</h1>
            <p style="font-size:14px; line-height:1.6; color:#475569; margin:0 0 16px 0;">
                <strong>{{ $maskedEmail }}</strong> will no longer receive AptRun marketing campaigns or newsletter outreach.
                Important account, billing, and security messages will still be delivered.
            </p>
        @else
            <h1 style="font-size:20px; font-weight:800; margin:0 0 8px 0;">Unsubscribe from marketing emails?</h1>
            <p style="font-size:14px; line-height:1.6; color:#475569; margin:0 0 20px 0;">
                Confirm below to stop promotional &amp; outreach emails to <strong>{{ $maskedEmail }}</strong>.
            </p>
            <form method="POST" action="{{ $action }}">
                <button type="submit" style="background:#4F46E5; color:#FFFFFF; border:0; border-radius:10px; padding:12px 20px; font-size:14px; font-weight:700; cursor:pointer;">
                    Confirm Unsubscribe
                </button>
            </form>
        @endif
        <div style="margin-top:24px; padding-top:16px; border-top:1px solid #E2E8F0; font-size:12px; color:#64748B;">
            <a href="{{ $appUrl }}" style="color:#4F46E5; text-decoration:none; font-weight:600;">Return to AptRun</a>
        </div>
    </div>
</body>
</html>
