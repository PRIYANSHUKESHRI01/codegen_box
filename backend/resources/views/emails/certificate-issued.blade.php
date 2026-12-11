@include('emails.partials.header', ['category' => 'Verified Certificate', 'preheader' => 'You earned an official AptRun certificate: '.$certificate->title.' ('.$certificate->certificate_code.').'])
                    <tr>
                        <td style="padding:20px 32px 0 32px;">
                            <span style="display:inline-block; background-color:#ECFDF5; color:#065F46; border:1px solid #A7F3D0; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; padding:5px 12px; border-radius:999px;">
                                &#10003; Official Credential Issued
                            </span>
                            <h1 class="em-h" style="font-size:23px; line-height:1.28; font-weight:800; letter-spacing:-0.02em; margin:14px 0 10px 0; color:#0F172A;">
                                Congratulations, {{ $recipientName }}!
                            </h1>
                            <p class="em-p" style="font-size:15px; line-height:1.68; color:#475569; margin:0 0 18px 0;">
                                You have earned an official verified <strong>{{ $certificate->categoryLabel() }}</strong> certificate on AptRun. Employers and recruiters can verify it anytime at <strong>aptrun.com/verify</strong>, and your printable PDF is attached to this email.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0 32px 12px 32px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-box em-rule" style="background-color:#FFFDF8; border-radius:14px; border:2px solid #0B1D3A;">
                                <tr>
                                    <td style="padding:20px 22px; border-bottom:1px solid #E5E7EB;">
                                        <p class="em-muted" style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.12em; color:#4F46E5; margin:0 0 4px 0;">
                                            {{ $certificate->categoryLabel() }}
                                        </p>
                                        <p class="em-h" style="font-size:17px; font-weight:800; color:#0B1D3A; margin:0 0 4px 0;">
                                            {{ $certificate->title }}
                                        </p>
                                        @if(!empty($certificate->program_name))
                                            <p class="em-p" style="font-size:13px; color:#475569; margin:0;">{{ $certificate->program_name }}</p>
                                        @endif
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:14px 22px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td style="width:50%; padding:4px 0;">
                                                    <span class="em-box-label em-muted" style="display:block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#64748B;">Certificate ID</span>
                                                    <span class="em-box-value em-h" style="font-family:monospace; font-size:13px; font-weight:800; color:#0F172A;">{{ $certificate->certificate_code }}</span>
                                                </td>
                                                <td style="width:50%; padding:4px 0;">
                                                    <span class="em-box-label em-muted" style="display:block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#64748B;">Issued On</span>
                                                    <span class="em-box-value em-h" style="font-size:13px; font-weight:700; color:#0F172A;">{{ $issuedDisplay }}</span>
                                                </td>
                                            </tr>
                                            @if(!empty($certificate->recipient_aptrun_id) || !empty($certificate->grade_or_score))
                                            <tr>
                                                <td style="width:50%; padding:8px 0 0 0;">
                                                    @if(!empty($certificate->recipient_aptrun_id))
                                                        <span class="em-box-label em-muted" style="display:block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#64748B;">AptRun User ID</span>
                                                        <span class="em-box-value em-h" style="font-family:monospace; font-size:12.5px; font-weight:700; color:#1D4ED8;">{{ $certificate->recipient_aptrun_id }}</span>
                                                    @endif
                                                </td>
                                                <td style="width:50%; padding:8px 0 0 0;">
                                                    @if(!empty($certificate->grade_or_score))
                                                        <span class="em-box-label em-muted" style="display:block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#64748B;">Achievement</span>
                                                        <span class="em-box-value em-h" style="font-size:12.5px; font-weight:700; color:#059669;">{{ $certificate->grade_or_score }}</span>
                                                    @endif
                                                </td>
                                            </tr>
                                            @endif
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:14px 32px 24px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="padding-right:10px; padding-bottom:8px;">
                                        <a href="{{ $verifyDownloadUrl }}" style="display:inline-block; background-color:#4F46E5; background-image:linear-gradient(135deg,#4F46E5,#6366F1); color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:700; padding:13px 22px; border-radius:10px; border:1px solid #4338CA;">
                                            Download Certificate PDF
                                        </a>
                                    </td>
                                    <td style="padding-bottom:8px;">
                                        <a href="{{ $verifyUrl }}" style="display:inline-block; background-color:#F8FAFC; color:#0F172A; text-decoration:none; font-size:14px; font-weight:700; padding:13px 20px; border-radius:10px; border:1px solid #CBD5E1;">
                                            Verify Online
                                        </a>
                                    </td>
                                </tr>
                            </table>
                            <p class="em-muted" style="font-size:12px; color:#64748B; margin:12px 0 0 0; line-height:1.5;">
                                Direct PDF download: <a href="{{ $directPdfUrl }}" class="em-link" style="color:#4F46E5;">{{ $directPdfUrl }}</a>
                            </p>
                        </td>
                    </tr>
@include('emails.partials.footer', ['note' => "You can also view and share all your certificates anytime from Settings → AptRun ID & Verified Certificates."])
