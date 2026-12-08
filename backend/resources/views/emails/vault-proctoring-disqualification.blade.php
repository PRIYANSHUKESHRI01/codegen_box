@php
    $trackLabel = $stackName ?: ($interviewTitle ?: 'Vault AI Interview');
    $reviewedLabel = $reviewedAtLabel ?: now()->format('d M Y, h:i A T');
    $preheader = "Important proctoring notice: Suspicious activity was observed during your {$trackLabel} photograph review, resulting in disqualification.";
    $supportEmail = config('brand.support_email', 'support@aptrun.com');
@endphp
@include('emails.partials.header', ['category' => 'Integrity & Proctoring Notice', 'preheader' => $preheader])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#FEE2E2; color:#991B1B; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px;">
                                Disqualification Notice &middot; Proctoring Review
                            </span>
                            <h1 class="em-h" style="font-size:23px; line-height:1.3; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                Disqualified from the Vault AI Interview
                            </h1>
                            <p class="em-p" style="font-size:14.5px; line-height:1.7; color:#334155; margin:0 0 18px 0;">
                                Dear {{ $user->name }},<br><br>
                                Following our mandatory dual-camera proctoring audit of your <strong>{{ $trackLabel }}</strong> session photographs, our integrity team identified suspicious activity / unfair means that violates AptRun&rsquo;s assessment code of conduct.
                            </p>
                        </td>
                    </tr>

                    {{-- Highlighted direct message written by the integrity reviewer --}}
                    @if (! empty($customMessage))
                        <tr>
                            <td style="padding:0 32px 18px 32px;">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFF7ED; border-radius:12px; border:1px solid #FDBA74; border-left:5px solid #DC2626;">
                                    <tr>
                                        <td style="padding:18px 20px;">
                                            <p style="margin:0 0 8px 0; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#B91C1C;">
                                                Official Disqualification Message &middot; Integrity Review Team
                                            </p>
                                            <div style="margin:0; font-size:15px; line-height:1.7; font-weight:700; color:#1E293B;">
                                                {!! nl2br(e($customMessage)) !!}
                                            </div>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    @endif

                    {{-- Finding summary box --}}
                    <tr>
                        <td style="padding:0 32px 18px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FEF2F2; border-radius:12px; border:1px solid #FECACA;">
                                <tr>
                                    <td style="padding:16px 18px; font-size:13px; line-height:1.65; color:#7F1D1D;">
                                        <p style="margin:0 0 6px 0; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.07em; color:#991B1B;">
                                            What Was Observed
                                        </p>
                                        <p style="margin:0 0 10px 0; font-weight:700; color:#450A0A;">
                                            {{ $reason }}
                                        </p>
                                        <p style="margin:0; font-size:12px; color:#991B1B;">
                                            Reviewed on {{ $reviewedLabel }} &middot; Front webcam &amp; back-side phone camera audit
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Impact on scores & Mellow Vault --}}
                    <tr>
                        <td style="padding:0 32px 18px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
                                <tr>
                                    <td style="padding:16px 18px; font-size:13.5px; line-height:1.65; color:#334155;">
                                        <p style="margin:0 0 8px 0; font-weight:800; color:#0F172A;">
                                            Consequences Applied Immediately
                                        </p>
                                        <ul style="margin:0; padding-left:18px;">
                                            <li style="margin-bottom:6px;">Your <strong>Vault AI Interview score has been set to 0%</strong>, your access has been revoked, and your current qualification status is marked <strong>Disqualified</strong>.</li>
                                            <li style="margin-bottom:6px;">Any prior Vault AI Interview scores or badges linked to this evaluation are invalidated and cannot be used for hiring partner shortlisting.</li>
                                            <li>Your profile has been withdrawn from <strong>Mellow Vault</strong> hiring partner visibility under zero-tolerance integrity guidelines.</li>
                                        </ul>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:0 32px 24px 32px;">
                            <p class="em-p" style="font-size:13px; line-height:1.65; color:#475569; margin:0;">
                                AptRun enforces strict dual-camera proctoring to guarantee fairness for genuine developers and hiring partners. If you believe this decision was made in error and have a valid explanation, reply directly or write to
                                <a href="mailto:{{ $supportEmail }}" style="color:#4F46E5; font-weight:700; text-decoration:none;">{{ $supportEmail }}</a>
                                within 7 days.
                            </p>
                        </td>
                    </tr>
@include('emails.partials.footer', [
    'note' => 'This is an automated compliance notice generated immediately after a proctoring evidence review.',
    'reason' => 'You received this notification regarding your AptRun Vault AI Interview integrity status.',
    'unsubscribeUrl' => null,
])
