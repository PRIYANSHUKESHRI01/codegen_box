@php
    $tz = config('app.display_timezone', 'Asia/Kolkata');
    $fmt = fn ($d) => $d ? $d->copy()->timezone($tz)->format('D, j M Y \a\t g:i A') : null;
    $college = $drive->college?->name ?? $user->college?->name ?? 'your college';
    $siteUrl = rtrim((string) config('brand.site_url', config('app.url')), '/');
    $driveUrl = $siteUrl.'/dashboard/drives?campusDrive='.urlencode($drive->slug);
    $isRoundOnly = $kind === \App\Jobs\SendCampusDriveMail::KIND_ROUND_SCHEDULED && $round !== null;

    $regDeadline = $fmt($drive->registration_ends_at ?? $drive->ends_at);
    $regOpens = $fmt($drive->registration_starts_at);
    $driveStarts = $fmt($drive->starts_at);
    $driveEnds = $fmt($drive->ends_at);

    $roundTypeLabel = static fn (string $type): string => match ($type) {
        \App\Models\CampusDriveRound::TYPE_SOFT_SKILLS => 'Soft Skills Assessment',
        \App\Models\CampusDriveRound::TYPE_CODING => 'Coding Round',
        \App\Models\CampusDriveRound::TYPE_AI_INTERVIEW => 'AI Technical Interview',
        default => ucfirst(str_replace('_', ' ', $type)),
    };

    $publishedRounds = $drive->rounds
        ->filter(fn ($r) => $r->status === \App\Models\CampusDriveRound::STATUS_PUBLISHED)
        ->sortBy('round_number')
        ->values();

    if ($isRoundOnly) {
        $badge = "Round {$round->round_number} Scheduled";
        $badgeBg = '#D1FAE5';
        $badgeFg = '#065F46';
        $headline = "{$round->title} is scheduled";
        $lead = "A new round has been scheduled for your placement drive ({$drive->title}) at {$college}. Review the timing and join directly from Upcoming Drives.";
        $preheader = "Round {$round->round_number}: {$round->title} — {$drive->title}";
        $ctaLabel = 'Open Placement Drive';
    } else {
        $badge = 'Campus Placement Drive';
        $badgeBg = '#E0E7FF';
        $badgeFg = '#3730A3';
        $headline = $drive->company_name
            ? "{$drive->company_name} Placement Drive Scheduled"
            : 'New Placement Drive Scheduled';
        $lead = "{$college} has scheduled {$drive->title} for your cohort on AptRun. Register before the deadline and check the round schedule below.";
        $preheader = $drive->title.($regDeadline ? ' · Register by '.$regDeadline : '');
        $ctaLabel = 'View Drive & Register';
    }
@endphp
@include('emails.partials.header', ['category' => 'Placement Drive', 'preheader' => $preheader])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:{{ $badgeBg }}; color:{{ $badgeFg }}; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px;">
                                {{ $badge }}
                            </span>
                            <h1 class="em-h" style="font-size:24px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">{{ $headline }}</h1>
                            <p class="em-p" style="font-size:15px; line-height:1.7; color:#475569; margin:0 0 18px 0;">
                                Hi {{ $user->name }}, {{ $lead }}
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F6F8FC; border-radius:12px; border:1px solid #E3E7EF;">
                                <tr>
                                    <td style="padding:18px 20px;">
                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">Drive Details</p>
                                        <p class="em-h" style="font-size:15.5px; font-weight:700; color:#111827; margin:0 0 {{ $drive->description ? '6' : '12' }}px 0;">
                                            {{ $drive->title }}@if ($drive->company_name) &middot; {{ $drive->company_name }}@endif
                                        </p>
                                        @if ($drive->description)
                                            <p class="em-p" style="font-size:13.5px; line-height:1.65; color:#475569; margin:0 0 14px 0;">{{ \Illuminate\Support\Str::limit($drive->description, 240) }}</p>
                                        @endif

                                        @if ($isRoundOnly)
                                            @php
                                                $rOpens = $fmt($round->scheduled_at);
                                                $rCloses = $fmt($round->ends_at);
                                            @endphp
                                            <div style="background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:12px 14px; margin-bottom:12px;">
                                                <p style="font-size:11px; font-weight:700; color:#065F46; margin:0 0 4px 0; text-transform:uppercase; letter-spacing:0.06em;">
                                                    Round {{ $round->round_number }} &middot; {{ $roundTypeLabel($round->round_type) }}
                                                </p>
                                                <p style="font-size:14.5px; font-weight:700; color:#0F172A; margin:0 0 6px 0;">{{ $round->title }}</p>
                                                <p style="font-size:13px; color:#334155; margin:0; line-height:1.55;">
                                                    <strong>Duration:</strong> {{ (int) $round->duration_minutes }} minutes
                                                    @if ($rOpens)<br><strong>Opens:</strong> {{ $rOpens }} IST @endif
                                                    @if ($rCloses)<br><strong>Closes:</strong> {{ $rCloses }} IST @endif
                                                </p>
                                            </div>
                                        @else
                                            @if ($regOpens)
                                                <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Registration Opens</p>
                                                <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 10px 0;">{{ $regOpens }} IST</p>
                                            @endif
                                            @if ($regDeadline)
                                                <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Registration Deadline</p>
                                                <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 10px 0;">{{ $regDeadline }} IST</p>
                                            @endif
                                            @if ($driveStarts || $driveEnds)
                                                <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Drive Window</p>
                                                <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 12px 0;">
                                                    @if ($driveStarts && $driveEnds)
                                                        {{ $driveStarts }} IST &ndash; {{ $driveEnds }} IST
                                                    @elseif ($driveStarts)
                                                        Starts {{ $driveStarts }} IST
                                                    @else
                                                        Until {{ $driveEnds }} IST
                                                    @endif
                                                </p>
                                            @endif

                                            @if ($publishedRounds->isNotEmpty())
                                                <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:4px 0 6px 0; text-transform:uppercase; letter-spacing:0.07em;">Scheduled Rounds</p>
                                                @foreach ($publishedRounds as $r)
                                                    @php
                                                        $rStart = $fmt($r->scheduled_at);
                                                    @endphp
                                                    <div style="background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; padding:10px 12px; margin-bottom:8px;">
                                                        <p style="font-size:13.5px; font-weight:700; color:#0F172A; margin:0 0 2px 0;">
                                                            Round {{ $r->round_number }}: {{ $r->title }}
                                                        </p>
                                                        <p style="font-size:12.5px; color:#475569; margin:0; line-height:1.5;">
                                                            {{ $roundTypeLabel($r->round_type) }} &middot; {{ (int) $r->duration_minutes }} min
                                                            @if ($rStart) &middot; Opens {{ $rStart }} IST @endif
                                                        </p>
                                                    </div>
                                                @endforeach
                                            @endif
                                        @endif

                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:8px 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">Proctoring Setup</p>
                                        <p class="em-p" style="font-size:13px; line-height:1.55; color:#374151; margin:0;">
                                            Keep your laptop webcam, microphone, and smartphone ready for QR dual-camera monitoring in proctored rounds.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 32px;">
                            <a href="{{ $driveUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 30px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 8px 18px -8px rgba(79,70,229,0.65);">
                                {{ $ctaLabel }}
                            </a>
                        </td>
                    </tr>
@include('emails.partials.footer', ['note' => "You're receiving this because {$college} scheduled this Campus Placement Drive for your cohort on AptRun. Contact your placement cell if you have eligibility questions."])
