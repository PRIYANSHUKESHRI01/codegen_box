<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Enterprise Cookie & Privacy Consent Configuration (GDPR / DPDP Ready)
    |--------------------------------------------------------------------------
    |
    | Bump `policy_version` whenever material cookie categories or vendors
    | change so users are cleanly re-prompted for updated consent.
    */
    'policy_version' => env('COOKIE_CONSENT_POLICY_VERSION', '2026-12'),

    'consent_ttl_days' => (int) env('COOKIE_CONSENT_TTL_DAYS', 365),

    'categories' => [
        [
            'key' => 'necessary',
            'title' => 'Strictly Necessary',
            'required' => true,
            'default' => true,
            'description' => 'Essential for authentication, session security, exam proctoring integrity, and storing your privacy choices. Cannot be disabled.',
            'cookies' => [
                ['name' => 'aptrun_token', 'provider' => 'AptRun', 'purpose' => 'Encrypted bearer session token for signed-in users.', 'retention' => '30 days'],
                ['name' => 'aptrun_cookie_consent', 'provider' => 'AptRun', 'purpose' => 'Remembers your cookie consent preferences and receipt ID.', 'retention' => '12 months'],
                ['name' => 'aptrun_cid', 'provider' => 'AptRun', 'purpose' => 'Anonymous consent-receipt correlation identifier.', 'retention' => '12 months'],
            ],
        ],
        [
            'key' => 'functional',
            'title' => 'Functional & Preferences',
            'required' => false,
            'default' => false,
            'description' => 'Remembers your theme (light/dark), coding editor language, layout settings, and AptBot support continuity.',
            'cookies' => [
                ['name' => 'aptrun-theme', 'provider' => 'AptRun', 'purpose' => 'Stores your preferred light or dark display theme.', 'retention' => 'Persistent'],
                ['name' => 'aptrun_editor_prefs', 'provider' => 'AptRun', 'purpose' => 'Remembers preferred programming language and IDE pane layout.', 'retention' => 'Persistent'],
            ],
        ],
        [
            'key' => 'analytics',
            'title' => 'Analytics & Performance',
            'required' => false,
            'default' => false,
            'description' => 'Helps us understand page reliability, learning engagement, and feature performance so we can improve AptRun.',
            'cookies' => [
                ['name' => 'aptrun-visit', 'provider' => 'AptRun', 'purpose' => 'Tracks session navigation timing and scroll depth for product reliability.', 'retention' => 'Session (30 min idle)'],
                ['name' => '_ga / _ga_*', 'provider' => 'Google / Firebase', 'purpose' => 'Aggregated usage and latency telemetry when Google Analytics is active.', 'retention' => 'Up to 13 months'],
            ],
        ],
        [
            'key' => 'marketing',
            'title' => 'Marketing & Personalization',
            'required' => false,
            'default' => false,
            'description' => 'Measures campaign effectiveness and tailors relevant placement drives, hackathons, and skill programs.',
            'cookies' => [
                ['name' => 'aptrun_utm_attribution', 'provider' => 'AptRun', 'purpose' => 'Attributes campus campaign and referral sign-ups.', 'retention' => '30 days'],
            ],
        ],
    ],
];
