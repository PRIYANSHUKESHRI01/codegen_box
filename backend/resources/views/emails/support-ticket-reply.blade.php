@php
    $site = rtrim((string) config('brand.site_url', 'https://aptrun.com'), '/');
    $portalUrl = $site . '/settings?tab=support&ticket=' . urlencode((string) $ticket->ticket_number);
    $statusMap = [
        'open' => ['label' => 'Sent', 'bg' => '#E0F2FE', 'fg' => '#0369A1', 'bd' => '#BAE6FD'],
        'in_review' => ['label' => 'Under Review', 'bg' => '#EEF2FF', 'fg' => '#4338CA', 'bd' => '#C7D2FE'],
        'replied' => ['label' => 'Support Replied', 'bg' => '#EEF2FF', 'fg' => '#4F46E5', 'bd' => '#C7D2FE'],
        'resolved' => ['label' => 'Resolved', 'bg' => '#D1FAE5', 'fg' => '#065F46', 'bd' => '#A7F3D0'],
        'closed' => ['label' => 'Closed', 'bg' => '#F1F5F9', 'fg' => '#475569', 'bd' => '#CBD5E1'],
    ];
    $badge = $statusMap[$ticket->status] ?? $statusMap['replied'];
    $staffLabel = trim((string) ($responderName ?? 'AptRun Support Team'));
@endphp
@include('emails.partials.header', [
    'category' => 'Support Reply',
    'preheader' => 'AptRun Support replied to your Ticket #' . $ticket->ticket_number . ': ' . \Illuminate\Support\Str::limit(trim($replyMessage), 90),
])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:{{ $badge['bg'] }}; color:{{ $badge['fg'] }}; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px; margin-bottom:10px; border:1px solid {{ $badge['bd'] }};">
                                Ticket #{{ $ticket->ticket_number }} &middot; {{ $badge['label'] }}
                            </span>
                            <h1 class="em-h" style="font-size:22px; line-height:1.3; font-weight:800; letter-spacing:-0.02em; margin:6px 0 10px 0; color:#0F172A;">
                                Hi {{ $ticket->name }}, we&rsquo;ve updated your query
                            </h1>
                            <p class="em-p" style="font-size:14px; line-height:1.65; color:#475569; margin:0 0 18px 0;">
                                Thank you for reaching out via <strong>AptBot Support</strong>. Here is the official response from our support team regarding <strong class="em-h" style="color:#0F172A;">{{ $ticket->subject }}</strong>:
                            </p>
                        </td>
                    </tr>

                    {{-- Official Support Reply Card --}}
                    <tr>
                        <td style="padding:0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:14px; border:1px solid #C7D2FE; border-left:4px solid #4F46E5;">
                                <tr>
                                    <td style="padding:20px 22px;">
                                        <p style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#4F46E5; margin:0 0 8px 0;">
                                            Official Response &bull; {{ $staffLabel }} (support@aptrun.com)
                                        </p>
                                        <div class="em-h" style="font-size:14px; line-height:1.7; color:#0F172A; margin:0; white-space:pre-wrap;">{{ trim($replyMessage) }}</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Original Query Context --}}
                    <tr>
                        <td style="padding:18px 32px 0 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
                                <tr>
                                    <td style="padding:14px 18px;">
                                        <p class="em-muted" style="font-size:11px; font-weight:700; color:#64748B; text-transform:uppercase; letter-spacing:0.06em; margin:0 0 6px 0;">
                                            Your Original Query ({{ optional($ticket->created_at)->format('d M Y, h:i A') }})
                                        </p>
                                        <p class="em-p" style="font-size:13px; line-height:1.6; color:#475569; margin:0; white-space:pre-wrap;">{{ $ticket->message }}</p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    {{-- Action Button --}}
                    <tr>
                        <td style="padding:22px 32px 10px 32px;">
                            <a href="{{ $portalUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:700; letter-spacing:0.01em; padding:12px 26px; border-radius:10px; border:1px solid #4338CA; box-shadow:0 6px 14px -6px rgba(79,70,229,0.65);">
                                View Query &amp; Reply in AptRun
                            </a>
                        </td>
                    </tr>
@include('emails.partials.footer', [
    'note' => 'You can reply directly to support@aptrun.com or send a follow-up message from AptBot → My Queries in your AptRun dashboard.',
    'reason' => 'You are receiving this email because you submitted Support Ticket #' . $ticket->ticket_number . ' on AptRun.',
])
