@php
    $tz = config('app.display_timezone', 'Asia/Kolkata');
    $fmt = fn ($d) => $d ? $d->copy()->timezone($tz)->format('D, j M Y \a\t g:i A') : null;
    $college = $user->college?->name ?? 'your college';
    $siteUrl = rtrim((string) config('brand.site_url', config('app.url')), '/');
    $ctaUrl = $siteUrl.'/dashboard/assessments/view?slug='.urlencode($assessment->slug);
    $rounds = [];
    if ($assessment->include_soft_skills) $rounds[] = 'Soft Skills';
    if ($assessment->include_coding) $rounds[] = 'Coding Round';
    if ($assessment->include_interview) $rounds[] = 'AI Interview';
    $endsStr = $fmt($assessment->ends_at);
    $preheader = $assessment->title.($endsStr ? " · Due {$endsStr} IST" : '');
@endphp
@include('emails.partials.header', ['category' => 'Campus Assessment', 'preheader' => $preheader])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#D1FAE5; color:#065F46; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px;">
                                Assessment Assigned
                            </span>
                            <h1 class="em-h" style="font-size:24px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                {{ $assessment->title }}
                            </h1>
                            <p class="em-p" style="font-size:15px; line-height:1.7; color:#475569; margin:0 0 18px 0;">
                                Hi {{ $user->name }}, an assessment for {{ $college }} is now live on your AptRun Dashboard.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F6F8FC; border-radius:12px; border:1px solid #E3E7EF;">
                                <tr>
                                    <td style="padding:18px 20px;">
                                        @if ($rounds !== [])
                                            <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">Included Rounds</p>
                                            <p class="em-box-value em-h" style="font-size:14.5px; font-weight:700; color:#111827; margin:0 0 12px 0;">
                                                {{ implode(' + ', $rounds) }}
                                            </p>
                                        @endif
                                        @if ($endsStr)
                                            <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 2px 0; text-transform:uppercase; letter-spacing:0.07em;">Completion Deadline</p>
                                            <p class="em-box-value em-h" style="font-size:14px; color:#0F172A; margin:0 0 12px 0;">{{ $endsStr }} IST</p>
                                        @endif
                                        <p class="em-p" style="font-size:13px; line-height:1.55; color:#374151; margin:0;">
                                            Keep your laptop webcam, microphone, and smartphone ready for dual-camera QR proctoring before starting.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 32px;">
                            <a href="{{ $ctaUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 30px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 8px 18px -8px rgba(79,70,229,0.65);">
                                Start Assessment
                            </a>
                        </td>
                    </tr>
@include('emails.partials.footer', ['note' => "You're receiving this because {$college} assigned {$assessment->title} to your cohort on AptRun."])
