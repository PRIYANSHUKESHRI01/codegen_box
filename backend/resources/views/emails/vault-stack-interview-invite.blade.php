@php
    $trackLabel = $stackName ?: ($rawHeading ?: 'Technical Track');
    $barWidth = max(0, min(100, (int) $profilePercent));
    $hasSpecificTrack = !empty($stackName) || !empty($rawHeading);
    $isReminder = ($reminderNumber ?? 0) > 0;
    $preheader = "Congratulations! Your Mellow Vault profile crossed {$barWidth}% — you're shortlisted for the {$trackLabel} Vault AI Interview and just one step away from 100% Verified Candidate visibility.";
    $rounds = !empty($roundTitles) ? $roundTitles : [
        'Round 1 — Core Foundations & System Thinking',
        'Round 2 — Practical Architecture & Stack Depth',
        'Round 3 — Production Scenarios & Debugging',
    ];
@endphp
@include('emails.partials.header', ['width' => 600, 'category' => 'Vault AI Interview', 'preheader' => $preheader])
                    {{-- Hero Header --}}
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            @if ($isReminder)
                            <span style="display:inline-block; background-color:#FEF3C7; color:#92400E; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px; border:1px solid #FDE68A;">
                                Action Reminder #{{ $reminderNumber }} &middot; Your Shortlist Slot Is Waiting
                            </span>
                            @else
                            <span style="display:inline-block; background-color:#D1FAE5; color:#065F46; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px; border:1px solid #A7F3D0;">
                                Shortlisted &middot; {{ $barWidth }}% Profile Complete
                            </span>
                            @endif

                            <h1 class="em-h" style="font-size:24px; line-height:1.26; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                @if ($hasSpecificTrack)
                                    Congratulations &mdash; You&apos;re Shortlisted! One Step Left to Unlock Your {{ $trackLabel }} Employer Spotlight
                                @else
                                    Congratulations &mdash; You&apos;re Shortlisted! One Step Left to Unlock Your Employer Spotlight
                                @endif
                            </h1>

                            <p class="em-p" style="font-size:15px; line-height:1.7; color:#475569; margin:0 0 18px 0;">
                                Hi {{ $user->name }},<br>
                                Your Mellow Vault profile is already <strong>{{ $barWidth }}% complete</strong> &mdash; only <strong>one verified step</strong> stands between you and hiring visibility. Once you clear your <strong>{{ $trackLabel }} Vault AI Interview</strong> on AptRun, your profile automatically reaches <strong>100% completion</strong>, earns the <strong>Verified Candidate</strong> seal, and goes live directly in front of hiring employers ready to hire.
                            </p>
                        </td>
                    </tr>

                    {{-- 90% -> 100% Verified Milestone Strip --}}
                    <tr>
                        <td style="padding:0 32px 18px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:14px; border:1px solid #E2E8F0;">
                                <tr>
                                    <td style="padding:16px 18px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td align="left" class="em-box-label em-muted" style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.07em; color:#64748B;">
                                                    Mellow Vault Hiring Readiness
                                                </td>
                                                <td align="right" style="font-size:13px; font-weight:800; color:#059669;">
                                                    {{ $barWidth }}% &rarr; 100% (Verified &amp; Ready for Hire)
                                                </td>
                                            </tr>
                                        </table>
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:9px; background-color:#E2E8F0; border-radius:999px; overflow:hidden;">
                                            <tr>
                                                <td style="width:{{ $barWidth }}%; height:8px; line-height:8px; font-size:0; background-color:#10B981; background-image:linear-gradient(90deg,#4F46E5 0%,#0EA5E9 55%,#10B981 100%); border-radius:999px;">&nbsp;</td>
                                                @if ($barWidth < 100)
                                                <td style="width:{{ 100 - $barWidth }}%; height:8px; line-height:8px; font-size:0;">&nbsp;</td>
                                                @endif
                                            </tr>
                                        </table>
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
                                            <tr>
                                                <td width="33%" valign="top" style="padding-right:6px;">
                                                    <p style="margin:0; font-size:11.5px; font-weight:800; color:#0F172A;" class="em-h">&#10003; 100% Profile Done</p>
                                                    <p style="margin:2px 0 0 0; font-size:11px; line-height:1.4; color:#64748B;" class="em-muted">Closes the final 10% automatically.</p>
                                                </td>
                                                <td width="33%" valign="top" style="padding:0 6px;">
                                                    <p style="margin:0; font-size:11.5px; font-weight:800; color:#059669;">&#9733; Verified Candidate</p>
                                                    <p style="margin:2px 0 0 0; font-size:11px; line-height:1.4; color:#64748B;" class="em-muted">Trusted AI-evaluated technical badge.</p>
                                                </td>
                                                <td width="34%" valign="top" style="padding-left:6px;">
                                                    <p style="margin:0; font-size:11.5px; font-weight:800; color:#4F46E5;">&#128065; Visible to Employers</p>
                                                    <p style="margin:2px 0 0 0; font-size:11px; line-height:1.4; color:#64748B;" class="em-muted">Listed Ready for Hire on Mellow Vault.</p>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Interview Track Card --}}
                    <tr>
                        <td style="padding:0 32px 10px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#FFFFFF; border-radius:16px; border:1px solid #CBD5E1; overflow:hidden; box-shadow:0 8px 24px -14px rgba(79,70,229,0.35);">
                                <tr>
                                    <td style="height:4px; line-height:4px; font-size:0; background-color:#4F46E5; background-image:linear-gradient(90deg,#4F46E5,#7C3AED,#10B981);">&nbsp;</td>
                                </tr>
                                <tr>
                                    <td style="padding:20px 22px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td align="left" valign="middle">
                                                    <span class="em-muted" style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#4F46E5;">
                                                        {{ $roleTitle ?: 'AptRun Qualification Track' }}
                                                    </span>
                                                </td>
                                                <td align="right" valign="middle">
                                                    <span style="display:inline-block; background-color:#D1FAE5; color:#065F46; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; padding:4px 10px; border-radius:999px;">
                                                        Open Now &middot; Ready for You
                                                    </span>
                                                </td>
                                            </tr>
                                        </table>

                                        <p class="em-h" style="font-size:20px; font-weight:800; letter-spacing:-0.015em; color:#0F172A; margin:10px 0 4px 0;">
                                            {{ $trackLabel }}
                                        </p>

                                        @if ($rawHeading && $stackName && strcasecmp($rawHeading, $stackName) !== 0)
                                        <p class="em-muted" style="font-size:12px; font-weight:600; color:#64748B; margin:0 0 8px 0;">
                                            Matched from your Mellow Vault profile: {{ $rawHeading }}
                                        </p>
                                        @endif

                                        @if (!empty($stackBlurb))
                                        <p class="em-p" style="font-size:13.5px; line-height:1.6; color:#475569; margin:6px 0 14px 0;">
                                            {{ $stackBlurb }}
                                        </p>
                                        @else
                                        <p class="em-p" style="font-size:13.5px; line-height:1.6; color:#475569; margin:6px 0 14px 0;">
                                            Three conversational AI-moderated voice rounds crafted specifically around real-world architecture, debugging, and engineering decisions in your stack.
                                        </p>
                                        @endif

                                        {{-- 3-metric metadata row --}}
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-rule" style="border-top:1px solid #E2E8F0; border-bottom:1px solid #E2E8F0;">
                                            <tr>
                                                <td width="33%" style="padding:10px 6px 10px 0;">
                                                    <p class="em-muted" style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#64748B; margin:0 0 2px 0;">Format</p>
                                                    <p class="em-h" style="font-size:13px; font-weight:700; color:#0F172A; margin:0;">3 Voice Sets</p>
                                                </td>
                                                <td width="33%" style="padding:10px 6px;">
                                                    <p class="em-muted" style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#64748B; margin:0 0 2px 0;">Duration</p>
                                                    <p class="em-h" style="font-size:13px; font-weight:700; color:#0F172A; margin:0;">~15m / round</p>
                                                </td>
                                                <td width="34%" style="padding:10px 0 10px 6px;">
                                                    <p class="em-muted" style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#64748B; margin:0 0 2px 0;">Unlock Bar</p>
                                                    <p style="font-size:13px; font-weight:800; color:#059669; margin:0;">60%+ Avg Score</p>
                                                </td>
                                            </tr>
                                        </table>

                                        {{-- Round breakdown --}}
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
                                            @foreach ($rounds as $idx => $rTitle)
                                            <tr>
                                                <td width="24" valign="top" style="padding:4px 0;">
                                                    <span style="display:inline-block; width:18px; height:18px; line-height:18px; text-align:center; border-radius:999px; background-color:#EEF2FF; color:#4F46E5; font-size:10px; font-weight:800;">
                                                        {{ $idx + 1 }}
                                                    </span>
                                                </td>
                                                <td valign="middle" class="em-p" style="padding:4px 0; font-size:12.5px; font-weight:600; color:#334155;">
                                                    {{ $rTitle }}
                                                </td>
                                            </tr>
                                            @endforeach
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Direct 1-Click CTA --}}
                    <tr>
                        <td style="padding:18px 32px 10px 32px;" align="left">
                            <a href="{{ $interviewUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1,#0EA5E9); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:800; letter-spacing:0.01em; padding:15px 34px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 10px 24px -10px rgba(79,70,229,0.68);">
                                Start {{ $stackName ?: 'Vault AI' }} Interview &rarr;
                            </a>
                            <p class="em-muted" style="font-size:12px; line-height:1.6; color:#64748B; margin:12px 0 0 0;">
                                <strong>1-Click Direct Launch:</strong> Opens your {{ $trackLabel }} interview directly if you&apos;re signed in, or takes you straight in after signing in.
                            </p>
                        </td>
                    </tr>

                    {{-- Detailed Benefits: Why Taking Your Interview on AptRun Sets You Apart --}}
                    <tr>
                        <td style="padding:14px 32px 6px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F0FDF4; border-radius:14px; border:1px solid #BBF7D0;">
                                <tr>
                                    <td style="padding:18px 20px;">
                                        <p style="margin:0 0 4px 0; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#059669;">
                                            Why Clear Your Vault AI Interview?
                                        </p>
                                        <h2 class="em-h" style="margin:0 0 12px 0; font-size:17px; font-weight:800; color:#0F172A; line-height:1.3;">
                                            Turn your skills into an employer-trusted hiring pass
                                        </h2>
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td valign="top" width="22" style="padding:0 0 10px 0; font-size:14px; color:#059669; font-weight:800;">01</td>
                                                <td valign="top" class="em-p" style="padding:0 0 10px 8px; font-size:13px; line-height:1.55; color:#1E293B;">
                                                    <strong>Unlock 100% Profile Completion &amp; Employer Visibility:</strong> As soon as you pass (60%+ avg), your Mellow Vault profile jumps from <strong>{{ $barWidth }}% to 100%</strong>, flips to <strong>Verified Candidate &mdash; Ready for Hire</strong>, and appears directly to hiring teams actively scouting verified engineers.
                                                </td>
                                            </tr>
                                            <tr>
                                                <td valign="top" width="22" style="padding:0 0 10px 0; font-size:14px; color:#059669; font-weight:800;">02</td>
                                                <td valign="top" class="em-p" style="padding:0 0 10px 8px; font-size:13px; line-height:1.55; color:#1E293B;">
                                                    <strong>Skip Cold-Application Crowds:</strong> Instead of competing with thousands of unverified resumes, recruiters see your structured scorecard, technical breakdown PDF report, and verified identity upfront.
                                                </td>
                                            </tr>
                                            <tr>
                                                <td valign="top" width="22" style="padding:0; font-size:14px; color:#059669; font-weight:800;">03</td>
                                                <td valign="top" class="em-p" style="padding:0 0 0 8px; font-size:13px; line-height:1.55; color:#1E293B;">
                                                    <strong>Actionable AI Engineering Feedback:</strong> After every set you receive clear rubric scoring on technical clarity, depth, and communication so you grow even while qualifying.
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Boom Features of AptRun --}}
                    <tr>
                        <td style="padding:12px 32px 6px 32px;">
                            <p class="em-muted" style="margin:0 0 4px 0; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#4F46E5;">
                                Built Inside AptRun
                            </p>
                            <h2 class="em-h" style="margin:0 0 12px 0; font-size:17px; font-weight:800; color:#0F172A; line-height:1.3;">
                                Why Developers &amp; Hiring Partners Trust AptRun
                            </h2>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#127897; AI Voice Technical Rounds</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">Conversational, stack-specific interviews testing real architecture, debugging &amp; engineering depth &mdash; not generic guesswork.</p>
                                    </td>
                                    <td width="2%" style="font-size:0;">&nbsp;</td>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#128737; Dual-Camera Credibility</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">Tamper-proof webcam, voice biometrics &amp; second-camera QR verification so employers trust every badge 100%.</p>
                                    </td>
                                </tr>
                                <tr><td colspan="3" style="height:8px; font-size:0;">&nbsp;</td></tr>
                                <tr>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#9889; Live Coding Arena &amp; Contests</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">Production multi-language judge, curated DSA mastery drills, plus Daily &amp; Weekly Contests with leaderboard rewards.</p>
                                    </td>
                                    <td width="2%" style="font-size:0;">&nbsp;</td>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#128736; Real-World Project Lab</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">Ship industry-grade projects with structured SOWs, verified GitHub repositories &amp; live deployments reviewed for portfolio proof.</p>
                                    </td>
                                </tr>
                                <tr><td colspan="3" style="height:8px; font-size:0;">&nbsp;</td></tr>
                                <tr>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#127942; Hackathons &amp; Build Sprints</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">Compete solo or in teams in high-impact hackathons scored on shipped architecture, product craft &amp; execution.</p>
                                    </td>
                                    <td width="2%" style="font-size:0;">&nbsp;</td>
                                    <td width="49%" valign="top" class="em-box em-rule" style="background-color:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:13px 14px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#0F172A;">&#129302; AI Learning Centre &amp; AptBot</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#475569;">24/7 AI mentor, Core CS &amp; Soft Skills readiness assessments, Domain Prep, and personalized study paths to level up fast.</p>
                                    </td>
                                </tr>
                                <tr><td colspan="3" style="height:8px; font-size:0;">&nbsp;</td></tr>
                                <tr>
                                    <td colspan="3" valign="top" class="em-box em-rule" style="background-color:#EEF2FF; border:1px solid #C7D2FE; border-radius:12px; padding:13px 15px;">
                                        <p class="em-h" style="margin:0 0 4px 0; font-size:13px; font-weight:800; color:#312E81;">&#128640; Direct Mellow Vault Hiring &amp; Readiness Score</p>
                                        <p class="em-p" style="margin:0; font-size:12px; line-height:1.5; color:#1E1B4B;">Your Verified AI Interview pass (100% profile completion), Readiness Score, Project Lab builds &amp; Hackathon outcomes sync straight to Mellow Vault companies &mdash; putting you visibly in front of recruiters as <strong>Ready for Hire</strong>.</p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Attached Guide Callout --}}
                    <tr>
                        <td style="padding:10px 32px 2px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:12px; border:1px solid #CBD5E1;">
                                <tr>
                                    <td style="padding:12px 15px; font-size:12.5px; line-height:1.55; color:#334155;" class="em-p">
                                        <strong class="em-h" style="color:#0F172A;">&#128206; Attached: AptRun-Student-User-Guide.pdf</strong><br>
                                        We&apos;ve attached your complete AptRun guide inside this email &mdash; covering Vault AI Interviews, Coding Arena, Project Lab, Hackathons, AI Learning Centre, and how to stand out to Mellow Vault employers.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Dual-Camera & Setup Requirements Card --}}
                    <tr>
                        <td style="padding:12px 32px 6px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#EEF2FF; border-radius:12px; border:1px solid #C7D2FE;">
                                <tr>
                                    <td style="padding:14px 16px; font-size:12.5px; line-height:1.6; color:#1E1B4B;">
                                        <p style="margin:0 0 6px 0; font-weight:800; font-size:13px; color:#312E81;">
                                            &#128241; Back-Side Phone Camera Required (Dual-Camera Proctoring)
                                        </p>
                                        <p style="margin:0;">
                                            To keep Vault AI credentials trusted by hiring partners, keep a <strong>charged smartphone</strong> ready alongside your laptop/desktop. Before your interview starts, scan the on-screen <strong>QR code</strong> with your phone and position it <strong>behind and slightly to your side</strong> so your laptop screen, keyboard, and desk stay clearly visible.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Quick tip strip --}}
                    <tr>
                        <td style="padding:6px 32px 14px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#FFFBEB; border-radius:10px; border:1px solid #FDE68A;">
                                <tr>
                                    <td style="padding:11px 14px; font-size:12px; line-height:1.55; color:#92400E;">
                                        <strong>Before you begin:</strong> Use desktop Chrome/Edge in a quiet, well-lit room with your mic and webcam ready. Scoring <strong>60%+ average across the 3 sets</strong> completes your profile to <strong>100%</strong> and marks you <strong>Verified &amp; Ready for Hire</strong> on Mellow Vault.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
@include('emails.partials.footer', [
    'note' => "You received this email because your Mellow Vault developer profile reached {$barWidth}%. Automated follow-ups stop automatically once you start your Vault AI Interview or after 7 days.",
    'reason' => 'You are receiving this email as a registered developer on Mellow Vault & AptRun.',
    'unsubscribeUrl' => $unsubscribeUrl,
])
