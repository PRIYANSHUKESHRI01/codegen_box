@php
    $collegeName = $tpo->college?->name ?? 'your institution';
    $loginUrl = rtrim((string) config('brand.site_url'), '/') . '/login?portal=tpo';
    $issuedAt = ($tpo->credentials_email_sent_at ?? $tpo->created_at)?->diffForHumans() ?? 'recently';
@endphp
@include('emails.partials.header', [
    'category' => 'Campus Onboarding',
    'preheader' => "Your {$collegeName} TPO portal is ready — sign in and set your permanent password to begin onboarding students.",
])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#FEF3C7; color:#92400E; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:4px;">
                                {{ $reminderNumber > 1 ? 'Reminder #' . $reminderNumber . ' · ' : '' }}Password Setup Pending
                            </span>
                            <h1 class="em-h" style="font-size:24px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                Activate your {{ $collegeName }} TPO portal
                            </h1>
                            <p class="em-p" style="font-size:15px; line-height:1.7; color:#475569; margin:0 0 16px 0;">
                                Hi {{ $tpo->name }}, your Training &amp; Placement Officer workspace for <strong>{{ $collegeName }}</strong> was provisioned {{ $issuedAt }}, and your account is still waiting for permanent password setup.
                            </p>
                            <p class="em-p" style="font-size:14.5px; line-height:1.7; color:#475569; margin:0 0 20px 0;">
                                Setting your password takes less than a minute and unlocks bulk student CSV imports, AI-proctored mock interviews, readiness tracking, and campus placement drives for your students.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F6F8FC; border-radius:12px; border:1px solid #E3E7EF;">
                                <tr>
                                    <td style="padding:16px 20px;">
                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 3px 0; text-transform:uppercase; letter-spacing:0.07em;">TPO Sign-In Email</p>
                                        <p class="em-box-value em-h" style="font-size:14.5px; color:#0F172A; margin:0 0 14px 0; font-family: 'SF Mono', Consolas, monospace;">{{ $tpo->email }}</p>
                                        <p class="em-box-label em-muted" style="font-size:11px; font-weight:700; color:#64748B; margin:0 0 4px 0; text-transform:uppercase; letter-spacing:0.07em;">Quick 3-Step Activation</p>
                                        <p class="em-p" style="font-size:13.5px; line-height:1.65; color:#334155; margin:0;">
                                            1. Open the login page and choose the <strong>College TPO</strong> portal.<br>
                                            2. Sign in with the temporary password from your welcome email (or use <strong>Forgot password</strong> to receive a fresh verification code).<br>
                                            3. Verify your OTP, set your permanent password, and import your student roster.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 32px;">
                            <a href="{{ $loginUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 30px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 8px 18px -8px rgba(79,70,229,0.65);">
                                Set Password &amp; Activate Portal
                            </a>
                        </td>
                    </tr>
@php
    $note = 'You are receiving this 24-hour reminder because your campus TPO account still has its temporary password active. Reminders are sent for up to 7 days and stop automatically as soon as you set your permanent password. Need help? Contact ' . config('brand.support_email') . '.';
@endphp
@include('emails.partials.footer', ['note' => $note])
