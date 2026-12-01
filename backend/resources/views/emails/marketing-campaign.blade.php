@include('emails.partials.header', ['category' => 'AptRun Updates', 'preheader' => $renderedPreviewText ?: $renderedSubject])
                    <tr>
                        <td style="padding:20px 32px 6px 32px;">
                            <h1 class="em-h" style="font-size:23px; line-height:1.3; font-weight:800; letter-spacing:-0.02em; margin:0 0 16px 0; color:#0F172A;">
                                {{ $renderedSubject }}
                            </h1>
                            <div class="em-p" style="font-size:15px; line-height:1.7; color:#334155;">
                                {!! $renderedBodyHtml !!}
                            </div>
                        </td>
                    </tr>
                    @if (!empty($trackedCtaUrl) && !empty($ctaLabel))
                    <tr>
                        <td style="padding:22px 32px 16px 32px;">
                            <a href="{{ $trackedCtaUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:700; letter-spacing:0.01em; padding:14px 28px; border-radius:12px; border:1px solid #4338CA; box-shadow:0 8px 18px -8px rgba(79,70,229,0.6);">
                                {{ $ctaLabel }}
                            </a>
                        </td>
                    </tr>
                    @endif
                    @if (!empty($openPixelUrl))
                    <tr>
                        <td style="height:1px; line-height:1px; font-size:0;">
                            <img src="{{ $openPixelUrl }}" alt="" width="1" height="1" style="display:block; width:1px; height:1px; border:0; opacity:0;" />
                        </td>
                    </tr>
                    @endif
@php
    $note = 'Sent by the AptRun Growth &amp; Marketing team.';
@endphp
@include('emails.partials.footer', ['note' => $note, 'reason' => 'You are receiving this email as part of AptRun updates and placement outreach.', 'unsubscribeUrl' => $unsubscribeUrl])
