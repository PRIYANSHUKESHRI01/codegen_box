<?php

/*
|--------------------------------------------------------------------------
| Landing-Page Festivals & Seasonal Animations
|--------------------------------------------------------------------------
|
| Registry of seasonal experiences SuperAdmin can toggle on or off for the
| public landing page (`/`). Only one festival may be active at a time.
|
| `implemented` marks whether the frontend animation suite is built and
| ship-ready. Unimplemented entries (Diwali, New Year, Holi, etc.) appear
| in SuperAdmin as planned/coming-soon so the team can preview the roadmap
| without accidentally activating an empty theme in production.
|
*/

return [

    'festivals' => [

        'christmas' => [
            'name' => 'Christmas',
            'tagline' => 'Winter Frost & Holiday Cheer',
            'description' => 'Subtle GPU-friendly snowfall & frost motes, Google-style festive Santa cap on the AptRun logo, frosted header fairy lights, and a soft winter hero aurora.',
            'season_window' => 'Dec 15 – Dec 31',
            'accent_color' => '#E11D48',
            'secondary_color' => '#059669',
            'implemented' => true,
            'default_active' => false,
            'default_config' => [
                'intensity' => 'balanced', // subtle | balanced | festive
                'snow_enabled' => true,
                'logo_accent' => true,
                'banner_garland' => true,
            ],
        ],

        'new_year' => [
            'name' => 'New Year',
            'tagline' => 'Midnight Sparkle & Fresh Starts',
            'description' => 'Multi-layer parallax snowfall, drifting champagne-gold stardust, subtle ambient sky starbursts, and a celebratory gold spark accent on the AptRun logo.',
            'season_window' => 'Dec 28 – Jan 7',
            'accent_color' => '#D97706',
            'secondary_color' => '#4F46E5',
            'implemented' => true,
            'default_active' => true,
            'default_config' => [
                'intensity' => 'balanced',
                'snow_enabled' => true,
                'logo_accent' => false,
                'banner_garland' => true,
            ],
        ],

        'diwali' => [
            'name' => 'Diwali',
            'tagline' => 'Festival of Lights',
            'description' => 'Warm floating diya embers, soft golden bokeh, and luminous rangoli accents along the hero.',
            'season_window' => 'Oct – Nov',
            'accent_color' => '#F59E0B',
            'secondary_color' => '#EA580C',
            'implemented' => false,
            'default_active' => false,
            'default_config' => [
                'intensity' => 'balanced',
                'show_greeting' => true,
            ],
        ],

        'holi' => [
            'name' => 'Holi',
            'tagline' => 'Festival of Colors',
            'description' => 'Translucent pastel gulal wisps and subtle chromatic shimmer around the hero aurora.',
            'season_window' => 'March',
            'accent_color' => '#EC4899',
            'secondary_color' => '#8B5CF6',
            'implemented' => false,
            'default_active' => false,
            'default_config' => [
                'intensity' => 'balanced',
                'show_greeting' => true,
            ],
        ],

        'eid' => [
            'name' => 'Eid',
            'tagline' => 'Crescent & Starlight',
            'description' => 'Delicate crescent moon mark accent and warm twilight lantern glow.',
            'season_window' => 'Seasonal',
            'accent_color' => '#10B981',
            'secondary_color' => '#F59E0B',
            'implemented' => false,
            'default_active' => false,
            'default_config' => [
                'intensity' => 'balanced',
                'show_greeting' => true,
            ],
        ],

        'independence_day' => [
            'name' => 'Independence Day',
            'tagline' => 'Tricolor Ribbon',
            'description' => 'Restrained saffron, white, and emerald aurora hairline along the navbar and hero.',
            'season_window' => 'Aug 15',
            'accent_color' => '#F97316',
            'secondary_color' => '#16A34A',
            'implemented' => false,
            'default_active' => false,
            'default_config' => [
                'intensity' => 'subtle',
                'show_greeting' => true,
            ],
        ],

    ],

];
