@include('emails.partials.header', ['category' => 'Mellow Vault · Extra Chance', 'preheader' => 'Great news! Your Vault AI Interview access is restored and +1 extra interview attempt is unlocked.'])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#ECFDF5; color:#065F46; border:1px solid #A7F3D0; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px;">
                                &#10003; Re-Access &amp; +1 Extra Chance Approved
                            </span>
                            <h1 class="em-h" style="font-size:23px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                Great news, {{ $user->name }}! You&apos;ve got another shot.
                            </h1>
                            <p class="em-p" style="font-size:15px; line-height:1.68; color:#475569; margin:0 0 18px 0;">
                                The AptRun review team has restored your <strong>Vault AI Technical Interview</strong> access and granted you <strong>+1 extra interview attempt</strong>{{ $stackName ? ' (including re-access for '.$stackName.')' : '' }}. This is your fresh opportunity to earn Mellow Vault employer visibility.
                            </p>
                        </td>
                    </tr>
                    @if(!empty($customNote))
                    <tr>
                        <td style="padding:0 32px 14px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#EFF6FF; border-radius:12px; border:1px solid #BFDBFE;">
                                <tr>
                                    <td style="padding:14px 18px;">
                                        <p style="font-size:10.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#1D4ED8; margin:0 0 4px 0;">Note from AptRun Review Team</p>
                                        <p class="em-h" style="font-size:13.5px; line-height:1.55; color:#0F172A; margin:0;">{{ $customNote }}</p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    @endif
                    <tr>
                        <td style="padding:0 32px 16px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
                                <tr>
                                    <td style="padding:16px 20px;">
                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 8px 0; text-transform:uppercase; letter-spacing:0.07em;">Quick Fair-Play Checklist Before You Start</p>
                                        <p class="em-p" style="font-size:13.5px; line-height:1.65; color:#334155; margin:0;">
                                            1. Keep both your laptop webcam and back-side phone camera active and unobstructed.<br>
                                            2. Stay alone in a well-lit room with zero secondary screens, notes, or mobile lookups.<br>
                                            3. Avoid switching tabs or leaving fullscreen once the evaluation begins.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:6px 32px 24px 32px;">
                            <a href="{{ $interviewUrl }}" style="display:inline-block; background-color:#059669; background-image:linear-gradient(135deg,#059669,#10B981); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 28px; border-radius:12px; border:1px solid #047857;">
                                Start Vault AI Interview Now
                            </a>
                        </td>
                    </tr>
@include('emails.partials.footer', ['note' => "Extra access granted: +1 attempt (Total bonus stack slots on account: {$totalExtraStacks}). Make it count!"])
