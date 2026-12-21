@php
    $tz = config('app.display_timezone', 'Asia/Kolkata');
    $fmt = fn ($d) => $d ? $d->copy()->timezone($tz)->format('D, j M Y \a\t g:i A') : null;
    $college = $user->college?->name ?? 'your college';
    $siteUrl = rtrim((string) config('brand.site_url', config('app.url')), '/');
    $ctaUrl = $siteUrl.'/dashboard/assessments';
    $isNonTech = $program->track === \App\Models\LaunchpadProgram::TRACK_NON_TECH;
    $trackLabel = $isNonTech
        ? 'Non-Tech Track · '.$program->duration_days.'-Day Sprint'
        : 'Tech Track · '.$program->duration_days.'-Day Sprint';
    $roundsDesc = $isNonTech
        ? 'Soft Skills & Aptitude + Role/HR AI Interview across 3 Proctored Assessments'
        : 'Soft Skills + Coding Challenge + Technical AI Interview across 3 Proctored Assessments';
    $startsStr = $fmt($program->starts_at);
    $endsStr = $fmt($program->ends_at);
    $minReadiness = (int) round((float) $program->min_readiness_percent);
    $preheader = "{$trackLabel} · Live for {$college} — complete Assessments 1, 2 & 3 before deadline.";
@endphp
@include('emails.partials.header', ['category' => 'Launchpad 2026', 'preheader' => $preheader])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#E0E7FF; color:#3730A3; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px;">
                                {{ $trackLabel }}
                            </span>
                            <h1 class="em-h" style="font-size:24px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                {{ $program->title }} is Live
                            </h1>
                            <p class="em-p" style="font-size:15px; line-height:1.7; color:#475569; margin:0 0 18px 0;">
                                Hi {{ $user->name }}, {{ $college }} has published <strong>{{ $program->title }}</strong> for your cohort on AptRun. Your {{ (int) $program->duration_days }}-day countdown has started &mdash; open your dashboard to begin Assessment 1.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F6F8FC; border-radius:12px; border:1px solid #E3E7EF;">
                                <tr>
                                    <td style="padding:18px 20px;">
                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">Assessment Structure</p>
                                        <p class="em-box-value em-h" style="font-size:14.5px; font-weight:700; color:#111827; margin:0 0 12px 0;">
                                            {{ $roundsDesc }}
                                        </p>

                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Qualification Criteria</p>
                                        <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 12px 0;">
                                            Complete all 3 Assessments + Maintain {{ $minReadiness }}%+ Readiness Score
                                        </p>

                                        @if ($startsStr || $endsStr)
                                            <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Completion Window</p>
                                            <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 12px 0;">
                                                @if ($startsStr && $endsStr)
                                                    {{ $startsStr }} IST &ndash; {{ $endsStr }} IST
                                                @elseif ($endsStr)
                                                    Complete before {{ $endsStr }} IST
                                                @else
                                                    Starts {{ $startsStr }} IST ({{ (int) $program->duration_days }} days)
                                                @endif
                                            </p>
                                        @endif

                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:4px 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">Dual-Camera Proctoring Ready</p>
                                        <p class="em-p" style="font-size:13px; line-height:1.55; color:#374151; margin:0;">
                                            All rounds run sequentially on a single proctored screen with front webcam + QR-paired back-side phone camera monitoring.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 32px;">
                            <a href="{{ $ctaUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 30px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 8px 18px -8px rgba(79,70,229,0.65);">
                                Open Launchpad Assessments
                            </a>
                        </td>
                    </tr>
@include('emails.partials.footer', ['note' => "You're receiving this because {$college} published {$program->title} for your cohort on AptRun."])
